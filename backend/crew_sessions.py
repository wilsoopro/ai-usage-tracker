"""Read-only Kiro Crew session metadata for attributing AI usage to chats & sources.

Reads:
- ~/.kiro/crew/session_map.json      (maps dashboard/subagent keys -> provider sid)
- ~/.kiro/crew/sessions/*.jsonl      (first metadata line: title, closed, embed_app, project)
- ~/.kiro/crew/session_pid_*.txt     (live running session processes)

All reads are read-only and mtime-cached so /api/overview stays fast.
"""
import json
import os
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

HOME = Path.home()
CREW_DIR = Path(os.environ.get("KIROCREW_HOME") or HOME / ".kiro" / "crew")

SOURCE_ORDER = ("chat", "app", "subagent", "memory", "background", "other")
SOURCE_LABELS = {
    "chat": "Dashboard Chats",
    "app": "App Chats",
    "subagent": "Subagents",
    "memory": "Memory & Indexing",
    "background": "Background Helpers",
    "other": "CLI / Other",
}
SOURCE_SHORT = {
    "chat": "Chat",
    "app": "App",
    "subagent": "Subagent",
    "memory": "Memory",
    "background": "Background",
    "other": "Other",
}

_META_CACHE: dict[str, tuple[float, dict]] = {}  # path -> (mtime, parsed_meta)


def _pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if Path("/proc").is_dir():
        return Path(f"/proc/{pid}").exists()
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def _filename_to_session_key(stem: str) -> str:
    """Convert 'dashboard_chat-21-1796898147' -> 'dashboard:chat-21-1796898147'."""
    if "_" in stem:
        prefix, rest = stem.split("_", 1)
        if prefix in ("dashboard", "subagent", "slack", "cron", "telegram", "discord", "app"):
            return f"{prefix}:{rest}"
    return stem


def _chat_id_from_key(session_key: str | None) -> str | None:
    if not session_key or not session_key.startswith("dashboard:"):
        return None
    return session_key.split(":", 1)[1] or None


def _clean_title(text: str, max_len: int = 72) -> str:
    s = re.sub(r"!\[[^\]]*\]\([^)]*(?:\)|$)", "", text or "")
    s = re.sub(r"\[image:[^\]]*(?:\]|$)", "", s)
    s = re.sub(r"https?://\S+", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) > max_len:
        return s[: max_len - 1].rstrip() + "…"
    return s


def _read_session_meta(path: Path) -> dict:
    try:
        mtime = path.stat().st_mtime
    except OSError:
        return {}
    key = str(path)
    cached = _META_CACHE.get(key)
    if cached and cached[0] == mtime:
        return cached[1]
    meta: dict = {}
    first_user = ""
    try:
        with path.open(encoding="utf-8", errors="ignore") as fh:
            for i, line in enumerate(fh):
                if i > 15:
                    break
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                except ValueError:
                    continue
                if i == 0 and rec.get("_type") == "metadata":
                    meta = {
                        "title": rec.get("title") or "",
                        "closed": bool(rec.get("closed")),
                        "agent": rec.get("agent") or "",
                        "embed_app": rec.get("embed_app") or "",
                        "project": rec.get("project") or "",
                        "created_at": rec.get("created_at") or "",
                        "updated_at": rec.get("updated_at") or "",
                        "origin": rec.get("origin") or "",
                    }
                    if meta["title"]:
                        break
                elif rec.get("role") == "user" and not first_user:
                    c = rec.get("content")
                    if isinstance(c, str) and c.strip():
                        first_user = _clean_title(c)
                        break
    except OSError:
        pass
    if not meta.get("title") and first_user:
        meta["title"] = first_user
    _META_CACHE[key] = (mtime, meta)
    return meta


