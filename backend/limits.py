"""Backend for claude-usage-meter, a Kiro Crew app.

Reads the Claude plan limits (the 5-hour session window and the weekly window)
for the account Claude Code is signed in to on this machine, keeps a short
history of readings, and projects when each window will reach 100% at the
current pace.

The sign-in token is read from Claude Code's own credentials file and sent only
to api.anthropic.com. It is never written anywhere or returned to the page.

Run with: python backend/server.py
Or let Kiro Crew manage it via the app manifest backend section.
"""
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

PORT = int(os.environ.get("PORT", 9100))
APP_NAME = os.environ.get("KIROCREW_APP_NAME", "claude-usage-meter")
API_PREFIX = f"/api/apps/{APP_NAME}"

USAGE_URL = "https://api.anthropic.com/api/oauth/usage"
POLL_SECS = 300          # background reading, so the projection has history
MIN_FETCH_SECS = 30      # never ask Anthropic more often than this
HISTORY_KEEP = timedelta(days=8)

# How far back the pace is measured for each window.
LOOKBACK = {"five_hour": timedelta(minutes=90), "seven_day": timedelta(hours=24)}
MIN_SPAN = {"five_hour": timedelta(minutes=10), "seven_day": timedelta(hours=1)}


def _data_dir() -> Path:
    raw = os.environ.get("KIROCREW_APP_DATA_DIR") or os.environ.get("KIROCREW_APP_DATA")
    path = Path(raw) if raw else Path.home() / ".kiro" / "crew" / "apps" / APP_NAME / "data"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _credentials_path() -> Path:
    base = os.environ.get("CLAUDE_CONFIG_DIR")
    return (Path(base) if base else Path.home() / ".claude") / ".credentials.json"


