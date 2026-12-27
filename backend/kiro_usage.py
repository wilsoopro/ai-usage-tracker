"""Kiro credits and Kiro Crew telemetry for the AI Usage app. Read-only.

Two sources:
- Plan credits: `kiro-cli chat --no-interactive /usage` (used / included / reset date), cached.
- Per-turn telemetry: ~/.kiro/crew/usage/tokens/*.jsonl, which Kiro Crew writes for every
  turn on every harness (Claude, Gemini, Kiro). Credits, USD cost, tokens, time, context.
"""
import json
import os
import re
import shutil
import subprocess
import threading
import time
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

HOME = Path.home()
CREW_DIR = Path(os.environ.get("KIROCREW_HOME") or HOME / ".kiro" / "crew")
TOKENS_DIR = CREW_DIR / "usage" / "tokens"
APP_NAME = os.environ.get("KIROCREW_APP_NAME", "claude-usage")

# Which account tab a telemetry row belongs to.
HARNESS_TAB = {"claude": "claude", "antigravity": "gemini", "codex": "codex", "kas": "kiro", "kiro": "kiro", "strands": "strands"}
TAB_LABEL = {"claude": "Claude", "gemini": "Gemini", "codex": "Codex", "kiro": "Kiro", "strands": "Strands", "other": "Other"}

_ROW_CACHE: dict[str, tuple[tuple[float, int], list[dict]]] = {}


def _load_rows() -> list[dict]:
    rows: list[dict] = []
    if not TOKENS_DIR.is_dir():
        return rows
    for f in sorted(TOKENS_DIR.glob("*.jsonl")):
        try:
            st = f.stat()
        except OSError:
            continue
        key = (st.st_mtime, st.st_size)
        cached = _ROW_CACHE.get(str(f))
        if cached and cached[0] == key:
            rows.extend(cached[1])
            continue
        part: list[dict] = []
        try:
            with f.open(encoding="utf-8", errors="ignore") as fh:
                for line in fh:
                    try:
                        r = json.loads(line)
                    except ValueError:
                        continue
                    if r.get("_type") != "tokens":
                        continue
                    try:
                        ts = datetime.fromisoformat(r["ts"]).timestamp()
                    except (KeyError, ValueError):
                        continue
                    r["_ts"] = ts
                    part.append(r)
        except OSError:
            continue
        _ROW_CACHE[str(f)] = (key, part)
        rows.extend(part)
    return rows


def _tab(r: dict) -> str:
    return HARNESS_TAB.get(r.get("harness") or "", "other")


def _blank() -> dict:
    return {
        "turns": 0, "input": 0, "output": 0, "cache_read": 0, "cache_write": 0,
        "credits": 0.0, "cost_usd": 0.0, "duration_s": 0.0, "max_context_pct": 0.0,
    }


def _add(b: dict, r: dict) -> None:
    b["turns"] += 1
    b["input"] += r.get("input") or 0
    b["output"] += r.get("output") or 0
    b["cache_read"] += r.get("cache_read") or 0
    b["cache_write"] += r.get("cache_create") or 0
    b["credits"] += r.get("credits") or 0.0
    b["cost_usd"] += r.get("cost") or 0.0
    b["duration_s"] += (r.get("duration_ms") or 0) / 1000.0
    win = r.get("context_window") or 0
    if win:
        b["max_context_pct"] = max(b["max_context_pct"], 100.0 * (r.get("context_used") or 0) / win)


def _round(b: dict) -> dict:
    out = dict(b)
    for k in ("credits", "cost_usd", "duration_s", "max_context_pct"):
        out[k] = round(out[k], 3 if k in ("credits", "cost_usd") else 1)
    return out


def _group(rows: list[dict], keyfn) -> list[dict]:
    g: dict[str, dict] = defaultdict(_blank)
    for r in rows:
        _add(g[keyfn(r)], r)
    return sorted(
        ({"key": k, **_round(v)} for k, v in g.items()),
        key=lambda x: (x["credits"], x["cost_usd"], x["output"] + x["input"]),
        reverse=True,
    )


