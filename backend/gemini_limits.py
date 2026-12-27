"""Live Gemini (Antigravity) plan limits via Google's CCPA quota API.

Reads the Antigravity OAuth sign-in from ~/.gemini/antigravity-acp/acp_token.json
(read-only — never modifies it, logs it, or sends it anywhere except Google's
OAuth token endpoint and Cloud Code Assist quota API), keeps a short local
history of readings, and projects when the 5-hour and weekly windows will reach
100% at the current burn pace.
"""
import json
import os
import platform
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

APP_NAME = os.environ.get("KIROCREW_APP_NAME", "claude-usage")

PROD_CCPA_URL = "https://cloudcode-pa.googleapis.com"
DAILY_CCPA_URL = "https://daily-cloudcode-pa.googleapis.com"
DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token"
# Optional OAuth client fallback if acp_token.json omits client_id / client_secret.
DEFAULT_CLIENT_ID = os.environ.get("ANTIGRAVITY_CLIENT_ID", "")
DEFAULT_CLIENT_SECRET = os.environ.get("ANTIGRAVITY_CLIENT_SECRET", "")

POLL_SECS = 300          # background reading interval (5 min)
MIN_FETCH_SECS = 30      # never ask Google more often than this
ONBOARD_TTL_SECS = 6 * 3600
HISTORY_KEEP = timedelta(days=8)

LOOKBACK = {"five_hour": timedelta(minutes=90), "seven_day": timedelta(hours=24)}
MIN_SPAN = {"five_hour": timedelta(minutes=10), "seven_day": timedelta(hours=1)}

_GOARCH = {"x86_64": "amd64", "aarch64": "arm64", "amd64": "amd64", "arm64": "arm64"}


def _user_agent() -> str:
    os_type = platform.system().lower() or "linux"
    arch = _GOARCH.get(platform.machine().lower(), platform.machine().lower() or "amd64")
    return (
        f"antigravity/acp/1.4.4 "
        f"(aidev_client; os_type={os_type}; arch={arch}; "
        f"host_path=unknown/unknown; proxy_client=antigravity/sdk)"
    )


def _data_dir() -> Path:
    raw = os.environ.get("KIROCREW_APP_DATA_DIR") or os.environ.get("KIROCREW_APP_DATA")
    path = Path(raw) if raw else Path.home() / ".kiro" / "crew" / "apps" / APP_NAME / "data"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _token_path() -> Path:
    base = Path(os.environ.get("GEMINI_HOME") or Path.home() / ".gemini")
    return base / "antigravity-acp" / "acp_token.json"


class GeminiQuotaError(Exception):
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
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def _same_window(a, b) -> bool:
    a = _parse_ts(a) if not isinstance(a, datetime) else a
    b = _parse_ts(b) if not isinstance(b, datetime) else b
    if a is None or b is None:
        return False
    return abs((a - b).total_seconds()) < 300


def _used_percent(remaining_fraction) -> float | None:
    if remaining_fraction is None:
        return None
    try:
        frac = float(remaining_fraction)
    except (TypeError, ValueError):
        return None
    return round(max(0.0, min(100.0, (1.0 - frac) * 100.0)), 1)


def _remaining_percent(remaining_fraction) -> float | None:
    if remaining_fraction is None:
        return None
    try:
        frac = float(remaining_fraction)
    except (TypeError, ValueError):
        return None
    return round(max(0.0, min(100.0, frac * 100.0)), 1)


def _http_post_json(url: str, payload: dict, token: str, timeout: int = 20) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": _user_agent(),
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            raise GeminiQuotaError(
                "signin_expired",
                "Google rejected the Antigravity sign-in. Send a message in a Gemini chat to refresh it, then refresh.",
            )
        if exc.code == 429:
            raise GeminiQuotaError(
                "rate_limited",
                "Google asked us to slow down. The meter will try again in a few minutes.",
            )
        raise GeminiQuotaError("http_error", f"Google quota service answered HTTP {exc.code}.")
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        raise GeminiQuotaError(
            "network",
            f"Could not reach Google's quota service ({getattr(exc, 'reason', exc)}).",
        )
    except ValueError:
        raise GeminiQuotaError("bad_response", "Google's quota service returned invalid JSON.")


