"""Backend for the Claude Usage Kiro Crew app.

Reads local Claude Code logs (~/.claude/projects/**/*.jsonl) and
~/.claude/settings.json, and serves the totals as JSON. Read-only.
"""
import json
import os
import sys
import threading
from collections import defaultdict
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORT = int(os.environ.get("PORT", 9100))
APP_NAME = os.environ.get("KIROCREW_APP_NAME", "claude-usage")
os.environ.setdefault("KIROCREW_APP_NAME", APP_NAME)
HOME = Path.home() / ".claude"

sys.path.insert(0, str(Path(__file__).resolve().parent))
import crew_sessions  # Kiro Crew chat titles, live running PIDs, and source buckets
import kiro_usage  # Kiro credits (plan + per-turn) and Kiro Crew telemetry
import gemini_limits  # live Google CCPA plan limits (5-hour / weekly) + projection
import experiential  # live Experiential Labs (Strands) credit balance
import limits  # Claude plan limits (5-hour / weekly) + run-out projection
import providers  # Gemini (Antigravity) and Codex, from their local files

_CLAUDE_CACHE = {}  # path -> ((mtime, size), rows, cwd, prompt_hint)


def _parse_claude_file(path: Path):
    """Parse one Claude Code session jsonl into (rows, cwd, prompt_hint).

    Each row is (dedup_key, session_id, unix_ts, day, model, vals).
    """
    rows = []
    cwd = ""
    prompt_hint = ""
    try:
        fh = path.open(encoding="utf-8", errors="ignore")
    except OSError:
        return rows, cwd, prompt_hint
    fallback_ts = 0.0
    try:
        fallback_ts = path.stat().st_mtime
    except OSError:
        pass
    with fh:
        for line in fh:
            try:
                rec = json.loads(line)
            except ValueError:
                continue
            if not cwd and isinstance(rec.get("cwd"), str) and rec["cwd"]:
                cwd = rec["cwd"]
            if not prompt_hint and rec.get("type") == "user":
                umsg = rec.get("message") or {}
                uc = umsg.get("content") if isinstance(umsg, dict) else ""
                if isinstance(uc, list):
                    uc = " ".join(
                        x.get("text", "") for x in uc if isinstance(x, dict) and isinstance(x.get("text"), str)
                    )
                if isinstance(uc, str) and uc.strip():
                    prompt_hint = uc[:6000] if len(uc) <= 12000 else (uc[:2000] + "\n" + uc[-6000:])
            msg = rec.get("message") or {}
            if not isinstance(msg, dict):
                continue
            u = msg.get("usage")
            model = msg.get("model")
            if not u or not model or model == "<synthetic>":
                continue
            key = msg.get("id") or rec.get("uuid")
            raw_ts = rec.get("timestamp") or ""
            ev_ts = fallback_ts
            if raw_ts:
                try:
                    ev_ts = datetime.fromisoformat(raw_ts.replace("Z", "+00:00")).timestamp()
                except ValueError:
                    pass
            day = (
                datetime.fromtimestamp(ev_ts).astimezone().strftime("%Y-%m-%d")
                if ev_ts
                else (raw_ts[:10] or "unknown")
            )
            vals = {
                "input": u.get("input_tokens") or 0,
                "output": u.get("output_tokens") or 0,
                "cache_write": u.get("cache_creation_input_tokens") or 0,
                "cache_read": u.get("cache_read_input_tokens") or 0,
                "messages": 1,
            }
            rows.append((key, rec.get("sessionId") or path.stem, ev_ts, day, model, vals))
    return rows, cwd, prompt_hint


def load_usage(crew_ctx: dict | None = None):
    crew_ctx = crew_ctx if crew_ctx is not None else crew_sessions.load_crew_context()
    days = defaultdict(lambda: defaultdict(int))
    models = defaultdict(lambda: defaultdict(int))
    events: list[tuple[float, dict]] = []
    sessions = set()
    seen = set()
    per_session: dict[str, dict] = {}
    now_dt = datetime.now().astimezone()
    now_ts = now_dt.timestamp()
    today_str = now_dt.strftime("%Y-%m-%d")
    cut_5h = now_ts - 5 * 3600
    cut_7d = now_ts - 7 * 86400

    projects_dir = HOME / "projects"
    if not projects_dir.is_dir():
        sources, chats = crew_sessions.summarize_sessions([], "claude")
        return days, models, 0, events, sources, chats

    for f in projects_dir.rglob("*.jsonl"):
        try:
            st = f.stat()
            cache_key = (st.st_mtime, st.st_size)
        except OSError:
            continue
        cached = _CLAUDE_CACHE.get(str(f))
        if cached and cached[0] == cache_key:
            rows, cwd, prompt_hint = cached[1], cached[2], cached[3]
        else:
            rows, cwd, prompt_hint = _parse_claude_file(f)
            _CLAUDE_CACHE[str(f)] = (cache_key, rows, cwd, prompt_hint)
        folder_name = f.parent.name
        for key, session_id, ev_ts, day, model, vals in rows:
            if key and key in seen:  # streamed messages repeat; count once
                continue
            if key:
                seen.add(key)
            sid = session_id or f.stem
            sessions.add(sid)
            events.append((ev_ts, vals))
            for k, v in vals.items():
                days[day][k] += v
                models[model][k] += v

            rec = per_session.get(sid)
            if rec is None:
                rec = {
                    "id": sid,
                    "cwd": cwd,
                    "folder": folder_name,
                    "prompt_hint": prompt_hint,
                    "models_out": defaultdict(int),
                    "five_hour": providers._empty_bucket(),
                    "today": providers._empty_bucket(),
                    "seven_day": providers._empty_bucket(),
                    "total": providers._empty_bucket(),
                    "last_ts": 0.0,
                }
                per_session[sid] = rec
            else:
                if cwd and not rec["cwd"]:
                    rec["cwd"] = cwd
                if prompt_hint and not rec["prompt_hint"]:
                    rec["prompt_hint"] = prompt_hint
            rec["models_out"][model] += vals.get("output", 0) or 1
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

    session_records = []
    for sid, rec in per_session.items():
        meta = crew_sessions.classify_claude_session(
            sid, rec["cwd"], rec["folder"], crew_ctx, prompt_hint=rec["prompt_hint"]
        )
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
    sources, chats = crew_sessions.summarize_sessions(session_records, "claude")
    return days, models, len(sessions), events, sources, chats