def load_crew_context() -> dict:
    """Snapshot Kiro Crew's session_map, session metadata, and live session PIDs."""
    session_map: dict = {}
    sm_path = CREW_DIR / "session_map.json"
    try:
        raw = json.loads(sm_path.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            session_map = raw
    except (OSError, ValueError):
        pass

    # Map provider session ID -> session_key + map entry
    sid_to_entry: dict[str, dict] = {}
    for skey, entry in session_map.items():
        if not isinstance(entry, dict):
            continue
        info = {
            "session_key": skey,
            "provider": entry.get("provider") or "",
            "cwd": entry.get("cwd") or "",
        }
        for field in ("sid", "discarded_sid", "unlanded_sid"):
            val = entry.get(field)
            if isinstance(val, str) and val:
                sid_to_entry[val] = info

    # Read session metadata files (dashboard_*, subagent_*, etc.)
    sessions_meta: dict[str, dict] = {}
    sessions_dir = CREW_DIR / "sessions"
    if sessions_dir.is_dir():
        for f in sessions_dir.glob("*.jsonl"):
            skey = _filename_to_session_key(f.stem)
            meta = _read_session_meta(f)
            if meta or skey in session_map:
                sessions_meta[skey] = meta

    # Read live running session PIDs
    running_keys: set[str] = set()
    running_pids: dict[str, int] = {}
    if CREW_DIR.is_dir():
        for pf in CREW_DIR.glob("session_pid_*.txt"):
            m = re.match(r"session_pid_(\d+)\.txt$", pf.name)
            if not m:
                continue
            pid = int(m.group(1))
            if not _pid_alive(pid):
                continue
            try:
                first_line = pf.read_text(encoding="utf-8", errors="ignore").splitlines()[0].strip()
            except (OSError, IndexError):
                continue
            if first_line:
                running_keys.add(first_line)
                running_pids[first_line] = pid

    return {
        "session_map": session_map,
        "sid_to_entry": sid_to_entry,
        "sessions_meta": sessions_meta,
        "running_keys": running_keys,
        "running_pids": running_pids,
    }


def _describe_mapped(skey: str, crew_ctx: dict, fallback_cwd: str = "") -> dict:
    meta = crew_ctx["sessions_meta"].get(skey) or {}
    embed_app = meta.get("embed_app") or ""
    closed = bool(meta.get("closed"))
    running = skey in crew_ctx["running_keys"]
    chat_id = _chat_id_from_key(skey)

    if skey.startswith("subagent:"):
        source = "subagent"
        title = _clean_title(meta.get("title") or "") or f"Subagent {skey.split(':', 1)[1][:8]}"
        is_open = running
    elif embed_app or (chat_id and not chat_id.startswith("chat-")):
        source = "app"
        app_label = embed_app or (chat_id.split("-", 1)[0] if chat_id else "App")
        raw_title = meta.get("title") or ""
        if raw_title.startswith("[") and "chat panel" in raw_title.lower():
            title = f"{app_label} panel"
        else:
            title = _clean_title(raw_title) or f"{app_label} chat"
        is_open = (not closed) or running
    else:
        source = "chat"
        title = _clean_title(meta.get("title") or "") or (chat_id or skey)
        is_open = (not closed) or running

    return {
        "session_key": skey,
        "chat_id": chat_id,
        "title": title,
        "source": source,
        "source_label": SOURCE_SHORT[source],
        "open": is_open,
        "running": running,
        "project": meta.get("project") or fallback_cwd or "",
        "agent": meta.get("agent") or "",
    }


def _extract_user_request(text: str) -> str:
    if not text:
        return ""
    m = re.search(
        r"\[CURRENT USER REQUEST[^\]]*\]\s*(?:\[from:[^\]]*\]\s*)?(.{4,140})",
        text,
        re.DOTALL,
    )
    if m:
        first_line = m.group(1).strip().splitlines()[0]
        return _clean_title(first_line, 58)
    return ""


def classify_claude_session(
    session_id: str, cwd: str, folder_name: str, crew_ctx: dict, prompt_hint: str = ""
) -> dict:
    mapped = crew_ctx["sid_to_entry"].get(session_id)
    if mapped:
        return _describe_mapped(mapped["session_key"], crew_ctx, fallback_cwd=cwd or mapped.get("cwd", ""))

    low_cwd = (cwd or folder_name or "").lower()
    if "_consolidate" in low_cwd or "--consolidate" in low_cwd:
        return {
            "session_key": None,
            "chat_id": None,
            "title": "Memory consolidation",
            "source": "memory",
            "source_label": SOURCE_SHORT["memory"],
            "open": False,
            "running": False,
            "project": cwd,
            "agent": "",
        }
    if low_cwd.endswith("/_bg") or low_cwd.endswith("\\_bg") or "--bg" in low_cwd:
        return {
            "session_key": None,
            "chat_id": None,
            "title": "Background helper",
            "source": "background",
            "source_label": SOURCE_SHORT["background"],
            "open": False,
            "running": False,
            "project": cwd,
            "agent": "",
        }
    m = re.search(r"subagent[-_]([a-f0-9]+)", low_cwd)
    if m:
        sub_id = m.group(1)
        skey = f"subagent:{sub_id}"
        return {
            "session_key": skey,
            "chat_id": None,
            "title": f"Subagent {sub_id[:8]}",
            "source": "subagent",
            "source_label": SOURCE_SHORT["subagent"],
            "open": skey in crew_ctx["running_keys"],
            "running": skey in crew_ctx["running_keys"],
            "project": cwd,
            "agent": "",
        }

    # Check if this was a Kiro Crew chat whose sid was rotated or archived
    snippet = _extract_user_request(prompt_hint)
    low_hint = (prompt_hint or "").lower()
    if snippet or "[agent system prompt]" in low_hint or ".kiro/crew/workspace" in low_cwd:
        if "subagent" in low_hint[:500] or "spawned worker" in low_hint[:500]:
            return {
                "session_key": None,
                "chat_id": None,
                "title": snippet or f"Subagent ({session_id[:8]})",
                "source": "subagent",
                "source_label": SOURCE_SHORT["subagent"],
                "open": False,
                "running": False,
                "project": cwd,
                "agent": "",
            }
        return {
            "session_key": None,
            "chat_id": None,
            "title": snippet or f"Earlier chat ({session_id[:8]})",
            "source": "chat",
            "source_label": "Earlier chat",
            "open": False,
            "running": False,
            "project": cwd,
            "agent": "",
        }

    proj_name = Path(cwd).name if cwd else (folder_name or session_id[:8])
    return {
        "session_key": None,
        "chat_id": None,
        "title": f"{proj_name} ({session_id[:6]})",
        "source": "other",
        "source_label": SOURCE_SHORT["other"],
        "open": False,
        "running": False,
        "project": cwd,
        "agent": "",
    }


def classify_gemini_session(db_stem: str, step_hint: str, crew_ctx: dict) -> dict:
    mapped = crew_ctx["sid_to_entry"].get(db_stem)
    if mapped:
        return _describe_mapped(mapped["session_key"], crew_ctx, fallback_cwd=mapped.get("cwd", ""))

    low = (step_hint or "").lower()
    if "memory consolidation agent" in low:
        return {
            "session_key": None,
            "chat_id": None,
            "title": "Memory consolidation",
            "source": "memory",
            "source_label": SOURCE_SHORT["memory"],
            "open": False,
            "running": False,
            "project": "",
            "agent": "",
        }
    if "label stored memory items" in low or ("memory_recall" in low and "extract" in low):
        return {
            "session_key": None,
            "chat_id": None,
            "title": "Memory labeling",
            "source": "memory",
            "source_label": SOURCE_SHORT["memory"],
            "open": False,
            "running": False,
            "project": "",
            "agent": "",
        }
    if "session naming agent" in low or "auto-tag" in low or "generate a short title" in low:
        return {
            "session_key": None,
            "chat_id": None,
            "title": "Chat auto-naming",
            "source": "background",
            "source_label": SOURCE_SHORT["background"],
            "open": False,
            "running": False,
            "project": "",
            "agent": "",
        }
    if "subagent" in low or "sub-agent" in low or "spawned worker" in low or "delegated task" in low:
        return {
            "session_key": None,
            "chat_id": None,
            "title": f"Subagent ({db_stem[:8]})",
            "source": "subagent",
            "source_label": SOURCE_SHORT["subagent"],
            "open": False,
            "running": False,
            "project": "",
            "agent": "",
        }
    if "[agent system prompt]" in low or "[current user request" in low:
        snippet = _extract_user_request(step_hint)
        return {
            "session_key": None,
            "chat_id": None,
            "title": snippet or f"Earlier chat ({db_stem[:8]})",
            "source": "chat",
            "source_label": "Earlier chat",
            "open": False,
            "running": False,
            "project": "",
            "agent": "",
        }

    return {
        "session_key": None,
        "chat_id": None,
        "title": f"Antigravity ({db_stem[:8]})",
        "source": "other",
        "source_label": SOURCE_SHORT["other"],
        "open": False,
        "running": False,
        "project": "",
        "agent": "",
    }


def classify_strands_session(acp_session_id: str, surface: str, agent: str, crew_ctx: dict) -> dict:
    """Attribute a Strands harness telemetry row to a Kiro Crew chat or helper."""
    mapped = crew_ctx["sid_to_entry"].get(acp_session_id) if acp_session_id else None
    if mapped:
        return _describe_mapped(mapped["session_key"], crew_ctx)
    label = (surface or "").replace("bg:", "").replace("_", " ").strip() or "background helper"
    return {
        "session_key": None,
        "chat_id": None,
        "title": f"Strands {label}",
        "source": "background" if (surface or "").startswith("bg:") else "other",
        "source_label": SOURCE_SHORT["background" if (surface or "").startswith("bg:") else "other"],
        "open": False,
        "running": False,
        "project": "",
        "agent": agent or "",
    }


def _empty_bucket() -> dict:
    return {"input": 0, "output": 0, "thinking": 0, "cache_write": 0, "cache_read": 0, "messages": 0}


def _add_bucket(dst: dict, src: dict) -> None:
    for k in ("input", "output", "thinking", "cache_write", "cache_read", "messages"):
        dst[k] += src.get(k, 0)


def summarize_sessions(session_records: list[dict], provider: str, limit: int = 60) -> tuple[dict, list[dict]]:
    """Aggregate per-session records into `sources` (by window) and sorted `chats` list.

    Merges multiple provider sids that belong to the same Kiro Crew `session_key`
    so a restarted chat shows up once with its combined totals.
    """
    merged: dict[str, dict] = {}
    for rec in session_records:
        group_key = rec.get("session_key") or f"{provider}:{rec['id']}"
        cur = merged.get(group_key)
        if cur is None:
            cur = {
                "id": rec["id"],
                "session_key": rec.get("session_key"),
                "chat_id": rec.get("chat_id"),
                "title": rec.get("title") or rec["id"][:10],
                "source": rec.get("source") or "other",
                "source_label": rec.get("source_label") or "Other",
                "open": bool(rec.get("open")),
                "running": bool(rec.get("running")),
                "provider": provider,
                "project": rec.get("project") or "",
                "models_out": defaultdict(int),
                "five_hour": _empty_bucket(),
                "today": _empty_bucket(),
                "seven_day": _empty_bucket(),
                "total": _empty_bucket(),
                "last_ts": 0.0,
            }
            merged[group_key] = cur
        else:
            cur["open"] = cur["open"] or bool(rec.get("open"))
            cur["running"] = cur["running"] or bool(rec.get("running"))
            if rec.get("last_ts", 0.0) > cur["last_ts"]:
                cur["id"] = rec["id"]
        for win in ("five_hour", "today", "seven_day", "total"):
            _add_bucket(cur[win], rec[win])
        for m, out_toks in (rec.get("models_out") or {}).items():
            cur["models_out"][m] += out_toks
        if rec.get("last_ts", 0.0) > cur["last_ts"]:
            cur["last_ts"] = rec["last_ts"]

    # Build source breakdowns for each rolling window
    sources_by_window: dict[str, list[dict]] = {}
    for win in ("five_hour", "today", "seven_day", "total"):
        buckets = {
            s: {"source": s, "label": SOURCE_LABELS[s], "sessions": 0, **_empty_bucket()}
            for s in SOURCE_ORDER
        }
        for item in merged.values():
            w = item[win]
            if w["messages"] <= 0 and w["output"] <= 0:
                continue
            b = buckets[item["source"] if item["source"] in buckets else "other"]
            b["sessions"] += 1
            _add_bucket(b, w)
        total_out = sum(b["output"] for b in buckets.values())
        total_msgs = sum(b["messages"] for b in buckets.values())
        rows = []
        for b in buckets.values():
            if b["sessions"] == 0:
                continue
            if total_out > 0:
                share = round((b["output"] / total_out) * 100, 1)
            elif total_msgs > 0:
                share = round((b["messages"] / total_msgs) * 100, 1)
            else:
                share = 0.0
            rows.append({**b, "share_pct": share})
        rows.sort(key=lambda r: (r["output"], r["messages"]), reverse=True)
        sources_by_window["all" if win == "total" else win] = rows

    # Build per-chat list sorted by: running first, then 5h output, then last_ts
    chats_out = []
    for item in merged.values():
        models_sorted = [
            m for m, _ in sorted(item["models_out"].items(), key=lambda kv: kv[1], reverse=True)
        ]
        last_active = (
            datetime.fromtimestamp(item["last_ts"], timezone.utc).isoformat(timespec="seconds")
            if item["last_ts"] > 0
            else None
        )
        chats_out.append({
            "id": item["id"],
            "session_key": item["session_key"],
            "chat_id": item["chat_id"],
            "title": item["title"],
            "source": item["source"],
            "source_label": item["source_label"],
            "open": item["open"],
            "running": item["running"],
            "provider": provider,
            "project": item["project"],
            "models": models_sorted[:3],
            "five_hour": item["five_hour"],
            "today": item["today"],
            "seven_day": item["seven_day"],
            "total": item["total"],
            "last_active": last_active,
            "_last_ts": item["last_ts"],
        })

    chats_out.sort(
        key=lambda c: (
            1 if c["running"] else 0,
            1 if c["open"] else 0,
            1 if c["five_hour"]["messages"] > 0 else 0,
            c["five_hour"]["output"],
            c["_last_ts"],
        ),
        reverse=True,
    )
    trimmed = []
    for c in chats_out[:limit]:
        c = dict(c)
        c.pop("_last_ts", None)
        trimmed.append(c)
    return sources_by_window, trimmed


def build_open_chats(claude_chats: list[dict], gemini_chats: list[dict], codex_chats: list[dict], crew_ctx: dict, strands_chats: list[dict] = ()) -> list[dict]:
    """Combined list of currently open or running Kiro Crew chats across all providers."""
    by_key: dict[str, dict] = {}
    for ch in (*claude_chats, *gemini_chats, *codex_chats, *strands_chats):
        if not (ch.get("open") or ch.get("running")):
            continue
        k = ch.get("session_key") or f"{ch['provider']}:{ch['id']}"
        existing = by_key.get(k)
        if existing is None:
            by_key[k] = dict(ch)
        else:
            # A chat switched between Claude and Gemini: combine stats and show both providers
            merged = dict(existing)
            if existing["provider"] != ch["provider"]:
                merged["provider"] = f"{existing['provider']}+{ch['provider']}"
            merged["running"] = existing["running"] or ch["running"]
            merged["open"] = existing["open"] or ch["open"]
            for win in ("five_hour", "today", "seven_day", "total"):
                b = dict(existing[win])
                _add_bucket(b, ch[win])
                merged[win] = b
            merged["models"] = list(dict.fromkeys([*(existing.get("models") or []), *(ch.get("models") or [])]))[:4]
            if (ch.get("last_active") or "") > (existing.get("last_active") or ""):
                merged["last_active"] = ch["last_active"]
            by_key[k] = merged

    # Include any live running session that hasn't written a token entry yet
    for skey in crew_ctx["running_keys"]:
        if skey in by_key:
            continue
        desc = _describe_mapped(skey, crew_ctx)
        mapped = crew_ctx["session_map"].get(skey) or {}
        prov_raw = mapped.get("provider") or ""
        prov = "gemini" if "anti" in prov_raw else ("claude" if "claude" in prov_raw else (prov_raw or "crew"))
        by_key[skey] = {
            "id": mapped.get("sid") or skey,
            "session_key": skey,
            "chat_id": desc["chat_id"],
            "title": desc["title"],
            "source": desc["source"],
            "source_label": desc["source_label"],
            "open": True,
            "running": True,
            "provider": prov,
            "project": desc["project"],
            "models": [],
            "five_hour": _empty_bucket(),
            "today": _empty_bucket(),
            "seven_day": _empty_bucket(),
            "total": _empty_bucket(),
            "last_active": None,
        }

    result = list(by_key.values())
    result.sort(
        key=lambda c: (
            1 if c["running"] else 0,
            c["five_hour"]["output"],
            c.get("last_active") or "",
        ),
        reverse=True,
    )
    return result
