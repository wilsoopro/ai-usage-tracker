"""Gemini (Antigravity) and Codex usage, read from each tool's local files.

Read-only. Never reads a sign-in file: Gemini numbers come from Antigravity's
conversation databases, Codex numbers (and its plan limits) from Codex's own
session logs, which record the limits Codex was shown on each turn.
"""
import json
import os
import re
import shutil
import sqlite3
import tempfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

import crew_sessions

HOME = Path.home()

HARNESS_NAMES = {
    "claude": "Claude",
    "antigravity": "Gemini (Antigravity)",
    "codex": "Codex",
    "kas": "Kiro (KAS)",
    "kiro": "Kiro CLI",
    "strands": "Strands",
}


def active_harness() -> dict:
    """The harness new chats start on, from Kiro Crew's config (read-only)."""
    path = HOME / ".kiro" / "crew" / "config.json"
    backend = None
    try:
        cfg = json.loads(path.read_text(encoding="utf-8"))
        backend = ((cfg.get("agent") or {}).get("acp_backend")) or None
    except (OSError, ValueError):
        pass
    backend = backend or "kas"
    tab = {"claude": "claude", "antigravity": "gemini", "codex": "codex", "kas": "kiro", "kiro": "kiro", "strands": "strands"}.get(backend)
    return {"backend": backend, "name": HARNESS_NAMES.get(backend, backend), "tab": tab}


def _empty():
    return defaultdict(lambda: defaultdict(int))


def _empty_bucket():
    return {"input": 0, "output": 0, "thinking": 0, "cache_write": 0, "cache_read": 0, "messages": 0}


def compute_rolling(events: list[tuple[float, dict]]) -> tuple[dict, dict]:
    """Build today / 5h / 7d buckets and 90-minute burn pace from (unix_ts, counts) events."""
    now_dt = datetime.now().astimezone()
    now_ts = now_dt.timestamp()
    today_str = now_dt.strftime("%Y-%m-%d")
    cut_5h = now_ts - 5 * 3600
    cut_7d = now_ts - 7 * 86400
    cut_90m = now_ts - 90 * 60

    today = _empty_bucket()
    five_h = _empty_bucket()
    seven_d = _empty_bucket()
    recent_msgs = 0
    recent_out = 0
    recent_ts: list[float] = []
    max_ts = 0.0

    for ts, vals in events:
        if not ts:
            continue
        if ts > max_ts:
            max_ts = ts
        day_str = datetime.fromtimestamp(ts).astimezone().strftime("%Y-%m-%d")
        if day_str == today_str:
            for k in today:
                today[k] += vals.get(k, 0)
        if ts >= cut_5h:
            for k in five_h:
                five_h[k] += vals.get(k, 0)
        if ts >= cut_7d:
            for k in seven_d:
                seven_d[k] += vals.get(k, 0)
        if ts >= cut_90m:
            recent_msgs += vals.get("messages", 0)
            recent_out += vals.get("output", 0)
            recent_ts.append(ts)

    last_active = (
        datetime.fromtimestamp(max_ts, timezone.utc).isoformat(timespec="seconds")
        if max_ts > 0
        else None
    )

    if recent_msgs == 0:
        pace = {"status": "idle", "messages_per_hour": 0.0, "output_per_hour": 0, "last_active": last_active}
    else:
        span_hrs = max((now_ts - min(recent_ts)) / 3600.0, 0.25)
        pace = {
            "status": "active",
            "messages_per_hour": round(recent_msgs / span_hrs, 1),
            "output_per_hour": int(round(recent_out / span_hrs)),
            "last_active": last_active,
        }

    return {"today": today, "five_hour": five_h, "seven_day": seven_d}, pace


def _pack(days, models, sessions, extra=None):
    out = {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sessions": sessions,
        "days": {d: dict(v) for d, v in sorted(days.items())},
        "models": {m: dict(v) for m, v in models.items()},
    }
    if extra:
        out.update(extra)
    return out


# ---------------------------------------------------------------- Gemini ----

