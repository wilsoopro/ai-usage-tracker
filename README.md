# AI Usage Tracker (Kiro Crew App)

A single-screen, read-only **Kiro Crew** dashboard app (`claude-usage`, v0.6.1) that tracks live plan limits, burn-rate run-out projections, credits, token usage, telemetry, and active chats across **Claude**, **Gemini (Antigravity)**, **Kiro**, **Codex**, and **Strands (Experiential Labs)**.

---

## What It Tracks

| Provider | Plan Limits / Balance | Usage & Token Logs | Extra Features |
| :--- | :--- | :--- | :--- |
| **Claude** (Claude Code) | Live 5-hour & weekly utilization via Anthropic OAuth usage API | `~/.claude/projects/**/*.jsonl` & `settings.json` | Burn-rate run-out projections, 7-day breakdown, cache hit rate |
| **Gemini** (Antigravity) | Live 5-hour & weekly quota + secondary model groups via Google Cloud Code Assist API | `~/.gemini/antigravity-acp/conversations/*.db` (SQLite + protobuf) | Burn-rate projections, thinking token counts, plan tier badge |
| **Kiro** (KAS / Kiro CLI) | Monthly included & bonus credits via `kiro-cli chat --no-interactive /usage` | `~/.kiro/crew/usage/tokens/*.jsonl` | Pro-rated 5-hour & weekly share bars, 7-day credit burn projection |
| **Codex** (ChatGPT) | 5-hour & weekly limit snapshots parsed directly from Codex logs | `~/.codex/sessions/**/*.jsonl` | Token delta tracking (input, cached input, output); never reads auth files |
| **Strands** (Experiential API) | Live USD credit balance + daily/billing-cycle allowances via Experiential Labs API | `~/.kiro/crew/usage/tokens/*.jsonl` | Counterfactual direct-API cost estimate (DeepSeek V4.1 Flash peak/off-peak list rates) |

### Dashboard Features

- **Active Harness Indicator**: Reads `~/.kiro/crew/config.json` (`agent.acp_backend`) to highlight whichever harness new chats currently use, with a one-click link to **Settings** (`/settings`) to swap.
- **Quick Tab Flip**: Press **`F`** anywhere on the page (or click **Flip to ...**) to cycle across Claude, Gemini, Kiro, Codex, and Strands.
- **Run-Out Projections**: Background pollers record lightweight timestamped limit snapshots every 5 minutes (retained 8 days) to project whether your 5-hour or weekly window will stay on track or hit 100% before reset.
- **Limit Alerts & Desktop Notifications**:
  - **Plan windows (Claude, Gemini, Codex, Kiro)**: Warning at `>= 80%` or when projected to run out before reset; critical at `>= 95%` or full.
  - **Strands balance**: Warning at `>= 75%` used; critical at `>= 90%` used or `< $1.00` remaining.
  - Optional browser notifications via **Turn on alerts**.
- **Open Chats Attribution**: Cross-references Kiro Crew's `session_map.json`, `sessions/*.jsonl`, and live `session_pid_*.txt` files to show currently open/running chats (merging chats that switched providers) and break down usage by source (`Dashboard Chats`, `App Chats`, `Subagents`, `Memory & Indexing`, `Background Helpers`, `CLI / Other`).
- **Rolling Windows & Telemetry**: `5-hour`, `Today`, `7-day`, and `All-time` views, a 14-day daily chart, per-model breakdowns, and a full Kiro Crew telemetry table (by model, surface, agent, app, day, stop reason, and last 40 turns).
- **Auto-Refresh**: Refreshes every 60 seconds automatically, plus a manual **Refresh** button (throttled to at most once every 30 seconds against upstream APIs).

---

## Requirements

