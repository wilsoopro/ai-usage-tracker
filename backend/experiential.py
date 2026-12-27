"""Live Experiential Labs (Strands gateway) credit balance, read-only.

Calls GET https://api.experientiallabs.ai/api/v1/credits with the user's own
`xpl_` key and caches the answer for a few minutes. The key is read from, in
order: the EXPLABS_API_KEY environment variable, ~/.kiro/crew/workspace/.env.explabs,
~/.kiro/crew/.env. The key is never logged or returned.

What the API returns (docs.experientiallabs.ai/docs/account-api):
- total_credits / total_usage: the account balance and spend, in USD
  (OpenRouter-compatible shape). Remaining balance = total_credits - total_usage.
- plan.tier: free | pro | max | ultra
- plan.allowance.today / billing_cycle: the paid plan's free-model allowance,
  in credits where 1 credit = 1 cent. `today` resets at 00:00 UTC.
- GET /api/v1/activity: daily spend per model, in the same USD units as
  total_usage; summed for today (UTC) it gives today's spend.
"""
import json
import os
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_BASE = "https://api.experientiallabs.ai"
CREDITS_URL = f"{API_BASE}/api/v1/credits"
ACTIVITY_URL = f"{API_BASE}/api/v1/activity"
POLL_SECS = 300          # background reading interval (5 min)
MIN_FETCH_SECS = 30      # never ask more often than this, even on ?refresh=1
CREDITS_PER_USD = 100.0  # plan allowance: 1 credit = 1 cent

HOME = Path.home()
CREW_DIR = Path(os.environ.get("KIROCREW_HOME") or HOME / ".kiro" / "crew")
KEY_FILES = (
    CREW_DIR / "workspace" / ".env.explabs",
    CREW_DIR / ".env",
)


def _load_env_file(path: Path) -> str | None:
    try:
        with path.open(encoding="utf-8", errors="ignore") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("export "):
                    line = line[7:].lstrip()
                if "=" not in line:
                    continue
                name, value = line.split("=", 1)
                if name.strip() == "EXPLABS_API_KEY":
                    value = value.strip().strip('"').strip("'")
                    if value:
                        return value
    except OSError:
        return None
    return None


def _api_key() -> str | None:
    env = (os.environ.get("EXPLABS_API_KEY") or "").strip()
    if env:
        return env
    for path in KEY_FILES:
        found = _load_env_file(path)
        if found:
            return found
    return None


def _http_get_json(url: str, token: str, timeout: int = 20) -> dict:
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/json",
            "User-Agent": "kiro-crew-ai-usage/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def _usd_from_credits(n) -> float:
    return float(n or 0.0) / CREDITS_PER_USD


def _parse_credits(raw: dict) -> dict:
    data = raw.get("data") if isinstance(raw, dict) else None
    if not isinstance(data, dict):
        raise ValueError("credits response missing data")
    total = float(data.get("total_credits") or 0.0)
    used = float(data.get("total_usage") or 0.0)
    remaining = max(total - used, 0.0)
    plan = data.get("plan") if isinstance(data.get("plan"), dict) else None
    allowance = None
    if plan:
        raw_allow = plan.get("allowance") if isinstance(plan.get("allowance"), dict) else {}
        allowance = {}
        for key in ("today", "billing_cycle"):
            w = raw_allow.get(key)
            if isinstance(w, dict):
                allowance[key] = {
                    "used_usd": _usd_from_credits(w.get("used_credits")),
                    "limit_usd": _usd_from_credits(w.get("limit_credits")),
                    "remaining_usd": _usd_from_credits(w.get("remaining_credits")),
                    "resets_at": w.get("resets_at"),
                }
    return {
        "total_usd": total,
        "used_usd": used,
        "remaining_usd": remaining,
        "percent_used": round(100.0 * used / total, 1) if total > 0 else None,
        "tier": (plan or {}).get("tier"),
        "allowance": allowance,
    }


def _parse_activity_today(raw: dict) -> dict:
    rows = raw.get("data") if isinstance(raw, dict) else None
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    by_model: dict[str, dict] = {}
    total = 0.0
    requests = 0
    for r in rows or []:
        if not isinstance(r, dict) or r.get("date") != today:
            continue
        usd = float(r.get("usage") or 0.0)
        reqs = int(r.get("requests") or 0)
        total += usd
        requests += reqs
        if usd <= 0:
            continue
        m = str(r.get("model") or "unknown")
        slot = by_model.setdefault(m, {"model": m, "usd": 0.0, "requests": 0})
        slot["usd"] += usd
        slot["requests"] += reqs
    return {
        "today_usd": total,
        "today_requests": requests,
        "today_by_model": sorted(by_model.values(), key=lambda x: -x["usd"]),
        "today": today,
    }


class ExperientialMeter:
    def __init__(self):
        self.lock = threading.Lock()
        self.latest: dict | None = None
        self.error: dict | None = None
        self.last_try = 0.0

    def refresh(self, force: bool = False) -> None:
        with self.lock:
            wait = MIN_FETCH_SECS if force else POLL_SECS / 5
            if self.last_try and time.time() - self.last_try < wait:
                return
            self.last_try = time.time()
            token = _api_key()
            if not token:
                self.error = {"code": "no_key", "message": "No Experiential Labs API key found (EXPLABS_API_KEY)."}
                return
            try:
                parsed = _parse_credits(_http_get_json(CREDITS_URL, token))
            except urllib.error.HTTPError as exc:
                self.error = {"code": f"http_{exc.code}", "message": f"Experiential Labs returned HTTP {exc.code}."}
                return
            except Exception as exc:  # network or parse failure: report, keep last good
                self.error = {"code": "fetch_failed", "message": f"Could not read Experiential Labs credits: {exc}"}
                return
            activity = {"today_usd": None, "today_requests": None, "today_by_model": [], "today": None}
            try:
                activity = _parse_activity_today(_http_get_json(ACTIVITY_URL, token))
            except Exception:
                pass  # balance still stands without today's spend
            self.error = None
            parsed.update(activity)
            parsed["fetched_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
            parsed["basis"] = (
                "Live from Experiential Labs /api/v1/credits. Balance = total_credits - total_usage, in USD. "
                "Plan allowance is the free-model allowance (1 credit = $0.01); today resets at 00:00 UTC."
            )
            parsed["source"] = CREDITS_URL
            self.latest = parsed

    def snapshot(self) -> dict:
        with self.lock:
            body = {
                "error": self.error,
                "fetched_at": None,
                "total_usd": None,
                "used_usd": None,
                "remaining_usd": None,
                "percent_used": None,
                "tier": None,
                "allowance": None,
                "today_usd": None,
                "today_requests": None,
                "today_by_model": [],
                "today": None,
                "basis": None,
                "source": CREDITS_URL,
            }
            if self.latest is not None:
                body.update(self.latest)
            return body


METER = ExperientialMeter()


def _poll_forever() -> None:
    while True:
        METER.refresh()
        time.sleep(POLL_SECS)