def _varint(b, i):
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 0x7F) << s
        s += 7
        if c < 0x80:
            return r, i


def _fields(b):
    """Top-level fields of a protobuf message: {field_no: [values]}."""
    out = defaultdict(list)
    i = 0
    while i < len(b):
        key, i = _varint(b, i)
        f, w = key >> 3, key & 7
        if w == 0:
            v, i = _varint(b, i)
        elif w == 1:
            v, i = b[i:i + 8], i + 8
        elif w == 5:
            v, i = b[i:i + 4], i + 4
        elif w == 2:
            n, i = _varint(b, i)
            v, i = b[i:i + n], i + n
        else:
            raise ValueError("bad wire type")
        out[f].append(v)
    return out


def _one(fields, n):
    vals = fields.get(n)
    return vals[0] if vals else None


def _int_field(fields, n) -> int:
    val = _one(fields, n)
    return val if isinstance(val, int) else 0


def _extract_step_hint(con: sqlite3.Connection) -> str:
    """Grab a short readable snippet from early step payloads for source classification."""
    try:
        rows = con.execute(
            "select step_payload from steps where step_payload is not null order by idx limit 2"
        ).fetchall()
    except sqlite3.Error:
        return ""
    raw = b" ".join(r[0] for r in rows if isinstance(r[0], (bytes, bytearray)))
    if not raw:
        return ""
    # Limit decode cost on huge system-prompt payloads while catching CURRENT USER REQUEST at the end
    if len(raw) > 24000:
        sample = raw[:12000] + b" " + raw[-12000:]
    else:
        sample = raw
    text = sample.decode("utf-8", "ignore")
    return re.sub(r"[^\x20-\x7e]+", " ", text)[:4000]


def _gemini_rows(db_path: Path):
    """Returns (rows, step_hint); each row is (unix_time, model, input, output, cache_read, thinking)."""
    with tempfile.TemporaryDirectory() as tmp:
        for suffix in ("", "-wal"):
            src = Path(str(db_path) + suffix)
            if src.exists():
                shutil.copy2(src, Path(tmp) / (db_path.name + suffix))
        con = sqlite3.connect(Path(tmp) / db_path.name)
        try:
            blobs = [r[0] for r in con.execute("select data from gen_metadata order by idx")]
            step_hint = _extract_step_hint(con) if blobs else ""
        except sqlite3.Error:
            blobs = []
            step_hint = ""
        finally:
            con.close()
    rows = []
    for blob in blobs:
        try:
            gen = _fields(_one(_fields(blob), 1) or b"")
            usage = _fields(_one(_fields(_one(gen, 17) or b""), 2) or b"")
            model = (_one(gen, 19) or b"gemini").decode("utf-8", "ignore")
            ts = None
            meta9 = _one(gen, 9)
            if meta9:
                stamp = _one(_fields(meta9), 4)
                if stamp:
                    ts = _one(_fields(stamp), 1)
        except (ValueError, IndexError):
            continue
        # Verified against Antigravity ACP 1.4.4 gen_metadata protobufs:
        # field 2 = non-cached input, field 3 = total output (9 thinking + 10 text),
        # field 5 = cache_read, field 9 = thinking tokens.
        rows.append((
            ts if isinstance(ts, int) else None,
            model,
            _int_field(usage, 2),
            _int_field(usage, 3),
            _int_field(usage, 5),
            _int_field(usage, 9),
        ))
    return rows, step_hint


_GEMINI_CACHE = {}  # path -> (mtime_key, rows, step_hint)