def _bucket_window_key(bucket: dict) -> str | None:
    win = str(bucket.get("window") or "").lower().strip()
    bid = str(bucket.get("bucketId") or bucket.get("bucket_id") or "").lower().strip()
    name = str(bucket.get("displayName") or bucket.get("display_name") or "").lower().strip()
    if win in ("5h", "five_hour", "5_hour") or bid.endswith("-5h") or "five hour" in name or "5-hour" in name:
        return "five_hour"
    if win in ("weekly", "7d", "seven_day") or bid.endswith("-weekly") or "weekly" in name:
        return "seven_day"
    return None


def _is_primary_gemini_group(group_name: str, buckets: list[dict]) -> bool:
    low = group_name.lower()
    if "gemini" in low:
        return True
    for b in buckets:
        bid = str(b.get("bucketId") or b.get("bucket_id") or "").lower()
        if bid.startswith("gemini"):
            return True
    return False


def _parse_summary(raw: dict) -> tuple[dict, list[dict], str | None]:
    """Normalize RetrieveUserQuotaSummaryResponse into primary windows + all groups."""
    groups_out = []
    primary_windows = {}
    note = raw.get("description") if isinstance(raw.get("description"), str) else None

    raw_groups = raw.get("groups")
    if not isinstance(raw_groups, list):
        return primary_windows, groups_out, note

    for g in raw_groups:
        if not isinstance(g, dict):
            continue
        g_name = str(g.get("displayName") or g.get("display_name") or "Models")
        g_desc = str(g.get("description") or "")
        raw_buckets = g.get("buckets") if isinstance(g.get("buckets"), list) else []
        is_primary = _is_primary_gemini_group(g_name, raw_buckets)
        buckets_out = []
        for b in raw_buckets:
            if not isinstance(b, dict):
                continue
            rem_frac = b.get("remainingFraction")
            if rem_frac is None:
                rem_frac = b.get("remaining_fraction")
            used_pct = _used_percent(rem_frac)
            rem_pct = _remaining_percent(rem_frac)
            resets_at = b.get("resetTime") or b.get("reset_time")
            wkey = _bucket_window_key(b)
            default_label = (
                "5-hour session"
                if wkey == "five_hour"
                else ("Weekly" if wkey == "seven_day" else "Limit")
            )
            b_item = {
                "bucket_id": str(b.get("bucketId") or b.get("bucket_id") or wkey or "limit"),
                "window": str(b.get("window") or ""),
                "window_key": wkey,
                "label": default_label if wkey else str(b.get("displayName") or b.get("display_name") or default_label),
                "display_name": str(b.get("displayName") or b.get("display_name") or default_label),
                "percent": used_pct,
                "remaining_percent": rem_pct,
                "resets_at": resets_at,
                "description": str(b.get("description") or ""),
                "disabled": bool(b.get("disabled")),
            }
            buckets_out.append(b_item)
            if is_primary and wkey in ("five_hour", "seven_day") and used_pct is not None and not b_item["disabled"]:
                primary_windows[wkey] = {
                    "percent": used_pct,
                    "remaining_percent": rem_pct,
                    "resets_at": resets_at,
                    "label": default_label,
                    "description": b_item["description"],
                    "bucket_id": b_item["bucket_id"],
                }
        groups_out.append({
            "display_name": g_name,
            "description": g_desc,
            "primary": is_primary,
            "buckets": buckets_out,
        })

    # If Google changed group naming and no group matched "gemini", fall back to first group.
    if not primary_windows and groups_out:
        for b in groups_out[0]["buckets"]:
            wkey = b.get("window_key")
            if wkey in ("five_hour", "seven_day") and b.get("percent") is not None and not b.get("disabled"):
                primary_windows[wkey] = {
                    "percent": b["percent"],
                    "remaining_percent": b["remaining_percent"],
                    "resets_at": b["resets_at"],
                    "label": b["label"],
                    "description": b["description"],
                    "bucket_id": b["bucket_id"],
                }

    return primary_windows, groups_out, note