- **Kiro Crew** installed and running.
- **Python 3.10+** (uses Python's standard library only — no `pip install` needed).
- **Node.js 18+** — *optional*, only needed if you edit `ui/src/App.tsx` and rebuild. The pre-built `ui/dist/index.mjs` bundle is included.
- At least one supported AI tool signed in locally. Missing or unsigned-in tools are skipped cleanly with a helpful note on their card.

---

## Installation

### 1. Get the App Folder

Clone this repository (or unzip a release archive):

```bash
git clone https://github.com/wilsoopro/ai-usage-tracker.git claude-usage
```

### 2. Install and Enable in Kiro Crew

```bash
kirocrew app install /path/to/claude-usage
kirocrew app enable claude-usage
```

If Kiro Crew is already running and the new page does not appear immediately, restart the Kiro Crew gateway. Then open **AI Usage** (`/apps/claude-usage`) from the Kiro Crew sidebar.

---

## Provider Setup

You do not need to configure every provider — each card activates automatically once its local CLI or key is present:

| Provider | How to Connect | Local Path / Variable Read |
| :--- | :--- | :--- |
| **Claude** | Sign in with `claude auth login` (Claude subscription plan; API-key-only logins have no plan limits) | `~/.claude/.credentials.json`, `~/.claude/projects/**/*.jsonl` |
| **Gemini (Antigravity)** | Sign in by starting a Gemini/Antigravity chat in Kiro Crew | `~/.gemini/antigravity-acp/acp_token.json`, `conversations/*.db` |
| **Kiro** | Install `kiro-cli` and run `kiro-cli login` | `kiro-cli` binary + `~/.kiro/crew/usage/tokens/*.jsonl` |
| **Codex** | Run `codex login` and start at least one Codex chat | `~/.codex/sessions/**/*.jsonl` |
| **Strands (Experiential Labs)** | Add `EXPLABS_API_KEY=xpl_...` to your environment, `~/.kiro/crew/workspace/.env.explabs`, or `~/.kiro/crew/.env` | `EXPLABS_API_KEY` + `~/.kiro/crew/usage/tokens/*.jsonl` |

---

## Privacy & Security

- **Localhost only**: The Python backend binds exclusively to `127.0.0.1` on an auto-assigned port managed by Kiro Crew.
- **Read-only on credentials and logs**: The app never modifies your Claude, Gemini, Codex, or Kiro sign-in files or chat databases (SQLite DBs are copied to a temporary folder before reading).
- **Zero token leakage**: OAuth tokens and API keys are read in memory, sent only to their official provider usage endpoints (`api.anthropic.com`, `oauth2.googleapis.com` / `cloudcode-pa.googleapis.com`, `api.experientiallabs.ai`), and never written to disk, logged, or sent to the frontend UI.
- **Minimal local state**: Only timestamped window-percentage readings (`history.jsonl`, `gemini_history.jsonl`, `kiro_plan_history.jsonl`) are saved under the app's `data/` directory to power run-out projections.

---

## Project Structure

```text
claude-usage/
├── app.json                   # Kiro Crew app manifest (route: /apps/claude-usage)
├── README.md                  # This guide
├── assets/
│   └── icon.png               # App icon
├── backend/
│   ├── server.py              # HTTP server (127.0.0.1), Claude JSONL parser, /api/overview
│   ├── limits.py              # Claude OAuth plan limits poller + run-out projection
│   ├── gemini_limits.py       # Google Cloud Code Assist quota poller + projection
│   ├── providers.py           # Gemini SQLite/protobuf, Codex JSONL, and Strands parsers
│   ├── kiro_usage.py          # kiro-cli /usage parser + Kiro Crew token telemetry
│   ├── experiential.py        # Experiential Labs live USD balance & activity poller
│   └── crew_sessions.py       # Kiro Crew session attribution & open-chat merger
└── ui/
    ├── package.json           # React 18 + Vite 5 build config
    ├── vite.config.ts         # Builds ES module bundle to dist/index.mjs
    ├── src/
    │   └── App.tsx            # Complete AI Usage dashboard UI
    └── dist/
        └── index.mjs          # Pre-built UI bundle served by Kiro Crew
```

---

## Backend API Endpoints

All routes are read-only `GET` endpoints returning JSON with `Cache-Control: no-store`. Append `?refresh=1` to force an upstream limit check (still respects the 30-second minimum fetch cooldown).

| Endpoint | Description |
| :--- | :--- |
| `/health` | Health check (`{"status": "ok", "app": "claude-usage"}`) |
| `/api/overview` | Combined payload used by the UI (all 5 providers, limits, telemetry, active harness, open chats) |
| `/api/usage` | Claude local JSONL usage, rolling windows, sources, chats, and Claude settings |
| `/api/limits` | Claude 5-hour & weekly plan limits and run-out projections |
| `/api/gemini` | Gemini (Antigravity) conversation token usage and chats |
| `/api/gemini-limits` | Gemini live quota summary, model groups, and projections |
| `/api/codex` | Codex session usage and latest rate-limit windows |
| `/api/kiro` | Kiro per-turn telemetry and `kiro-cli /usage` monthly plan credits |
| `/api/strands` | Strands turns, counterfactual direct-API cost estimate, and Experiential balance |
| `/api/experiential` | Live Experiential Labs USD credit balance and today's activity |
| `/api/telemetry` | Cross-provider Kiro Crew telemetry (by model, surface, agent, app, day, recent turns) |
| `/api/harness` | Currently active Kiro Crew harness from `~/.kiro/crew/config.json` |

---

## Optional Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `9100` (set to `auto` by Kiro Crew) | Localhost port for `backend/server.py` |
| `KIROCREW_HOME` | `~/.kiro/crew` | Override Kiro Crew data directory |
| `KIROCREW_APP_DATA_DIR` | `~/.kiro/crew/apps/claude-usage/data` | Where projection history JSONL files are stored |
| `CLAUDE_CONFIG_DIR` | `~/.claude` | Override Claude Code config & credentials directory |
| `GEMINI_HOME` | `~/.gemini` | Override Antigravity directory |
| `CODEX_HOME` | `~/.codex` | Override Codex directory |
| `EXPLABS_API_KEY` | *(read from `.env.explabs` or `.env`)* | Experiential Labs API key (`xpl_...`) |
| `ANTIGRAVITY_CLIENT_ID` | *(read from `acp_token.json`)* | Optional OAuth client ID fallback for Gemini token refresh |
| `ANTIGRAVITY_CLIENT_SECRET` | *(read from `acp_token.json`)* | Optional OAuth client secret fallback for Gemini token refresh |

---

## Development & Rebuilding the UI

If you modify `ui/src/App.tsx`:

```bash
cd claude-usage/ui
npm install
npm run build
```

This regenerates `ui/dist/index.mjs`. Re-run `kirocrew app install /path/to/claude-usage` (or sync the built `dist/index.mjs` and updated `backend/*.py` files into your installed app directory) and restart the app backend if Python files changed.

---

## Troubleshooting

- **Claude card says sign-in expired**: Send one message in a Claude chat (or run `claude` once in a terminal) so Claude Code refreshes `~/.claude/.credentials.json`, then click **Refresh**.
- **Gemini card says not signed in / expired**: Open or send a message in a Gemini (Antigravity) chat to refresh `~/.gemini/antigravity-acp/acp_token.json`, then click **Refresh**.
- **Kiro card says `kiro-cli not found`**: Ensure `kiro-cli` is on your `PATH` or at `~/.local/bin/kiro-cli`, and run `kiro-cli login`.
- **Strands card shows no balance**: Set `EXPLABS_API_KEY` in your environment, `~/.kiro/crew/workspace/.env.explabs`, or `~/.kiro/crew/.env`. Per-turn Kiro Crew telemetry still displays without the key.
- **Projection says "Measuring pace..."**: Projections appear automatically once at least 2 readings exist within the same reset window (10 minutes apart for 5-hour limits; 1 hour apart for weekly limits).
- **UI fails to load module**: Ensure `ui/dist/index.mjs` exists. If missing, run `npm install && npm run build` inside `ui/`.