def gemini_usage(crew_ctx: dict | None = None) -> dict:
    crew_ctx = crew_ctx if crew_ctx is not None else crew_sessions.load_crew_context()
    base = Path(os.environ.get("GEMINI_HOME") or HOME / ".gemini") / "antigravity-acp" / "conversations"
    days, models = _empty(), _empty()
    events: list[tuple[float, dict]] = []
    session_records: list[dict] = []
    sessions = 0
    now_dt = datetime.now().astimezone()
    now_ts = now_dt.timestamp()
    today_str = now_dt.strftime("%Y-%m-%d")
    cut_5h = now_ts - 5 * 3600
    cut_7d = now_ts - 7 * 86400

    if not base.is_dir():
        rolling, pace = compute_rolling(events)
        sources, chats = crew_sessions.summarize_sessions(session_records, "gemini")
        return _pack(days, models, 0, {
            "rolling": rolling,
            "pace": pace,
            "sources": sources,
            "chats": chats,
            "note": "No Antigravity chats on this computer yet.",
        })

    for db in sorted(base.glob("*.db")):
        wal = Path(str(db) + "-wal")
        try:
            key = (db.stat().st_mtime, wal.stat().st_mtime if wal.exists() else 0)
        except OSError:
            continue
        cached = _GEMINI_CACHE.get(str(db))
        if cached and cached[0] == key:
            rows, step_hint = cached[1], cached[2]
        else:
            try:
                rows, step_hint = _gemini_rows(db)
            except (OSError, sqlite3.Error):
                continue
            _GEMINI_CACHE[str(db)] = (key, rows, step_hint)
        if not rows:
            continue
        sessions += 1
        fallback_ts = key[1] or key[0]
        s_5h = _empty_bucket()
        s_today = _empty_bucket()
        s_7d = _empty_bucket()
        s_total = _empty_bucket()
        s_models: dict[str, int] = defaultdict(int)
        s_last = 0.0

        for ts, model, inp, outp, cache, thinking in rows:
            ev_ts = float(ts) if ts else float(fallback_ts)
            if ev_ts > s_last:
                s_last = ev_ts
            day = datetime.fromtimestamp(ev_ts).astimezone().strftime("%Y-%m-%d")
            vals = {
                "input": inp,
                "output": outp,
                "thinking": thinking,
                "cache_read": cache,
                "messages": 1,
            }
            events.append((ev_ts, vals))
            s_models[model] += outp or 1
            for k, v in vals.items():
                days[day][k] += v
                models[model][k] += v
                s_total[k] += v
                if day == today_str:
                    s_today[k] += v
                if ev_ts >= cut_5h:
                    s_5h[k] += v
                if ev_ts >= cut_7d:
                    s_7d[k] += v

        meta = crew_sessions.classify_gemini_session(db.stem, step_hint, crew_ctx)
        session_records.append({
            "id": db.stem,
            **meta,
            "models_out": dict(s_models),
            "five_hour": s_5h,
            "today": s_today,
            "seven_day": s_7d,
            "total": s_total,
            "last_ts": s_last,
        })

    rolling, pace = compute_rolling(events)
    sources, chats = crew_sessions.summarize_sessions(session_records, "gemini")
    return _pack(days, models, sessions, {
        "rolling": rolling,
        "pace": pace,
        "sources": sources,
        "chats": chats,
        "note": None,
    })


# ----------------------------------------------------------------- Codex ----

def _codex_window(raw, seen_at):
    if not isinstance(raw, dict) or raw.get("used_percent") is None:
        return None
    resets = raw.get("resets_at")
    if isinstance(resets, (int, float)):
        resets_at = datetime.fromtimestamp(resets, timezone.utc)
    elif raw.get("resets_in_seconds") is not None and seen_at:
        resets_at = seen_at + timedelta(seconds=float(raw["resets_in_seconds"]))
    else:
        resets_at = None
    mins = raw.get("window_minutes")
    key, label = {
        300: ("five_hour", "5-hour session"),
        10080: ("seven_day", "Weekly"),
    }.get(mins, (f"window_{mins}", f"{mins / 60:g}-hour window") if mins else ("window", "Window"))
    percent = float(raw["used_percent"])
    return key, {
        "percent": percent,
        "remaining_percent": max(0, 100 - percent),
        "resets_at": resets_at.isoformat() if resets_at else None,
        "label": label,
    }