def telemetry() -> dict:
    """Every telemetry value Kiro Crew records, grouped for the dashboard."""
    rows = _load_rows()
    now = time.time()
    cut = {"five_hour": now - 5 * 3600, "today": None, "seven_day": now - 7 * 86400}
    today = datetime.now().astimezone().strftime("%Y-%m-%d")

    def window(subset: list[dict]) -> dict:
        res = {}
        for name, c in cut.items():
            b = _blank()
            for r in subset:
                if name == "today":
                    ok = datetime.fromtimestamp(r["_ts"]).astimezone().strftime("%Y-%m-%d") == today
                else:
                    ok = r["_ts"] >= c
                if ok:
                    _add(b, r)
            res[name] = _round(b)
        t = _blank()
        for r in subset:
            _add(t, r)
        res["all"] = _round(t)
        return res

    tabs: dict[str, dict] = {}
    for tab in sorted({_tab(r) for r in rows}):
        sub = [r for r in rows if _tab(r) == tab]
        tabs[tab] = {
            "label": TAB_LABEL.get(tab, tab),
            "windows": window(sub),
            "last_ts": datetime.fromtimestamp(max(r["_ts"] for r in sub)).astimezone().isoformat(timespec="seconds"),
        }

    def day(r: dict) -> str:
        return datetime.fromtimestamp(r["_ts"]).astimezone().strftime("%Y-%m-%d")

    def with_tab(rs: list[dict], fn):
        # Rows keyed by (account, value) so one table can show every tool side by side.
        g: dict[tuple[str, str], dict] = defaultdict(_blank)
        for r in rs:
            _add(g[(_tab(r), fn(r))], r)
        out = [{"tab": t, "key": k, **_round(v)} for (t, k), v in g.items()]
        return sorted(out, key=lambda x: (x["credits"], x["cost_usd"], x["output"] + x["input"]), reverse=True)

    recent = sorted(rows, key=lambda r: r["_ts"], reverse=True)[:40]
    stops = defaultdict(int)
    for r in rows:
        stops[r.get("stop_reason") or "(none)"] += 1
    return {
        "tabs": tabs,
        "by_model": with_tab(rows, lambda r: r.get("model") or "(default)"),
        "by_surface": with_tab(rows, lambda r: r.get("surface") or "chat"),
        "by_agent": with_tab(rows, lambda r: r.get("agent") or r.get("app") or "(none)"),
        "by_app": with_tab([r for r in rows if r.get("app")], lambda r: r.get("app")),
        "by_day": with_tab(rows, day),
        "stop_reasons": dict(stops),
        "recent": [
            {
                "ts": datetime.fromtimestamp(r["_ts"]).astimezone().isoformat(timespec="seconds"),
                "tab": _tab(r),
                "model": r.get("model") or "",
                "surface": r.get("surface") or "",
                "agent": r.get("agent") or r.get("app") or "",
                "input": r.get("input") or 0,
                "output": r.get("output") or 0,
                "cache_read": r.get("cache_read") or 0,
                "credits": round(r.get("credits") or 0.0, 3),
                "cost_usd": round(r.get("cost") or 0.0, 4),
                "duration_s": round((r.get("duration_ms") or 0) / 1000.0, 1),
                "context_pct": round(100.0 * (r.get("context_used") or 0) / r["context_window"], 1)
                if r.get("context_window") else None,
                "stop_reason": r.get("stop_reason") or "",
            }
            for r in recent
        ],
        "rows": len(rows),
    }