class GeminiMeter:
    def __init__(self):
        self.lock = threading.Lock()
        self.history_path = _data_dir() / "gemini_history.jsonl"
        self.history = self._load_history()
        self.latest = None
        if self.history:
            last_t = _parse_ts(self.history[-1].get("t"))
            if last_t and (_now() - last_t) < timedelta(hours=6):
                self.latest = self.history[-1]
        self.groups = []
        self.tier = ""
        self.quota_note = None
        self.last_try = 0.0
        self.error = None

        # Cached in-memory OAuth access token + loadCodeAssist metadata (never written to disk)
        self._access_token: str | None = None
        self._token_expires_at: float = 0.0
        self._token_mtime: float = 0.0
        self._project_id: str | None = None
        self._endpoint_url: str | None = None
        self._onboard_fetched_at: float = 0.0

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

    def _get_access_token(self, force_refresh: bool = False) -> tuple[str, dict]:
        path = _token_path()
        try:
            mtime = path.stat().st_mtime
            info = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            raise GeminiQuotaError(
                "not_signed_in",
                "Antigravity is not signed in on this computer. Start a Gemini chat to sign in.",
            )
        except (OSError, ValueError) as exc:
            raise GeminiQuotaError(
                "credentials_unreadable",
                f"Could not read Antigravity's sign-in file ({exc.__class__.__name__}).",
            )

        now_s = time.time()
        # Reuse cached in-memory token if file hasn't changed and it isn't expiring soon
        if (
            not force_refresh
            and self._access_token
            and self._token_mtime == mtime
            and now_s < self._token_expires_at - 120
        ):
            return self._access_token, info

        # Check if file itself contains a non-expired access token
        file_token = info.get("token") or info.get("access_token")
        file_exp = _parse_ts(info.get("expiry"))
        if (
            not force_refresh
            and file_token
            and file_exp
            and file_exp.timestamp() > now_s + 120
        ):
            self._access_token = file_token
            self._token_expires_at = file_exp.timestamp()
            self._token_mtime = mtime
            return file_token, info

        refresh_token = info.get("refresh_token")
        if not refresh_token:
            if file_token and not force_refresh:
                self._access_token = file_token
                self._token_expires_at = now_s + 300
                self._token_mtime = mtime
                return file_token, info
            raise GeminiQuotaError(
                "not_signed_in",
                "Antigravity sign-in has no refresh token. Re-sign in from a Gemini chat.",
            )

        client_id = info.get("client_id") or DEFAULT_CLIENT_ID
        client_secret = info.get("client_secret") or DEFAULT_CLIENT_SECRET
        refresh_params = {
            "refresh_token": refresh_token,
            "grant_type": "refresh_token",
        }
        if client_id:
            refresh_params["client_id"] = client_id
        if client_secret:
            refresh_params["client_secret"] = client_secret
        body = urllib.parse.urlencode(refresh_params).encode("utf-8")
        token_uri = info.get("token_uri") or DEFAULT_TOKEN_URI
        req = urllib.request.Request(
            token_uri,
            data=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                ref = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code in (400, 401, 403):
                raise GeminiQuotaError(
                    "signin_expired",
                    "Antigravity sign-in expired. Open a Gemini chat to re-authenticate, then refresh.",
                )
            raise GeminiQuotaError("http_error", f"Google OAuth refresh answered HTTP {exc.code}.")
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            raise GeminiQuotaError(
                "network",
                f"Could not reach Google OAuth ({getattr(exc, 'reason', exc)}).",
            )
        except ValueError:
            raise GeminiQuotaError("bad_response", "Google OAuth returned invalid JSON.")

        access_token = ref.get("access_token")
        if not access_token:
            raise GeminiQuotaError("signin_expired", "Google OAuth did not return an access token.")
        expires_in = float(ref.get("expires_in") or 3600)
        self._access_token = access_token
        self._token_expires_at = now_s + expires_in
        self._token_mtime = mtime
        return access_token, info

    def _ensure_onboard(self, token: str, info: dict, force: bool = False) -> tuple[str, str]:
        now_s = time.time()
        if (
            not force
            and self._project_id
            and self._endpoint_url
            and (now_s - self._onboard_fetched_at) < ONBOARD_TTL_SECS
        ):
            return self._project_id, self._endpoint_url

        lca = _http_post_json(
            f"{PROD_CCPA_URL}/v1internal:loadCodeAssist",
            {"metadata": {"ideType": "ANTIGRAVITY"}},
            token,
        )
        project_id = lca.get("cloudaicompanionProject") or info.get("project_id")
        if not project_id:
            raise GeminiQuotaError(
                "not_onboarded",
                "Antigravity account has no managed project ID yet. Send one message in a Gemini chat first.",
            )
        paid = lca.get("paidTier") or {}
        cur = lca.get("currentTier") or {}
        uses_gcp_tos = bool(paid.get("usesGcpTos", False))
        endpoint = PROD_CCPA_URL if uses_gcp_tos else DAILY_CCPA_URL
        self._project_id = str(project_id)
        self._endpoint_url = endpoint
        self.tier = str(paid.get("name") or cur.get("name") or "")
        self._onboard_fetched_at = now_s
        return self._project_id, self._endpoint_url

    def _fetch_live(self) -> tuple[dict, list[dict], str | None]:
        token, info = self._get_access_token(force_refresh=False)
        try:
            project_id, endpoint = self._ensure_onboard(token, info, force=False)
            raw = _http_post_json(
                f"{endpoint}/v1internal:retrieveUserQuotaSummary",
                {"project": project_id},
                token,
            )
        except GeminiQuotaError as exc:
            if exc.code != "signin_expired":
                raise
            # One retry with a freshly refreshed access token
            token, info = self._get_access_token(force_refresh=True)
            project_id, endpoint = self._ensure_onboard(token, info, force=True)
            raw = _http_post_json(
                f"{endpoint}/v1internal:retrieveUserQuotaSummary",
                {"project": project_id},
                token,
            )
        return _parse_summary(raw)

    def refresh(self, force: bool = False):
        with self.lock:
            wait = MIN_FETCH_SECS if force else POLL_SECS / 5
            if self.last_try and time.time() - self.last_try < wait:
                return
            self.last_try = time.time()
            try:
                primary_windows, groups, quota_note = self._fetch_live()
            except GeminiQuotaError as exc:
                self.error = {"code": exc.code, "message": exc.message}
                return
            self.error = None
            row = {
                "t": _now().isoformat(),
                "five_hour": primary_windows.get("five_hour"),
                "seven_day": primary_windows.get("seven_day"),
            }
            self.latest = row
            self.groups = groups
            self.quota_note = quota_note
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
            if r.get(key) and r[key].get("percent") is not None
            and _same_window(r[key].get("resets_at"), resets_at)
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
            body = {
                "error": self.error,
                "fetched_at": None,
                "tier": self.tier or None,
                "windows": {},
                "groups": self.groups,
                "quota_note": self.quota_note,
            }
            if self.latest is None:
                return body
            body["fetched_at"] = self.latest["t"]
            for key, label in (("five_hour", "5-hour session"), ("seven_day", "Weekly")):
                current = self.latest.get(key)
                if current and current.get("percent") is not None:
                    body["windows"][key] = {
                        **current,
                        "label": current.get("label") or label,
                        "projection": self._project(key, current),
                    }
            return body


METER = GeminiMeter()


def _poll_forever():
    while True:
        METER.refresh()
        time.sleep(POLL_SECS)