def codex_usage(crew_ctx: dict | None = None) -> dict:
    crew_ctx = crew_ctx if crew_ctx is not None else crew_sessions.load_crew_context()
    base = Path(os.environ.get("CODEX_HOME") or HOME / ".codex") / "sessions"
    days, models = _empty(), _empty()
    events: list[tuple[float, dict]] = []
    session_records: list[dict] = []
    sessions = 0
    limits, limits_at = None, None
    now_dt = datetime.now().astimezone()
    now_ts = now_dt.timestamp()
    today_str = now_dt.strftime("%Y-%m-%d")
    cut_5h = now_ts - 5 * 3600
    cut_7d = now_ts - 7 * 86400

    files = sorted(base.rglob("*.jsonl")) if base.is_dir() else []
    for f in files:
        model = "codex"
        previous = _empty_bucket()
        samples = []
        cwd = ""
        try:
            modified = f.stat().st_mtime
            fh = f.open(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        with fh:
            for line in fh:
                try:
                    rec = json.loads(line)
                except ValueError:
                    continue
                payload = rec.get("payload") or {}
                if not isinstance(payload, dict):
                    continue
                if not cwd and isinstance(payload.get("cwd"), str):
                    cwd = payload["cwd"]
                ts = rec.get("timestamp")
                if rec.get("type") == "turn_context" and payload.get("model"):
                    model = payload["model"]
                if payload.get("type") != "token_count":
                    continue
                try:
                    seen = datetime.fromisoformat(ts.replace("Z", "+00:00")) if ts else None
                except ValueError:
                    seen = None
                rl = payload.get("rate_limits")
                # Ignore snapshots for separate model limits.
                if isinstance(rl, dict) and rl.get("limit_id") in (None, "codex") and seen:
                    if limits_at is None or seen > limits_at:
                        limits, limits_at = rl, seen
                total = (payload.get("info") or {}).get("total_token_usage")
                if not total:
                    continue
                cached = total.get("cached_input_tokens") or 0
                counts = {
                    "input": max(0, (total.get("input_tokens") or 0) - cached),
                    "output": total.get("output_tokens") or 0,
                    "cache_read": cached,
                }
                # Quota-only events can repeat the previous cumulative total.
                delta = {key: max(0, count - previous[key]) for key, count in counts.items()}
                previous = counts
                if any(delta.values()):
                    samples.append((seen.timestamp() if seen else modified, model, delta))
        if not samples:
            continue

        sessions += 1
        ev_ts = samples[-1][0]
        samples[-1][2]["messages"] = 1
        s_5h = _empty_bucket()
        s_today = _empty_bucket()
        s_7d = _empty_bucket()
        s_total = _empty_bucket()
        models_out = defaultdict(int)
        for event_ts, event_model, vals in samples:
            day = datetime.fromtimestamp(event_ts).astimezone().strftime("%Y-%m-%d")
            events.append((event_ts, vals))
            models_out[event_model] += vals["output"]
            for k, v in vals.items():
                days[day][k] += v
                models[event_model][k] += v
                s_total[k] += v
                if day == today_str:
                    s_today[k] += v
                if event_ts >= cut_5h:
                    s_5h[k] += v
                if event_ts >= cut_7d:
                    s_7d[k] += v
        proj_name = Path(cwd).name if cwd else f.stem[:10]
        session_records.append({
            "id": f.stem,
            "session_key": None,
            "chat_id": None,
            "title": proj_name,
            "source": "chat" if "kiro" in (cwd or "").lower() else "other",
            "source_label": "Codex",
            "open": False,
            "running": False,
            "project": cwd,
            "models_out": models_out,
            "five_hour": s_5h,
            "today": s_today,
            "seven_day": s_7d,
            "total": s_total,
            "last_ts": ev_ts,
        })

    windows = {}
    if limits:
        for slot in ("primary", "secondary"):
            window = _codex_window(limits.get(slot), limits_at)
            if window:
                key, reading = window
                windows.setdefault(key, reading)
        windows = dict(sorted(windows.items()))
    if not files:
        note = "No Codex chats on this computer yet. Sign in with `codex login`, then start a Codex chat."
    elif not windows:
        note = "Codex has not reported plan limits yet."
    elif set(windows) == {"seven_day"}:
        note = "Codex reports a weekly limit for this account."
    else:
        note = None
    rolling, pace = compute_rolling(events)
    sources, chats = crew_sessions.summarize_sessions(session_records, "codex")
    return _pack(days, models, sessions, {
        "rolling": rolling,
        "pace": pace,
        "sources": sources,
        "chats": chats,
        "limits": {
            "fetched_at": limits_at.isoformat() if limits_at else None,
            "windows": windows,
        },
        "note": note,
        "messages_label": "Chats",
    })


# --------------------------------------------------------------- Strands ----

# DeepSeek direct API list prices (https://api-docs.deepseek.com/quick_start/pricing),
# USD per 1M tokens, for deepseek-flash (served by DeepSeek-V4.1-Flash-1214).
# Peak (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri) is twice off-peak.
DEEPSEEK_PRICE_PER_M = {
    "peak": {"cache_hit": 0.006, "cache_miss": 0.30, "output": 1.20},
    "off_peak": {"cache_hit": 0.003, "cache_miss": 0.15, "output": 0.60},
}
DEEPSEEK_BASIS = (
    "Estimated at DeepSeek direct API list prices for deepseek-flash "
    "(DeepSeek-V4.1-Flash-1214): peak 01:00-04:00 and 06:00-10:00 UTC Mon-Fri, "
    "half price off-peak. Cache writes are free; cache read is part of input."
)


def _deepseek_is_peak(ts: float) -> bool:
    dt = datetime.fromtimestamp(ts, timezone.utc)
    if dt.weekday() >= 5:
        return False
    return 1 <= dt.hour < 4 or 6 <= dt.hour < 10


def _deepseek_cost(ts: float, inp: int, out: int, cache_read: int) -> dict:
    """USD cost of one turn at DeepSeek direct list price, ignoring free-tier discounts."""
    inp = max(int(inp or 0), 0)
    out = max(int(out or 0), 0)
    cache_hit = min(max(int(cache_read or 0), 0), inp)
    cache_miss = max(inp - cache_hit, 0)
    peak = _deepseek_is_peak(ts)
    p = DEEPSEEK_PRICE_PER_M["peak" if peak else "off_peak"]
    usd = (cache_miss * p["cache_miss"] + cache_hit * p["cache_hit"] + out * p["output"]) / 1_000_000
    return {"usd": usd, "peak": peak, "cache_miss": cache_miss, "cache_hit": cache_hit}


def _round_usd(n: float) -> float:
    return round(n, 6)


def strands_usage(crew_ctx: dict | None = None) -> dict:
    """Strands harness turns (LiteLLM / Experiential gateway), from Kiro Crew telemetry.

    Rows carry cost 0 because the gateway is on a free tier. Each turn also gets an
    ``est_usd`` at DeepSeek direct list price, so the spend is shown if it were paid.
    """
    import kiro_usage

    crew_ctx = crew_ctx if crew_ctx is not None else crew_sessions.load_crew_context()
    rows = [r for r in kiro_usage._load_rows() if kiro_usage._tab(r) == "strands"]
    days, models = _empty(), _empty()
    events: list[tuple[float, dict]] = []
    session_records: list[dict] = []
    per_session: dict[str, dict] = {}
    now_dt = datetime.now().astimezone()
    now_ts = now_dt.timestamp()
    today_str = now_dt.strftime("%Y-%m-%d")
    cut_5h = now_ts - 5 * 3600
    cut_7d = now_ts - 7 * 86400
    est_total = est_5h = est_today = est_7d = est_peak = est_off = 0.0
    est_by_day: dict[str, float] = defaultdict(float)
    est_by_model: dict[str, float] = defaultdict(float)
    est_tokens = {"cache_miss": 0, "cache_hit": 0, "output": 0}

    for r in rows:
        ev_ts = r["_ts"]
        day = datetime.fromtimestamp(ev_ts).astimezone().strftime("%Y-%m-%d")
        model = r.get("model") or "(default)"
        vals = {
            "input": r.get("input") or 0,
            "output": r.get("output") or 0,
            "cache_read": r.get("cache_read") or 0,
            "cache_write": r.get("cache_create") or 0,
            "messages": 1,
        }
        cost = _deepseek_cost(ev_ts, vals["input"], vals["output"], vals["cache_read"])
        usd = cost["usd"]
        est_total += usd
        est_peak += usd if cost["peak"] else 0.0
        est_off += 0.0 if cost["peak"] else usd
        est_by_day[day] += usd
        est_by_model[model] += usd
        est_tokens["cache_miss"] += cost["cache_miss"]
        est_tokens["cache_hit"] += cost["cache_hit"]
        est_tokens["output"] += vals["output"]
        if day == today_str:
            est_today += usd
        if ev_ts >= cut_5h:
            est_5h += usd
        if ev_ts >= cut_7d:
            est_7d += usd
        days[day]["est_usd"] += usd
        models[model]["est_usd"] += usd
        events.append((ev_ts, vals))
        for k, v in vals.items():
            days[day][k] += v
            models[model][k] += v
        sid = r.get("acp_session_id") or f"strands-{int(ev_ts)}"
        rec = per_session.get(sid)
        if rec is None:
            rec = {
                "id": sid,
                "surface": r.get("surface") or "",
                "agent": r.get("agent") or "",
                "models_out": defaultdict(int),
                "five_hour": _empty_bucket(),
                "today": _empty_bucket(),
                "seven_day": _empty_bucket(),
                "total": _empty_bucket(),
                "last_ts": 0.0,
            }
            per_session[sid] = rec
        rec["models_out"][model] += vals["output"] or 1
        if ev_ts > rec["last_ts"]:
            rec["last_ts"] = ev_ts
        for k, v in vals.items():
            rec["total"][k] += v
            if day == today_str:
                rec["today"][k] += v
            if ev_ts >= cut_5h:
                rec["five_hour"][k] += v
            if ev_ts >= cut_7d:
                rec["seven_day"][k] += v

    for sid, rec in per_session.items():
        meta = crew_sessions.classify_strands_session(sid, rec["surface"], rec["agent"], crew_ctx)
        session_records.append({
            "id": sid,
            **meta,
            "models_out": dict(rec["models_out"]),
            "five_hour": rec["five_hour"],
            "today": rec["today"],
            "seven_day": rec["seven_day"],
            "total": rec["total"],
            "last_ts": rec["last_ts"],
        })

    rolling, pace = compute_rolling(events)
    rolling["five_hour"]["est_usd"] = _round_usd(est_5h)
    rolling["today"]["est_usd"] = _round_usd(est_today)
    rolling["seven_day"]["est_usd"] = _round_usd(est_7d)
    sources, chats = crew_sessions.summarize_sessions(session_records, "strands")
    est = {
        "usd": _round_usd(est_total),
        "peak_usd": _round_usd(est_peak),
        "off_peak_usd": _round_usd(est_off),
        "by_day": {d: _round_usd(v) for d, v in sorted(est_by_day.items())},
        "by_model": {m: _round_usd(v) for m, v in sorted(est_by_model.items())},
        "tokens": est_tokens,
        "basis": DEEPSEEK_BASIS,
    }
    return _pack(days, models, len(per_session), {
        "rolling": rolling,
        "pace": pace,
        "sources": sources,
        "chats": chats,
        "est_cost": est,
        "experiential": _experiential_snapshot(),
        "messages_label": "Turns",
        "note": None if rows else "No Strands turns recorded by Kiro Crew yet.",
    })


def _experiential_snapshot() -> dict:
    """Live Experiential Labs credit balance, or an error object if unavailable."""
    try:
        import experiential

        return experiential.METER.snapshot()
    except Exception as exc:  # never break the Strands tab over the balance read
        return {"error": {"code": "unavailable", "message": str(exc)}, "fetched_at": None}