def account_usage(tab: str) -> dict:
    """Rows for one account tab in the shape the other account tabs use."""
    rows = [r for r in _load_rows() if _tab(r) == tab]
    days: dict[str, dict] = defaultdict(lambda: {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "messages": 0, "credits": 0.0})
    models: dict[str, dict] = defaultdict(lambda: {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "messages": 0, "credits": 0.0})
    now_dt = datetime.now().astimezone()
    now = now_dt.timestamp()
    today = now_dt.strftime("%Y-%m-%d")
    roll = {k: {"input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "messages": 0, "credits": 0.0} for k in ("today", "five_hour", "seven_day")}
    cut90 = now - 90 * 60
    credits90 = 0.0
    msgs90 = 0
    sessions = set()
    for r in rows:
        d = datetime.fromtimestamp(r["_ts"]).astimezone().strftime("%Y-%m-%d")
        vals = {
            "input": r.get("input") or 0, "output": r.get("output") or 0,
            "cache_read": r.get("cache_read") or 0, "cache_write": r.get("cache_create") or 0,
            "messages": 1, "credits": r.get("credits") or 0.0,
        }
        m = r.get("model") or ("default" if tab == "strands" else "auto")
        for k, v in vals.items():
            days[d][k] += v
            models[m][k] += v
            if d == today:
                roll["today"][k] += v
            if r["_ts"] >= now - 5 * 3600:
                roll["five_hour"][k] += v
            if r["_ts"] >= now - 7 * 86400:
                roll["seven_day"][k] += v
        if r["_ts"] >= cut90:
            credits90 += vals["credits"]
            msgs90 += 1
        if r.get("acp_session_id"):
            sessions.add(r["acp_session_id"])
    last = max((r["_ts"] for r in rows), default=None)
    active = last is not None and now - last < 15 * 60
    pace = {
        "status": "active" if active else "idle",
        "messages_per_hour": round(msgs90 / 1.5, 1),
        "output_per_hour": 0,
        "credits_per_hour": round(credits90 / 1.5, 2),
        "last_active": datetime.fromtimestamp(last).astimezone().isoformat(timespec="seconds") if last else None,
    }
    return {
        "generated": now_dt.isoformat(timespec="seconds"),
        "sessions": len(sessions),
        "days": {d: v for d, v in sorted(days.items())},
        "models": dict(models),
        "rolling": roll,
        "pace": pace,
        "messages_label": "Turns",
        "note": None if rows else f"No {TAB_LABEL.get(tab, tab)} turns recorded by Kiro Crew yet.",
    }


def kiro_usage() -> dict:
    """Kiro (KAS) rows in the same shape the other account tabs use, plus credits."""
    return account_usage("kiro")


# ---- plan credits (kiro-cli /usage) ---------------------------------------

_PLAN: dict = {"error": {"code": "pending", "message": "Waiting for first Kiro plan reading"}, "fetched_at": None}
_PLAN_LOCK = threading.Lock()
_PLAN_TTL = 600


def _kiro_cli() -> str | None:
    return shutil.which("kiro-cli") or (str(HOME / ".local/bin/kiro-cli") if (HOME / ".local/bin/kiro-cli").exists() else None)


def _parse_plan(text: str) -> dict:
    text = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text)
    plan: dict = {"plan": None, "resets_on": None, "used": None, "included": None, "percent": None,
                  "bonus_used": None, "bonus_total": None, "bonus_expires_days": None, "raw": text.strip()[:1500]}
    m = re.search(r"resets on (\d{4}-\d{2}-\d{2})\s*\|\s*(.+)", text)
    if m:
        plan["resets_on"], plan["plan"] = m.group(1), m.group(2).strip()
    m = re.search(r"Credits \(([\d.,]+) of ([\d.,]+)[^)]*\),?\s*([\d.]+)%", text)
    if m:
        plan["used"] = float(m.group(1).replace(",", ""))
        plan["included"] = float(m.group(2).replace(",", ""))
        plan["percent"] = float(m.group(3))
    m = re.search(r"Trial credits: ([\d.,]+)/([\d.,]+) credits used(?:, expires in (\d+) days)?", text)
    if m:
        plan["bonus_used"] = float(m.group(1).replace(",", ""))
        plan["bonus_total"] = float(m.group(2).replace(",", ""))
        plan["bonus_expires_days"] = int(m.group(3)) if m.group(3) else None
    return plan


def refresh_plan(force: bool = False) -> None:
    with _PLAN_LOCK:
        if not force and _PLAN.get("fetched_at") and time.time() - _PLAN.get("_at", 0) < _PLAN_TTL:
            return
        _PLAN["_at"] = time.time()  # also throttles failures
    cli = _kiro_cli()
    if not cli:
        with _PLAN_LOCK:
            _PLAN.update(error={"code": "no_cli", "message": "kiro-cli not found, so plan credits are unavailable. Per-turn credits still show."})
        return
    try:
        out = subprocess.run([cli, "chat", "--no-interactive", "/usage"], capture_output=True, text=True,
                             timeout=45, cwd=str(HOME), stdin=subprocess.DEVNULL)
        plan = _parse_plan(out.stdout + "\n" + out.stderr)
        if plan["used"] is None:
            raise RuntimeError("could not read credits from kiro-cli /usage (signed in? run `kiro-cli login`)")
    except Exception as e:  # noqa: BLE001
        with _PLAN_LOCK:
            _PLAN.update(error={"code": "usage_failed", "message": str(e)})
        return
    with _PLAN_LOCK:
        _PLAN.clear()
        _PLAN.update(plan)
        _PLAN.update(error=None, fetched_at=datetime.now().astimezone().isoformat(timespec="seconds"), _at=time.time())
        _history_add(plan)


def _hist_path() -> Path:
    raw = os.environ.get("KIROCREW_APP_DATA_DIR") or os.environ.get("KIROCREW_APP_DATA")
    p = Path(raw) if raw else CREW_DIR / "apps" / APP_NAME / "data"
    try:
        p.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    return p / "kiro_plan_history.jsonl"


def _history_add(plan: dict) -> None:
    try:
        with _hist_path().open("a", encoding="utf-8") as fh:
            fh.write(json.dumps({"ts": time.time(), "used": plan["used"], "resets_on": plan["resets_on"]}) + "\n")
    except OSError:
        pass


def plan_snapshot() -> dict:
    with _PLAN_LOCK:
        snap = {k: v for k, v in _PLAN.items() if k != "_at"}
    used, inc = snap.get("used"), snap.get("included")
    if used is not None and inc:
        # Run-out projection from the last 7 days of credits Kiro Crew measured on this computer.
        week = sum(r.get("credits") or 0.0 for r in _load_rows() if _tab(r) == "kiro" and r["_ts"] >= time.time() - 7 * 86400)
        rate = week / (7 * 24)
        proj = {"status": "learning", "rate_per_hour": round(rate, 3), "full_at": None, "at_reset": None}
        try:
            reset = datetime.fromisoformat(snap["resets_on"]).astimezone()
            hrs = max(0.0, (reset.timestamp() - time.time()) / 3600)
            at_reset = used + rate * hrs
            proj["at_reset"] = round(100 * at_reset / inc)
            if rate <= 0:
                proj["status"] = "idle"
            elif at_reset >= inc:
                proj["status"] = "will_run_out"
                proj["full_at"] = datetime.fromtimestamp(time.time() + (inc - used) / rate * 3600).astimezone().isoformat(timespec="seconds")
            else:
                proj["status"] = "on_track"
            snap["resets_at"] = reset.isoformat(timespec="seconds")
        except (KeyError, ValueError, TypeError):
            pass
        snap["projection"] = proj
        # Kiro has no 5-hour or weekly cap. Show Crew-measured credits against the plan's pro-rated share.
        days_in_period = 31.0
        rows = [r for r in _load_rows() if _tab(r) == "kiro"]
        wins = {}
        for key, label, hrs in (("five_hour", "5-hour use (share of monthly plan)", 5), ("seven_day", "Weekly use (share of monthly plan)", 168)):
            used_w = sum(r.get("credits") or 0.0 for r in rows if r["_ts"] >= time.time() - hrs * 3600)
            allow = inc * hrs / (days_in_period * 24)
            wins[key] = {
                "percent": round(100 * used_w / allow, 1) if allow else 0,
                "remaining_percent": round(max(0.0, 100 - 100 * used_w / allow), 1) if allow else None,
                "resets_at": None,
                "label": f"{label} · {used_w:.1f} of {allow:.0f} cr",
            }
        snap["windows"] = wins
        snap["remaining"] = round(inc - used, 2)
    return snap


def _poll_forever() -> None:
    while True:
        try:
            refresh_plan()
        except Exception:  # noqa: BLE001
            pass
        time.sleep(120)