def load_settings():
    p = HOME / "settings.json"
    if not p.exists():
        return {}
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return {
        "model": raw.get("model", "default"),
        "effortLevel": raw.get("effortLevel", "default"),
        "autoUpdatesChannel": raw.get("autoUpdatesChannel", "default"),
        "tui": raw.get("tui", "default"),
        "allowed_rules": len((raw.get("permissions") or {}).get("allow", [])),
        "plugins": [k for k, v in (raw.get("enabledPlugins") or {}).items() if v],
    }


def build(crew_ctx: dict | None = None):
    days, models, n_sessions, events, sources, chats = load_usage(crew_ctx)
    rolling, pace = providers.compute_rolling(events)
    return {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sessions": n_sessions,
        "days": {d: dict(v) for d, v in sorted(days.items())},
        "models": {m: dict(v) for m, v in models.items()},
        "rolling": rolling,
        "pace": pace,
        "sources": sources,
        "chats": chats,
        "settings": load_settings(),
    }


def build_overview(force_limits: bool = False):
    limits.METER.refresh(force=force_limits)
    gemini_limits.METER.refresh(force=force_limits)
    experiential.METER.refresh(force=force_limits)
    if force_limits:
        kiro_usage.refresh_plan(force=True)
    crew_ctx = crew_sessions.load_crew_context()
    claude = build(crew_ctx)
    gemini = providers.gemini_usage(crew_ctx)
    codex = providers.codex_usage(crew_ctx)
    strands = providers.strands_usage(crew_ctx)
    open_chats = crew_sessions.build_open_chats(
        claude.get("chats") or [],
        gemini.get("chats") or [],
        codex.get("chats") or [],
        crew_ctx,
        strands.get("chats") or [],
    )
    return {
        "generated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "harness": providers.active_harness(),
        "claude": claude,
        "limits": limits.METER.snapshot(),
        "gemini": gemini,
        "gemini_limits": gemini_limits.METER.snapshot(),
        "experiential": experiential.METER.snapshot(),
        "codex": codex,
        "strands": strands,
        "kiro": kiro_usage.kiro_usage(),
        "kiro_plan": kiro_usage.plan_snapshot(),
        "telemetry": kiro_usage.telemetry(),
        "open_chats": open_chats,
    }


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        force = "refresh=1" in self.path
        if path == "/health":
            self._json(200, {"status": "ok", "app": APP_NAME})
        elif path in ("/api/overview", "/overview"):
            try:
                self._json(200, build_overview(force_limits=force))
            except Exception as e:
                self._json(500, {"error": str(e)})
        elif path in ("/api/usage", "/usage"):
            try:
                self._json(200, build())
            except Exception as e:  # report, don't crash the server
                self._json(500, {"error": str(e)})
        elif path in ("/api/harness", "/harness"):
            self._json(200, providers.active_harness())
        elif path in ("/api/gemini", "/gemini", "/api/codex", "/codex"):
            fn = providers.gemini_usage if path.endswith("gemini") else providers.codex_usage
            try:
                self._json(200, fn())
            except Exception as e:  # report, don't crash the server
                self._json(500, {"error": str(e)})
        elif path in ("/api/strands", "/strands"):
            try:
                experiential.METER.refresh(force=force)
                self._json(200, providers.strands_usage())
            except Exception as e:  # report, don't crash the server
                self._json(500, {"error": str(e)})
        elif path in ("/api/experiential", "/experiential"):
            experiential.METER.refresh(force=force)
            self._json(200, experiential.METER.snapshot())
        elif path in ("/api/kiro", "/kiro"):
            self._json(200, {"usage": kiro_usage.kiro_usage(), "plan": kiro_usage.plan_snapshot()})
        elif path in ("/api/telemetry", "/telemetry"):
            self._json(200, kiro_usage.telemetry())
        elif path in ("/api/limits", "/limits"):
            limits.METER.refresh(force=force)
            self._json(200, limits.METER.snapshot())
        elif path in ("/api/gemini-limits", "/gemini-limits"):
            gemini_limits.METER.refresh(force=force)
            self._json(200, gemini_limits.METER.snapshot())
        else:
            self._json(404, {"error": "not found"})

    def _json(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR lets two listeners share a port; keep bind strict.
    allow_reuse_address = not sys.platform.startswith("win")
    daemon_threads = True


if __name__ == "__main__":
    server = Server(("127.0.0.1", PORT), Handler)
    threading.Thread(target=limits._poll_forever, daemon=True).start()
    threading.Thread(target=gemini_limits._poll_forever, daemon=True).start()
    threading.Thread(target=kiro_usage._poll_forever, daemon=True).start()
    threading.Thread(target=experiential._poll_forever, daemon=True).start()
    print(f"{APP_NAME} backend on port {PORT}")
    server.serve_forever()