class UsageError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _parse_ts(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def _same_window(a, b) -> bool:
    """Claude reports a window's reset time with jitter of a fraction of a second
    between readings, so two readings belong to one window when their reset
    times are close, not equal."""
    a = _parse_ts(a) if not isinstance(a, datetime) else a
    if a is None or b is None:
        return False
    return abs((a - b).total_seconds()) < 300


def _read_token() -> str:
    path = _credentials_path()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise UsageError("not_signed_in", "Claude Code is not signed in on this computer. Run `claude auth login` in a terminal.")
    except (OSError, ValueError) as exc:
        raise UsageError("credentials_unreadable", f"Could not read Claude Code's sign-in file ({exc.__class__.__name__}).")
    oauth = data.get("claudeAiOauth") or {}
    token = oauth.get("accessToken")
    if not token:
        raise UsageError("not_signed_in", "Claude Code is signed in with an API key, not a Claude plan, so there are no plan limits to show.")
    expires_ms = oauth.get("expiresAt")
    if isinstance(expires_ms, (int, float)) and expires_ms / 1000 < time.time():
        raise UsageError("signin_expired", "Claude Code's sign-in needs refreshing. Send any message in a Kiro Crew chat (or run `claude` once), then refresh.")
    return token


def _fetch_usage() -> dict:
    req = urllib.request.Request(USAGE_URL, headers={
        "Authorization": f"Bearer {_read_token()}",
        "anthropic-beta": "oauth-2025-04-20",
        "User-Agent": f"{APP_NAME}/0.1",
        "Accept": "application/json",
    })
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise UsageError("signin_expired", "Claude rejected the sign-in. Send any message in a Kiro Crew chat (or run `claude` once) to refresh it, then refresh this page.")
        if exc.code == 429:
            raise UsageError("rate_limited", "Claude asked us to slow down. The meter will try again in a few minutes.")
        raise UsageError("http_error", f"Claude's usage service answered HTTP {exc.code}.")
    except (urllib.error.URLError, TimeoutError) as exc:
        raise UsageError("network", f"Could not reach Claude's usage service ({getattr(exc, 'reason', exc)}).")


def _window(raw) -> dict | None:
    if not isinstance(raw, dict) or raw.get("utilization") is None:
        return None
    return {"percent": float(raw["utilization"]), "resets_at": raw.get("resets_at")}


class Meter:
    def __init__(self):
        self.lock = threading.Lock()
        self.history_path = _data_dir() / "history.jsonl"
        self.history = self._load_history()
        self.latest = None       # last good reading
        if self.history:
            last_t = _parse_ts(self.history[-1].get("t"))
            if last_t and (_now() - last_t) < timedelta(hours=6):
                self.latest = self.history[-1]
        self.raw_extra = {}      # breakdown and extra-usage bits of the last reading
        self.last_try = 0.0
        self.error = None

    def _load_history(self) -> list:
        rows = []
        try:
            with self.history_path.open(encoding="utf-8") as fh:
                for line in fh:
                    try:
                        rows.append(json.loads(line))
                    except ValueError:
                        continue
        except FileNotFoundError:
            pass
        cutoff = _now() - HISTORY_KEEP
        return [r for r in rows if (_parse_ts(r.get("t")) or cutoff) > cutoff]

    def _save_history(self):
        tmp = self.history_path.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as fh:
            for row in self.history:
                fh.write(json.dumps(row) + "\n")
        os.replace(tmp, self.history_path)

    def refresh(self, force: bool = False):
        with self.lock:
            wait = MIN_FETCH_SECS if force else POLL_SECS / 5
            if self.last_try and time.time() - self.last_try < wait:
                return
            self.last_try = time.time()
            try:
                raw = _fetch_usage()
            except UsageError as exc:
                self.error = {"code": exc.code, "message": exc.message}
                return
            self.error = None
            row = {
                "t": _now().isoformat(),
                "five_hour": _window(raw.get("five_hour")),
                "seven_day": _window(raw.get("seven_day")),
            }
            self.latest = row
            self.raw_extra = {
                "breakdown": (raw.get("seven_day_breakdown") or {}).get("rows") or [],
                "extra_usage": raw.get("extra_usage") or {},
            }
            self.history.append(row)
            cutoff = _now() - HISTORY_KEEP
            self.history = [r for r in self.history if (_parse_ts(r.get("t")) or cutoff) > cutoff]
            try:
                self._save_history()
            except OSError:
                pass

    def _project(self, key: str, current: dict) -> dict:
        now = _now()
        pct = current["percent"]
        resets_at = _parse_ts(current.get("resets_at"))
        out = {"status": "unknown", "rate_per_hour": None, "full_at": None, "at_reset": None}
        if pct >= 100:
            out["status"] = "full"
            return out
        since = now - LOOKBACK[key]
        points = [
            (_parse_ts(r["t"]), r[key]["percent"])
            for r in self.history
            if r.get(key) and _same_window(r[key].get("resets_at"), resets_at)
            and (_parse_ts(r["t"]) or since) >= since
        ]
        points.sort()
        if len(points) < 2 or points[-1][0] - points[0][0] < MIN_SPAN[key]:
            out["status"] = "learning"
            return out
        hours = (points[-1][0] - points[0][0]).total_seconds() / 3600
        rate = max(0.0, (points[-1][1] - points[0][1]) / hours)
        out["rate_per_hour"] = round(rate, 2)
        if resets_at:
            hours_left = max(0.0, (resets_at - now).total_seconds() / 3600)
            out["at_reset"] = round(min(100.0, pct + rate * hours_left), 1)
        if rate <= 0:
            out["status"] = "idle"
            return out
        full_at = now + timedelta(hours=(100 - pct) / rate)
        out["full_at"] = full_at.isoformat()
        out["status"] = "will_run_out" if resets_at and full_at < resets_at else "on_track"
        return out

    def snapshot(self) -> dict:
        with self.lock:
            body = {"error": self.error, "fetched_at": None, "windows": {}, "breakdown": [], "extra_usage": None}
            if self.latest is None:
                return body
            body["fetched_at"] = self.latest["t"]
            for key, label in (("five_hour", "5-hour session"), ("seven_day", "Weekly")):
                current = self.latest.get(key)
                if current:
                    body["windows"][key] = {**current, "label": label, "projection": self._project(key, current)}
            body["breakdown"] = self.raw_extra.get("breakdown", [])
            extra = self.raw_extra.get("extra_usage") or {}
            body["extra_usage"] = {"enabled": bool(extra.get("is_enabled"))}
            return body


METER = Meter()


def _poll_forever():
    while True:
        METER.refresh()
        time.sleep(POLL_SECS)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parts = urlsplit(self.path)
        path = parts.path
        if path.startswith(API_PREFIX):
            path = path[len(API_PREFIX):] or "/"
        elif path.startswith("/api/"):  # gateway proxy forwards /apps/<app>/api/X as /api/X
            path = path[len("/api"):]
        if path == "/health":
            self._json(200, {"status": "ok", "app": APP_NAME})
        elif path == "/usage":
            force = parse_qs(parts.query).get("refresh") == ["1"]
            METER.refresh(force=force)
            self._json(200, METER.snapshot())
        else:
            self._json(404, {"error": "not found"})

    def _json(self, code, data):
        payload = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    """The listener, with the address-reuse flag bound to the platform.

    ``HTTPServer`` hardcodes ``allow_reuse_address = 1``. On POSIX that only
    waives TIME_WAIT, but on Windows ``SO_REUSEADDR`` also lets a socket bind a
    port that already has a LIVE listener, so a second copy of this backend
    would start successfully and the two would split incoming requests.
    Kiro Crew decides a port collision happened by seeing the child die on its
    initial bind, so that bind has to be allowed to fail.
    """

    allow_reuse_address = not sys.platform.startswith("win")
    daemon_threads = True


if __name__ == "__main__":
    server = Server(("127.0.0.1", PORT), Handler)
    threading.Thread(target=_poll_forever, daemon=True).start()
    print(f"{APP_NAME} backend on port {PORT}")
    server.serve_forever()
