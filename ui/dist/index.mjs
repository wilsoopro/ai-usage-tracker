import { jsxs as n, jsx as e, Fragment as T } from "react/jsx-runtime";
import { useAppApi as Fe } from "@kirocrew/app-sdk";
import { PageHeader as Ee } from "@kirocrew/app-sdk/ui";
import { Activity as Be, SlidersHorizontal as De, ArrowLeftRight as Ue, RefreshCw as Ge, Clock as He, AlertTriangle as Ce, CheckCircle2 as Ke, MessageSquare as Pe, ExternalLink as $e, Layers as We } from "lucide-react";
import { useState as M, useRef as Se, useCallback as J, useEffect as Y } from "react";
const Ve = "/apps/claude-usage/api", we = { claude: "gemini", gemini: "kiro", kiro: "codex", codex: "strands", strands: "claude" }, w = {
  claude: {
    label: "Claude",
    sub: "Claude Code",
    accent: "#d97757",
    softBg: "rgba(217, 119, 87, 0.12)"
  },
  gemini: {
    label: "Gemini",
    sub: "Antigravity",
    accent: "#4f8cff",
    softBg: "rgba(79, 140, 255, 0.12)"
  },
  kiro: {
    label: "Kiro",
    sub: "Credits",
    accent: "#9046ff",
    softBg: "rgba(144, 70, 255, 0.12)"
  },
  codex: {
    label: "Codex",
    sub: "ChatGPT",
    accent: "#10a37f",
    softBg: "rgba(16, 163, 127, 0.12)"
  },
  strands: {
    label: "Strands",
    sub: "Experiential API",
    accent: "#c026d3",
    softBg: "rgba(192, 38, 211, 0.12)"
  }
}, X = {
  chat: "#4f8cff",
  subagent: "#a855f7",
  memory: "#f59e0b",
  background: "#64748b",
  app: "#10b981",
  other: "#94a3b8"
}, qe = {
  "claude-opus-4-8": "Opus 4.8",
  "claude-sonnet-5": "Sonnet 5",
  "claude-opus-5-5": "Opus 5.5",
  "claude-sonnet-5-5": "Sonnet 5.5",
  "claude-haiku-5-5": "Haiku 5.5",
  "claude-fable-5-2": "Fable 5.2",
  "gemini-4-neon": "Gemini 4 Neon",
  "gemini-4-carbon": "Gemini 4 Carbon",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
  "litellm/openai/deepseek-v4.1-flash-1214-uncensored:free": "DeepSeek V4.1 Flash",
  "litellm/openai/deepseek-v4.1-flash-1214-uncensored-fast": "DeepSeek V4.1 Flash Fast",
  "deepseek-v4.1-flash-1214-uncensored-fast": "DeepSeek V4.1 Flash Fast",
  "(default)": "Background helper"
}, E = (i) => qe[i] ?? i, f = (i = 0) => i >= 1e9 ? `${(i / 1e9).toFixed(2)}B` : i >= 1e6 ? `${(i / 1e6).toFixed(1)}M` : i >= 1e3 ? `${(i / 1e3).toFixed(i >= 1e4 ? 0 : 1)}k` : String(i), $ = (i) => {
  if (!i) return "--";
  const t = new Date(i);
  return Number.isNaN(t.getTime()) ? "--" : t.toDateString() === (/* @__PURE__ */ new Date()).toDateString() ? t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : t.toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}, R = (i) => {
  if (!i) return "No recent runs";
  const t = Date.now() - new Date(i).getTime();
  if (Number.isNaN(t) || t < 0) return "Just now";
  const d = Math.floor(t / 6e4);
  if (d < 1) return "Just now";
  if (d < 60) return `${d}m ago`;
  const l = Math.floor(d / 60);
  return l < 24 ? `${l}h ago` : `${Math.floor(l / 24)}d ago`;
}, Te = (i) => {
  if (!i) return null;
  const t = i.cache_read || 0, d = (i.input || 0) + (i.cache_write || 0) + t;
  return d <= 0 ? null : Math.round(t / d * 100);
}, Je = (i) => {
  const t = { input: 0, output: 0, thinking: 0, cache_write: 0, cache_read: 0, messages: 0, credits: 0 };
  if (!i) return t;
  for (const d of Object.values(i))
    t.input += d.input || 0, t.output += d.output || 0, t.thinking += d.thinking || 0, t.cache_write += d.cache_write || 0, t.cache_read += d.cache_read || 0, t.messages += d.messages || 0, t.credits += d.credits || 0;
  return t;
}, B = (i, t) => {
  if (!i) return t != null ? `${Math.round(t)}% remaining` : "";
  switch (i.status) {
    case "full":
      return "Limit reached";
    case "will_run_out":
      return `Runs out ~${$(i.full_at)}`;
    case "on_track":
      return `On track · ~${i.at_reset ?? "?"}% by reset`;
    case "idle":
      return "Not rising right now";
    case "learning":
      return t != null ? `${Math.round(t)}% left · measuring pace` : "Measuring pace...";
    default:
      return t != null ? `${Math.round(t)}% remaining` : "";
  }
}, K = (i, t) => t === "five_hour" ? i.five_hour : t === "today" ? i.today : t === "seven_day" ? i.seven_day : i.total, Xe = (i) => i.includes("gemini") && i.includes("claude") ? "#8b7cf6" : i.includes("gemini") ? w.gemini.accent : i.includes("codex") ? w.codex.accent : i.includes("kiro") ? w.kiro.accent : i.includes("strands") ? w.strands.accent : w.claude.accent, Ye = (i) => i.includes("gemini") && i.includes("claude") ? "Claude + Gemini" : i.includes("gemini") ? "Gemini" : i.includes("codex") ? "Codex" : i.includes("claude") ? "Claude" : i.includes("strands") ? "Strands" : i, Qe = `
.aiu-root {
  --aiu-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.aiu-mono {
  font-family: var(--aiu-mono);
  font-variant-numeric: tabular-nums;
}
.aiu-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.aiu-cluster {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.aiu-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 0 13px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--card, transparent);
  color: var(--text);
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.14);
  transition: transform 0.08s ease, border-color 0.15s ease, background 0.15s ease;
}
.aiu-btn:hover:not(:disabled) {
  border-color: var(--text);
}
.aiu-btn:active:not(:disabled) {
  transform: translateY(1px);
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.14);
}
.aiu-btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.aiu-btn-primary {
  border-color: var(--accent);
}
.aiu-pill-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
  text-decoration: none;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  transition: color 0.15s ease, border-color 0.15s ease;
}
.aiu-pill-link:hover {
  color: var(--text);
  border-color: var(--text);
}
.aiu-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--muted);
  font-size: 11.5px;
  font-weight: 550;
  cursor: pointer;
  transition: color 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.aiu-chip:hover {
  color: var(--text);
  border-color: var(--text);
}
.aiu-chip[data-active="true"] {
  color: var(--text);
  border-color: var(--accent, var(--text));
  background: color-mix(in srgb, var(--accent, var(--text)) 12%, transparent);
}
.aiu-deck {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}
@media (max-width: 740px) {
  .aiu-deck {
    grid-template-columns: 1fr;
  }
}
.aiu-account {
  position: relative;
  text-align: left;
  width: 100%;
  padding: 16px 18px 14px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--card, transparent);
  color: var(--text);
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.18s ease, transform 0.1s ease, box-shadow 0.18s ease;
}
.aiu-account:hover {
  border-color: color-mix(in srgb, var(--acc) 65%, var(--border));
}
.aiu-account:active {
  transform: translateY(1px);
}
.aiu-account[data-selected="true"] {
  border-color: var(--acc);
  box-shadow: 0 0 0 1px var(--acc), 0 8px 24px -16px rgba(0, 0, 0, 0.45);
}
.aiu-account-topstrip {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--acc);
  opacity: 0.25;
  transition: opacity 0.18s ease;
}
.aiu-account[data-selected="true"] .aiu-account-topstrip {
  opacity: 1;
}
.aiu-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
}
.aiu-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: aiu-pulse 2s infinite;
}
@keyframes aiu-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.aiu-deck-foot {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  grid-auto-flow: column;
  gap: 10px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.aiu-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.48fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
@media (max-width: 960px) {
  .aiu-workspace {
    grid-template-columns: 1fr;
  }
}
.aiu-panel {
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card, transparent);
  padding: 16px 18px;
  margin-bottom: 16px;
}
.aiu-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.aiu-panel-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--muted);
}
.aiu-track {
  height: 9px;
  border-radius: 999px;
  background: var(--border);
  overflow: hidden;
}
.aiu-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}
.aiu-table-wrap {
  width: 100%;
  overflow-x: auto;
}
.aiu-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.aiu-table th {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
  padding: 0 8px 8px 0;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}
.aiu-table th:last-child,
.aiu-table td:last-child {
  padding-right: 0;
}
.aiu-table td {
  padding: 8px 8px 8px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  vertical-align: middle;
}
.aiu-table tr:last-child td {
  border-bottom: none;
}
.aiu-chat-link {
  color: var(--text);
  text-decoration: none;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
}
.aiu-chat-link:hover {
  color: var(--accent, #4f8cff);
  text-decoration: underline;
}
.aiu-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}
.aiu-subbox {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--border) 75%, transparent);
  background: color-mix(in srgb, var(--border) 22%, transparent);
}
.aiu-kv {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 7px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
  font-size: 13px;
}
.aiu-kv:last-child {
  border-bottom: none;
}
.aiu-spin {
  animation: aiu-spin 0.9s linear infinite;
}
@keyframes aiu-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
.aiu-skel {
  border-radius: 8px;
  background: var(--border);
  opacity: 0.45;
  animation: aiu-pulse 1.5s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  .aiu-dot, .aiu-spin, .aiu-skel { animation: none; }
  .aiu-fill { transition: none; }
}
`;
function Ze({ w: i, accent: t }) {
  var r, c, u, o;
  const d = Math.min(100, Math.max(0, i.percent)), l = ((r = i.projection) == null ? void 0 : r.status) === "will_run_out" || ((c = i.projection) == null ? void 0 : c.status) === "full" || d >= 90, p = l ? "var(--danger, #e5484d)" : t, s = B(i.projection, i.remaining_percent);
  return /* @__PURE__ */ n("div", { style: { marginBottom: 14 }, children: [
    /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }, children: [
      /* @__PURE__ */ e("span", { style: { fontSize: 13.5, fontWeight: 600 }, children: i.label }),
      /* @__PURE__ */ n("div", { className: "aiu-mono", style: { display: "flex", alignItems: "baseline", gap: 10 }, children: [
        ((u = i.projection) == null ? void 0 : u.rate_per_hour) != null && i.projection.rate_per_hour > 0 && /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
          i.projection.rate_per_hour,
          "%/hr"
        ] }),
        /* @__PURE__ */ n("span", { style: { fontSize: 15, fontWeight: 700, color: l ? "var(--danger, #e5484d)" : "var(--text)" }, children: [
          Math.round(d),
          "%"
        ] })
      ] })
    ] }),
    /* @__PURE__ */ e("div", { className: "aiu-track", children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${d}%`, background: p } }) }),
    /* @__PURE__ */ n(
      "div",
      {
        style: {
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          marginTop: 5,
          fontSize: 12,
          color: "var(--muted)",
          flexWrap: "wrap"
        },
        children: [
          /* @__PURE__ */ n("span", { style: { display: "inline-flex", alignItems: "center", gap: 4 }, children: [
            /* @__PURE__ */ e(He, { size: 12 }),
            " ",
            i.resets_at ? `Resets ${$(i.resets_at)}` : "No reset"
          ] }),
          /* @__PURE__ */ n(
            "span",
            {
              style: {
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                color: l ? "var(--danger, #e5484d)" : "var(--muted)",
                fontWeight: l ? 600 : 400
              },
              children: [
                l ? /* @__PURE__ */ e(Ce, { size: 12 }) : ((o = i.projection) == null ? void 0 : o.status) === "on_track" ? /* @__PURE__ */ e(Ke, { size: 12 }) : null,
                s
              ]
            }
          )
        ]
      }
    )
  ] });
}
function et({
  usage: i,
  limits: t,
  selected: d,
  inUse: l,
  onSelect: p,
  tel: s
}) {
  var v, N, a, h, _, x;
  const r = w.claude, c = (v = t == null ? void 0 : t.windows) == null ? void 0 : v.five_hour;
  (N = t == null ? void 0 : t.windows) == null || N.seven_day;
  const u = (a = i == null ? void 0 : i.rolling) == null ? void 0 : a.five_hour, o = i == null ? void 0 : i.pace, m = c ? ((h = c.projection) == null ? void 0 : h.status) === "will_run_out" || c.percent >= 90 : !1;
  return /* @__PURE__ */ n(
    "button",
    {
      type: "button",
      className: "aiu-account",
      "data-selected": d,
      style: { "--acc": r.accent },
      onClick: p,
      children: [
        /* @__PURE__ */ e("div", { className: "aiu-account-topstrip" }),
        /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { style: { fontSize: 16, fontWeight: 700 }, children: r.label }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: r.sub })
          ] }),
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
            l && /* @__PURE__ */ n("span", { className: "aiu-badge", style: { background: r.softBg, color: r.accent }, children: [
              /* @__PURE__ */ e("span", { className: "aiu-dot" }),
              " IN USE"
            ] }),
            d && /* @__PURE__ */ e("span", { className: "aiu-badge", style: { border: "1px solid var(--border)", color: "var(--text)" }, children: "VIEWING" })
          ] })
        ] }),
        /* @__PURE__ */ e("div", { style: { marginTop: 14 }, children: c ? /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
            /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
              /* @__PURE__ */ n(
                "span",
                {
                  className: "aiu-mono",
                  style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: m ? "var(--danger, #e5484d)" : "var(--text)" },
                  children: [
                    Math.round(c.percent),
                    "%"
                  ]
                }
              ),
              /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "5-hour plan limit" })
            ] }),
            /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
              "Resets ",
              $(c.resets_at)
            ] })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e(
            "div",
            {
              className: "aiu-fill",
              style: {
                width: `${Math.min(100, Math.max(0, c.percent))}%`,
                background: m ? "var(--danger, #e5484d)" : r.accent
              }
            }
          ) }),
          /* @__PURE__ */ e(
            "div",
            {
              style: {
                marginTop: 6,
                fontSize: 12,
                color: m ? "var(--danger, #e5484d)" : "var(--muted)",
                fontWeight: m ? 600 : 400
              },
              children: B(c.projection) || "Live OAuth reading"
            }
          )
        ] }) : /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05 }, children: f((u == null ? void 0 : u.output) || 0) }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "5h output tokens" })
          ] }),
          /* @__PURE__ */ e("div", { style: { marginTop: 8, fontSize: 12, color: "var(--muted)" }, children: ((_ = t == null ? void 0 : t.error) == null ? void 0 : _.message) || "Plan limits waiting for first reading" })
        ] }) }),
        /* @__PURE__ */ e(P, { w: (x = t == null ? void 0 : t.windows) == null ? void 0 : x.seven_day, accent: w.claude.accent }),
        /* @__PURE__ */ n("div", { className: "aiu-deck-foot", children: [
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "5h output" }),
            /* @__PURE__ */ n("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: [
              f((u == null ? void 0 : u.output) || 0),
              /* @__PURE__ */ n("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)", marginLeft: 4 }, children: [
                "(",
                (u == null ? void 0 : u.messages) || 0,
                ")"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Activity" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 13, fontWeight: 600, marginTop: 2 }, children: (o == null ? void 0 : o.status) === "active" ? `${o.messages_per_hour}/hr` : R(o == null ? void 0 : o.last_active) })
          ] })
        ] }),
        /* @__PURE__ */ e(G, { tel: s, tab: "claude" })
      ]
    }
  );
}
function tt({
  usage: i,
  limits: t,
  selected: d,
  inUse: l,
  onSelect: p,
  tel: s
}) {
  var a, h, _, x, y, z, j;
  const r = w.gemini, c = (a = t == null ? void 0 : t.windows) == null ? void 0 : a.five_hour;
  (h = t == null ? void 0 : t.windows) == null || h.seven_day;
  const u = (_ = i == null ? void 0 : i.rolling) == null ? void 0 : _.five_hour, o = (x = i == null ? void 0 : i.rolling) == null ? void 0 : x.seven_day, m = i == null ? void 0 : i.pace, v = c ? ((y = c.projection) == null ? void 0 : y.status) === "will_run_out" || c.percent >= 90 : !1, N = o != null && o.output ? Math.min(100, Math.round(((u == null ? void 0 : u.output) || 0) / o.output * 100)) : 0;
  return /* @__PURE__ */ n(
    "button",
    {
      type: "button",
      className: "aiu-account",
      "data-selected": d,
      style: { "--acc": r.accent },
      onClick: p,
      children: [
        /* @__PURE__ */ e("div", { className: "aiu-account-topstrip" }),
        /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ e("span", { style: { fontSize: 16, fontWeight: 700 }, children: r.label }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: t != null && t.tier ? `${r.sub} · ${t.tier}` : r.sub })
          ] }),
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
            l && /* @__PURE__ */ n("span", { className: "aiu-badge", style: { background: r.softBg, color: r.accent }, children: [
              /* @__PURE__ */ e("span", { className: "aiu-dot" }),
              " IN USE"
            ] }),
            d && /* @__PURE__ */ e("span", { className: "aiu-badge", style: { border: "1px solid var(--border)", color: "var(--text)" }, children: "VIEWING" })
          ] })
        ] }),
        /* @__PURE__ */ e("div", { style: { marginTop: 14 }, children: c ? /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
            /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
              /* @__PURE__ */ n(
                "span",
                {
                  className: "aiu-mono",
                  style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: v ? "var(--danger, #e5484d)" : "var(--text)" },
                  children: [
                    Math.round(c.percent),
                    "%"
                  ]
                }
              ),
              /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "5-hour plan limit" })
            ] }),
            /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
              "Resets ",
              $(c.resets_at)
            ] })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e(
            "div",
            {
              className: "aiu-fill",
              style: {
                width: `${Math.min(100, Math.max(0, c.percent))}%`,
                background: v ? "var(--danger, #e5484d)" : r.accent
              }
            }
          ) }),
          /* @__PURE__ */ e(
            "div",
            {
              style: {
                marginTop: 6,
                fontSize: 12,
                color: v ? "var(--danger, #e5484d)" : "var(--muted)",
                fontWeight: v ? 600 : 400
              },
              children: B(c.projection, c.remaining_percent) || "Live Google quota"
            }
          )
        ] }) : /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ e("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05 }, children: f((u == null ? void 0 : u.output) || 0) }),
            /* @__PURE__ */ n("span", { style: { fontSize: 12, color: "var(--muted)" }, children: [
              "5h output · ",
              (u == null ? void 0 : u.messages) || 0,
              " replies"
            ] })
          ] }) }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${N}%`, background: r.accent } }) }),
          /* @__PURE__ */ e("div", { style: { marginTop: 6, fontSize: 12, color: "var(--muted)" }, children: ((z = t == null ? void 0 : t.error) == null ? void 0 : z.message) || "Waiting for first Google quota reading" })
        ] }) }),
        /* @__PURE__ */ e(P, { w: (j = t == null ? void 0 : t.windows) == null ? void 0 : j.seven_day, accent: w.gemini.accent }),
        /* @__PURE__ */ n("div", { className: "aiu-deck-foot", children: [
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "5h output" }),
            /* @__PURE__ */ n("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: [
              f((u == null ? void 0 : u.output) || 0),
              /* @__PURE__ */ n("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)", marginLeft: 4 }, children: [
                "(",
                (u == null ? void 0 : u.messages) || 0,
                ")"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Activity" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 13, fontWeight: 600, marginTop: 2 }, children: (m == null ? void 0 : m.status) === "active" ? `${m.messages_per_hour}/hr` : R(m == null ? void 0 : m.last_active) })
          ] })
        ] }),
        /* @__PURE__ */ e(G, { tel: s, tab: "gemini" })
      ]
    }
  );
}
const W = (i = 0) => i >= 100 ? i.toFixed(0) : i >= 10 ? i.toFixed(1) : i.toFixed(2), C = (i = 0) => `$${i >= 100 ? i.toFixed(0) : i.toFixed(2)}`, L = (i = 0) => `$${i >= 100 ? i.toFixed(0) : i >= 1 ? i.toFixed(2) : i >= 0.01 ? i.toFixed(3) : i > 0 ? i.toFixed(4) : "0.00"}`, ze = (i = 0) => i >= 3600 ? `${(i / 3600).toFixed(1)}h` : i >= 60 ? `${Math.round(i / 60)}m` : `${Math.round(i)}s`;
function P({ w: i, accent: t }) {
  var p;
  const d = i ? Math.min(100, Math.max(0, i.percent)) : 0, l = i ? ((p = i.projection) == null ? void 0 : p.status) === "will_run_out" || i.percent >= 90 : !1;
  return /* @__PURE__ */ n("div", { style: { marginTop: 12 }, children: [
    /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
      /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
        /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 20, fontWeight: 700, lineHeight: 1.1, color: l ? "var(--danger, #e5484d)" : "var(--text)" }, children: i ? `${Math.round(i.percent)}%` : "--" }),
        /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "Weekly limit" })
      ] }),
      /* @__PURE__ */ e("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: i != null && i.resets_at ? `Resets ${$(i.resets_at)}` : "" })
    ] }),
    /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 6 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${i ? Math.max(1, d) : 0}%`, background: l ? "var(--danger, #e5484d)" : t } }) }),
    i && /* @__PURE__ */ e("div", { style: { marginTop: 5, fontSize: 12, color: l ? "var(--danger, #e5484d)" : "var(--muted)", fontWeight: l ? 600 : 400 }, children: B(i.projection, i.remaining_percent) })
  ] });
}
function G({ tel: i, tab: t }) {
  var p, s;
  const d = (s = (p = i == null ? void 0 : i.tabs) == null ? void 0 : p[t]) == null ? void 0 : s.windows, l = (r) => r ? r.credits ? `${W(r.credits)} cr` : r.cost_usd ? C(r.cost_usd) : "0" : "--";
  return /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, marginTop: 10, paddingTop: 8, borderTop: "1px solid var(--border)", fontSize: 11.5, color: "var(--muted)" }, children: [
    /* @__PURE__ */ e("span", { children: "Crew spend" }),
    /* @__PURE__ */ n("span", { className: "aiu-mono", children: [
      "5h ",
      l(d == null ? void 0 : d.five_hour),
      " · 7d ",
      l(d == null ? void 0 : d.seven_day),
      " · all ",
      l(d == null ? void 0 : d.all)
    ] })
  ] });
}
function it(i) {
  var s, r, c, u;
  if (!i) return [];
  const t = [], d = (o, m, v) => {
    var a, h, _;
    if (!m) return;
    const N = ((a = m.projection) == null ? void 0 : a.status) === "will_run_out";
    m.percent >= 95 || ((h = m.projection) == null ? void 0 : h.status) === "full" ? t.push({ id: `${o}-${v}-crit`, level: "crit", text: `${o} ${m.label || v} is at ${Math.round(m.percent)}%. Resets ${$(m.resets_at)}.` }) : m.percent >= 80 ? t.push({ id: `${o}-${v}-warn`, level: "warn", text: `${o} ${m.label || v} is at ${Math.round(m.percent)}%. Resets ${$(m.resets_at)}.` }) : N && t.push({ id: `${o}-${v}-run`, level: "warn", text: `${o} ${m.label || v} will run out about ${$((_ = m.projection) == null ? void 0 : _.full_at)}.` });
  };
  for (const [o, m] of Object.entries(((s = i.limits) == null ? void 0 : s.windows) ?? {})) d("Claude", m, o);
  for (const [o, m] of Object.entries(((r = i.gemini_limits) == null ? void 0 : r.windows) ?? {})) d("Gemini", m, o);
  for (const [o, m] of Object.entries(((u = (c = i.codex) == null ? void 0 : c.limits) == null ? void 0 : u.windows) ?? {})) d("Codex", m, o);
  const l = i.kiro_plan;
  (l == null ? void 0 : l.used) != null && l.included && d("Kiro", { percent: l.percent ?? 100 * l.used / l.included, resets_at: l.resets_at ?? l.resets_on ?? null, label: "monthly credits", projection: l.projection }, "plan");
  const p = i.experiential;
  if (p && p.remaining_usd != null && p.total_usd) {
    const o = p.percent_used ?? 100 * (p.used_usd || 0) / p.total_usd;
    o >= 90 || p.remaining_usd < 1 ? t.push({ id: "strands-balance-crit", level: "crit", text: `Strands credits low: ${C(p.remaining_usd)} left of ${C(p.total_usd)}.` }) : o >= 75 && t.push({ id: "strands-balance-warn", level: "warn", text: `Strands credits at ${Math.round(o)}% used. ${C(p.remaining_usd)} left.` });
  }
  return t;
}
function nt({ alerts: i }) {
  const [t, d] = M([]);
  Y(() => {
    if (typeof Notification > "u" || Notification.permission !== "granted") return;
    let s = [];
    try {
      s = JSON.parse(localStorage.getItem("aiu-alerts-seen") || "[]");
    } catch {
      s = [];
    }
    const r = i.filter((c) => !s.includes(c.id));
    r.forEach((c) => new Notification("AI Usage", { body: c.text })), r.length && localStorage.setItem("aiu-alerts-seen", JSON.stringify([...s, ...r.map((c) => c.id)].slice(-60)));
  }, [i]);
  const l = i.filter((s) => !t.includes(s.id)), p = typeof Notification < "u" && Notification.permission === "default";
  return !l.length && !p ? null : /* @__PURE__ */ n("div", { style: { marginBottom: 14, display: "grid", gap: 8 }, children: [
    l.map((s) => /* @__PURE__ */ n(
      "div",
      {
        className: "aiu-panel",
        style: {
          margin: 0,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          borderColor: s.level === "crit" ? "var(--danger, #e5484d)" : "#f59e0b"
        },
        children: [
          /* @__PURE__ */ n("span", { style: { display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }, children: [
            /* @__PURE__ */ e(Ce, { size: 14, color: s.level === "crit" ? "#e5484d" : "#f59e0b" }),
            s.text
          ] }),
          /* @__PURE__ */ e("button", { type: "button", className: "aiu-btn", onClick: () => d((r) => [...r, s.id]), children: "Dismiss" })
        ]
      },
      `al-${s.id}`
    )),
    p && /* @__PURE__ */ n("div", { style: { fontSize: 12, color: "var(--muted)" }, children: [
      "Want a pop-up when a limit gets close?",
      " ",
      /* @__PURE__ */ e("button", { type: "button", className: "aiu-btn", onClick: () => void Notification.requestPermission().then(() => d((s) => [...s])), children: "Turn on alerts" })
    ] })
  ] });
}
function at({
  usage: i,
  selected: t,
  onSelect: d,
  tel: l
}) {
  var c, u, o, m, v, N, a, h;
  const p = w.codex, s = (u = (c = i == null ? void 0 : i.limits) == null ? void 0 : c.windows) == null ? void 0 : u.five_hour;
  (m = (o = i == null ? void 0 : i.limits) == null ? void 0 : o.windows) == null || m.seven_day;
  const r = s ? s.percent >= 90 || ((v = s.projection) == null ? void 0 : v.status) === "will_run_out" : !1;
  return /* @__PURE__ */ n("button", { type: "button", className: "aiu-account", "data-selected": t, style: { "--acc": p.accent }, onClick: d, children: [
    /* @__PURE__ */ e("div", { className: "aiu-account-topstrip" }),
    /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
      /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [
        /* @__PURE__ */ e("span", { style: { fontSize: 16, fontWeight: 700 }, children: p.label }),
        /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: p.sub })
      ] }),
      t && /* @__PURE__ */ e("span", { className: "aiu-badge", style: { border: "1px solid var(--border)", color: "var(--text)" }, children: "VIEWING" })
    ] }),
    /* @__PURE__ */ e("div", { style: { marginTop: 14 }, children: s ? /* @__PURE__ */ n(T, { children: [
      /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
        /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
          /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: r ? "var(--danger, #e5484d)" : "var(--text)" }, children: [
            Math.round(s.percent),
            "%"
          ] }),
          /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "5-hour limit" })
        ] }),
        /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
          "Resets ",
          $(s.resets_at)
        ] })
      ] }),
      /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${Math.min(100, Math.max(1, s.percent))}%`, background: r ? "var(--danger, #e5484d)" : p.accent } }) }),
      /* @__PURE__ */ e("div", { style: { marginTop: 6, fontSize: 12, color: "var(--muted)" }, children: B(s.projection, s.remaining_percent) })
    ] }) : /* @__PURE__ */ e("div", { style: { fontSize: 12.5, color: "var(--muted)" }, children: (i == null ? void 0 : i.note) || "No Codex limits read yet. Run a Codex chat to fill this in." }) }),
    /* @__PURE__ */ e(P, { w: (a = (N = i == null ? void 0 : i.limits) == null ? void 0 : N.windows) == null ? void 0 : a.seven_day, accent: w.codex.accent }),
    /* @__PURE__ */ n("div", { className: "aiu-deck-foot", children: [
      /* @__PURE__ */ n("div", { children: [
        /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Chats" }),
        /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: (i == null ? void 0 : i.sessions) ?? 0 })
      ] }),
      /* @__PURE__ */ n("div", { children: [
        /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Activity" }),
        /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 13, fontWeight: 600, marginTop: 2 }, children: R((h = i == null ? void 0 : i.pace) == null ? void 0 : h.last_active) })
      ] })
    ] }),
    /* @__PURE__ */ e(G, { tel: l, tab: "codex" })
  ] });
}
function lt({
  usage: i,
  selected: t,
  inUse: d,
  onSelect: l,
  tel: p
}) {
  var _, x, y, z;
  const s = w.strands, r = (_ = i == null ? void 0 : i.rolling) == null ? void 0 : _.five_hour, c = (x = i == null ? void 0 : i.rolling) == null ? void 0 : x.seven_day, u = i == null ? void 0 : i.pace;
  i == null || i.est_cost;
  const o = i == null ? void 0 : i.experiential, m = c != null && c.output ? Math.min(100, Math.round(((r == null ? void 0 : r.output) || 0) / c.output * 100)) : 0, v = Object.keys((i == null ? void 0 : i.models) ?? {}).filter((j) => j !== "(default)"), N = o && o.remaining_usd != null && o.total_usd != null, a = (o == null ? void 0 : o.percent_used) ?? (o && o.total_usd ? 100 * (o.used_usd || 0) / o.total_usd : 0), h = N && (a >= 90 || ((o == null ? void 0 : o.remaining_usd) ?? 0) < 1);
  return /* @__PURE__ */ n(
    "button",
    {
      type: "button",
      className: "aiu-account",
      "data-selected": t,
      style: { "--acc": s.accent },
      onClick: l,
      children: [
        /* @__PURE__ */ e("div", { className: "aiu-account-topstrip" }),
        /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ e("span", { style: { fontSize: 16, fontWeight: 700 }, children: s.label }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: v.length ? v.map(E).join(" · ") : s.sub })
          ] }),
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
            d && /* @__PURE__ */ n("span", { className: "aiu-badge", style: { background: s.softBg, color: s.accent }, children: [
              /* @__PURE__ */ e("span", { className: "aiu-dot" }),
              " IN USE"
            ] }),
            t && /* @__PURE__ */ e("span", { className: "aiu-badge", style: { border: "1px solid var(--border)", color: "var(--text)" }, children: "VIEWING" })
          ] })
        ] }),
        /* @__PURE__ */ e("div", { style: { marginTop: 14 }, children: N ? /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
            /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
              /* @__PURE__ */ e(
                "span",
                {
                  className: "aiu-mono",
                  style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: h ? "var(--danger, #e5484d)" : "var(--text)" },
                  children: C(o.remaining_usd || 0)
                }
              ),
              /* @__PURE__ */ n("span", { style: { fontSize: 12, color: "var(--muted)" }, children: [
                "left of ",
                C(o.total_usd || 0)
              ] })
            ] }),
            /* @__PURE__ */ e("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: o.tier ? `${o.tier.charAt(0).toUpperCase()}${o.tier.slice(1)} plan` : "Credits" })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e(
            "div",
            {
              className: "aiu-fill",
              style: { width: `${Math.min(100, Math.max(1, a))}%`, background: h ? "var(--danger, #e5484d)" : s.accent }
            }
          ) }),
          /* @__PURE__ */ n("div", { style: { marginTop: 6, fontSize: 12, color: h ? "var(--danger, #e5484d)" : "var(--muted)", fontWeight: h ? 600 : 400 }, children: [
            "Spent ",
            C(o.used_usd || 0),
            " (",
            Math.round(a),
            "%)",
            o.today_usd != null ? ` · today ${C(o.today_usd)}` : ""
          ] })
        ] }) : /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05 }, children: f((r == null ? void 0 : r.output) || 0) }),
            /* @__PURE__ */ n("span", { style: { fontSize: 12, color: "var(--muted)" }, children: [
              "5h output · ",
              (r == null ? void 0 : r.messages) || 0,
              " turns"
            ] })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${m}%`, background: s.accent } }) }),
          /* @__PURE__ */ e("div", { style: { marginTop: 6, fontSize: 12, color: "var(--muted)" }, children: ((y = o == null ? void 0 : o.error) == null ? void 0 : y.message) || (i == null ? void 0 : i.note) || "Credits waiting for first Experiential Labs reading." })
        ] }) }),
        /* @__PURE__ */ e("div", { style: { marginTop: 12 }, children: /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 20, fontWeight: 700, lineHeight: 1.1 }, children: f((c == null ? void 0 : c.output) || 0) }),
            /* @__PURE__ */ n("span", { style: { fontSize: 12, color: "var(--muted)" }, children: [
              "7-day output · ",
              (c == null ? void 0 : c.messages) || 0,
              " turns"
            ] })
          ] }),
          /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
            f((c == null ? void 0 : c.input) || 0),
            " in"
          ] })
        ] }) }),
        /* @__PURE__ */ n("div", { className: "aiu-deck-foot", children: [
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Free allowance today" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: (z = o == null ? void 0 : o.allowance) != null && z.today ? `${C(o.allowance.today.remaining_usd)} / ${C(o.allowance.today.limit_usd)}` : "--" })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "5h output" }),
            /* @__PURE__ */ n("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: [
              f((r == null ? void 0 : r.output) || 0),
              /* @__PURE__ */ n("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)", marginLeft: 4 }, children: [
                "(",
                (r == null ? void 0 : r.messages) || 0,
                ")"
              ] })
            ] })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Activity" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 13, fontWeight: 600, marginTop: 2 }, children: (u == null ? void 0 : u.status) === "active" ? `${u.messages_per_hour}/hr` : R(u == null ? void 0 : u.last_active) })
          ] })
        ] }),
        /* @__PURE__ */ e(G, { tel: p, tab: "strands" })
      ]
    }
  );
}
function rt({
  usage: i,
  plan: t,
  selected: d,
  inUse: l,
  onSelect: p,
  tel: s
}) {
  var N, a, h, _, x;
  const r = w.kiro, c = (t == null ? void 0 : t.percent) ?? null, u = ((N = t == null ? void 0 : t.projection) == null ? void 0 : N.status) === "will_run_out" || c != null && c >= 90, o = (a = i == null ? void 0 : i.rolling) == null ? void 0 : a.today, m = (h = i == null ? void 0 : i.rolling) == null ? void 0 : h.seven_day, v = i == null ? void 0 : i.pace;
  return /* @__PURE__ */ n(
    "button",
    {
      type: "button",
      className: "aiu-account",
      "data-selected": d,
      style: { "--acc": r.accent },
      onClick: p,
      children: [
        /* @__PURE__ */ e("div", { className: "aiu-account-topstrip" }),
        /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }, children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ e("span", { style: { fontSize: 16, fontWeight: 700 }, children: r.label }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: t != null && t.plan ? `Credits · ${t.plan}` : r.sub })
          ] }),
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 6 }, children: [
            l && /* @__PURE__ */ n("span", { className: "aiu-badge", style: { background: r.softBg, color: r.accent }, children: [
              /* @__PURE__ */ e("span", { className: "aiu-dot" }),
              " IN USE"
            ] }),
            d && /* @__PURE__ */ e("span", { className: "aiu-badge", style: { border: "1px solid var(--border)", color: "var(--text)" }, children: "VIEWING" })
          ] })
        ] }),
        /* @__PURE__ */ e("div", { style: { marginTop: 14 }, children: (t == null ? void 0 : t.used) != null && t.included ? /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }, children: [
            /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
              /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: u ? "var(--danger, #e5484d)" : "var(--text)" }, children: W(t.used) }),
              /* @__PURE__ */ n("span", { style: { fontSize: 12, color: "var(--muted)" }, children: [
                "of ",
                f(t.included),
                " credits"
              ] })
            ] }),
            /* @__PURE__ */ n("span", { style: { fontSize: 11.5, color: "var(--muted)" }, children: [
              "Resets ",
              $(t.resets_at ?? t.resets_on)
            ] })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: `${Math.min(100, Math.max(1, c ?? 0))}%`, background: u ? "var(--danger, #e5484d)" : r.accent } }) }),
          /* @__PURE__ */ e("div", { style: { marginTop: 6, fontSize: 12, color: u ? "var(--danger, #e5484d)" : "var(--muted)", fontWeight: u ? 600 : 400 }, children: B(t.projection, c != null ? 100 - c : null) || "Plan credits" })
        ] }) : /* @__PURE__ */ n(T, { children: [
          /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "baseline", gap: 8 }, children: [
            /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05 }, children: W((o == null ? void 0 : o.credits) || 0) }),
            /* @__PURE__ */ e("span", { style: { fontSize: 12, color: "var(--muted)" }, children: "credits today" })
          ] }),
          /* @__PURE__ */ e("div", { className: "aiu-track", style: { marginTop: 8 }, children: /* @__PURE__ */ e("div", { className: "aiu-fill", style: { width: "0%", background: r.accent } }) }),
          /* @__PURE__ */ e("div", { style: { marginTop: 6, fontSize: 12, color: "var(--muted)" }, children: ((_ = t == null ? void 0 : t.error) == null ? void 0 : _.message) || "Waiting for first Kiro plan reading" })
        ] }) }),
        /* @__PURE__ */ e(P, { w: (x = t == null ? void 0 : t.windows) == null ? void 0 : x.seven_day, accent: w.kiro.accent }),
        /* @__PURE__ */ n("div", { className: "aiu-deck-foot", children: [
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Remaining" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: (t == null ? void 0 : t.remaining) != null ? f(Math.round(t.remaining)) : "--" })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Today / 7d" }),
            /* @__PURE__ */ n("div", { className: "aiu-mono", style: { fontSize: 14, fontWeight: 650, marginTop: 2 }, children: [
              W((o == null ? void 0 : o.credits) || 0),
              /* @__PURE__ */ n("span", { style: { fontSize: 11, fontWeight: 400, color: "var(--muted)", marginLeft: 4 }, children: [
                "/ ",
                W((m == null ? void 0 : m.credits) || 0)
              ] })
            ] })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e("div", { style: { fontSize: 11, color: "var(--muted)" }, children: "Activity" }),
            /* @__PURE__ */ e("div", { className: "aiu-mono", style: { fontSize: 13, fontWeight: 600, marginTop: 2 }, children: (v == null ? void 0 : v.status) === "active" ? `${v.credits_per_hour ?? 0}/hr` : R(v == null ? void 0 : v.last_active) })
          ] })
        ] }),
        /* @__PURE__ */ e(G, { tel: s, tab: "kiro" })
      ]
    }
  );
}
function st({ rolling: i }) {
  if (!i) return null;
  const t = [
    { label: "Last 5 hours", data: i.five_hour },
    { label: "Today", data: i.today },
    { label: "Last 7 days", data: i.seven_day }
  ];
  return /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
    /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
      /* @__PURE__ */ e("th", { align: "left", children: "Window" }),
      /* @__PURE__ */ e("th", { align: "right", children: "Turns" }),
      /* @__PURE__ */ e("th", { align: "right", children: "Credits" })
    ] }) }),
    /* @__PURE__ */ e("tbody", { children: t.map(({ label: d, data: l }) => /* @__PURE__ */ n("tr", { children: [
      /* @__PURE__ */ e("td", { style: { fontFamily: "inherit", fontWeight: 550 }, children: d }),
      /* @__PURE__ */ e("td", { align: "right", children: l.messages || 0 }),
      /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: W(l.credits || 0) })
    ] }, `kr-${d}`)) })
  ] });
}
function ot({ t: i }) {
  const [t, d] = M("accounts"), [l, p] = M("seven_day");
  if (!i) return null;
  const s = [
    { id: "accounts", label: "By tool" },
    { id: "models", label: "Models" },
    { id: "surfaces", label: "Surfaces" },
    { id: "agents", label: "Agents & apps" },
    { id: "days", label: "Days" },
    { id: "recent", label: "Recent turns" }
  ], r = (a) => {
    var h;
    return ((h = w[a]) == null ? void 0 : h.accent) ?? "#94a3b8";
  }, c = (a) => {
    var h;
    return ((h = w[a]) == null ? void 0 : h.label) ?? a;
  }, u = /* @__PURE__ */ n("tr", { children: [
    /* @__PURE__ */ e("th", { align: "left", children: "Tool" }),
    /* @__PURE__ */ e("th", { align: "left", children: t === "models" ? "Model" : t === "surfaces" ? "Surface" : t === "days" ? "Day" : "Name" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Turns" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Credits" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Cost" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Input" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Output" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Cache read" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Time" }),
    /* @__PURE__ */ e("th", { align: "right", children: "Max ctx" })
  ] }), o = (a) => /* @__PURE__ */ n(T, { children: [
    /* @__PURE__ */ e("td", { align: "right", children: a.turns }),
    /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: a.credits ? W(a.credits) : "--" }),
    /* @__PURE__ */ e("td", { align: "right", children: a.cost_usd ? C(a.cost_usd) : "--" }),
    /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: a.input ? f(a.input) : "--" }),
    /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: a.output ? f(a.output) : "--" }),
    /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: a.cache_read ? f(a.cache_read) : "--" }),
    /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: ze(a.duration_s) }),
    /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: a.max_context_pct ? `${Math.round(a.max_context_pct)}%` : "--" })
  ] }), m = (a) => /* @__PURE__ */ n("td", { style: { fontFamily: "inherit" }, children: [
    /* @__PURE__ */ e("span", { style: { display: "inline-block", width: 8, height: 8, borderRadius: 2, background: r(a), marginRight: 6 } }),
    c(a)
  ] }), v = t === "models" ? i.by_model : t === "surfaces" ? i.by_surface : t === "agents" ? i.by_agent : t === "days" ? [...i.by_day].sort((a, h) => h.key.localeCompare(a.key)) : void 0, N = (a) => a ? { borderColor: "var(--text)", fontWeight: 650 } : void 0;
  return /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
    /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
      /* @__PURE__ */ e("span", { className: "aiu-panel-title", children: "Telemetry · every tool, every value" }),
      /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: [
        i.rows,
        " turns recorded by Kiro Crew"
      ] })
    ] }),
    /* @__PURE__ */ n("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }, children: [
      s.map((a) => /* @__PURE__ */ e("button", { type: "button", className: "aiu-btn", onClick: () => d(a.id), style: N(t === a.id), children: a.label }, `tv-${a.id}`)),
      t === "accounts" && /* @__PURE__ */ e("span", { style: { marginLeft: "auto", display: "flex", gap: 6 }, children: ["five_hour", "today", "seven_day", "all"].map((a) => /* @__PURE__ */ e("button", { type: "button", className: "aiu-btn", onClick: () => p(a), style: N(l === a), children: a === "five_hour" ? "5h" : a === "today" ? "Today" : a === "seven_day" ? "7d" : "All" }, `tw-${a}`)) })
    ] }),
    /* @__PURE__ */ e("div", { style: { overflowX: "auto" }, children: t === "recent" ? /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
      /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
        /* @__PURE__ */ e("th", { align: "left", children: "When" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Tool" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Model" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Surface" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Agent" }),
        /* @__PURE__ */ e("th", { align: "right", children: "In" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Out" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Credits" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Cost" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Time" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Ctx" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Stop" })
      ] }) }),
      /* @__PURE__ */ e("tbody", { children: i.recent.map((a, h) => /* @__PURE__ */ n("tr", { children: [
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit" }, children: $(a.ts) }),
        m(a.tab),
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit" }, children: a.model ? E(a.model) : "--" }),
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit" }, children: a.surface }),
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit" }, children: a.agent || "--" }),
        /* @__PURE__ */ e("td", { align: "right", children: a.input ? f(a.input) : "--" }),
        /* @__PURE__ */ e("td", { align: "right", children: a.output ? f(a.output) : "--" }),
        /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: a.credits ? W(a.credits) : "--" }),
        /* @__PURE__ */ e("td", { align: "right", children: a.cost_usd ? C(a.cost_usd) : "--" }),
        /* @__PURE__ */ e("td", { align: "right", children: ze(a.duration_s) }),
        /* @__PURE__ */ e("td", { align: "right", children: a.context_pct != null ? `${Math.round(a.context_pct)}%` : "--" }),
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit", color: "var(--muted)" }, children: a.stop_reason || "--" })
      ] }, `rc-${a.ts}-${h}`)) })
    ] }) : t === "accounts" ? /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
      /* @__PURE__ */ e("thead", { children: u }),
      /* @__PURE__ */ e("tbody", { children: Object.entries(i.tabs).map(([a, h]) => /* @__PURE__ */ n("tr", { children: [
        m(a),
        /* @__PURE__ */ n("td", { style: { fontFamily: "inherit", color: "var(--muted)" }, children: [
          "last ",
          R(h.last_ts)
        ] }),
        o(h.windows[l])
      ] }, `ta-${a}`)) })
    ] }) : /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
      /* @__PURE__ */ e("thead", { children: u }),
      /* @__PURE__ */ e("tbody", { children: (v ?? []).map((a) => /* @__PURE__ */ n("tr", { children: [
        m(a.tab),
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit", fontWeight: 550 }, children: t === "models" ? E(a.key) : a.key }),
        o(a)
      ] }, `tr-${t}-${a.tab}-${a.key}`)) })
    ] }) }),
    /* @__PURE__ */ n("div", { style: { fontSize: 11.5, color: "var(--muted)", marginTop: 10 }, children: [
      "Claude and Gemini show USD cost and tokens. Kiro shows credits. Source: Kiro Crew per-turn telemetry. Stop reasons:",
      " ",
      Object.entries(i.stop_reasons).map(([a, h]) => `${a} ${h}`).join(" · ")
    ] })
  ] });
}
function dt({ chats: i }) {
  const [t, d] = M(!1), l = i.filter((s) => s.running).length, p = t ? i.filter((s) => s.running) : i;
  return /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
    /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
      /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
        /* @__PURE__ */ e(Pe, { size: 14 }),
        "Open & Running Chats"
      ] }),
      /* @__PURE__ */ n("div", { className: "aiu-cluster", children: [
        /* @__PURE__ */ n(
          "button",
          {
            type: "button",
            className: "aiu-chip",
            "data-active": !t,
            onClick: () => d(!1),
            children: [
              "All open (",
              i.length,
              ")"
            ]
          }
        ),
        /* @__PURE__ */ n(
          "button",
          {
            type: "button",
            className: "aiu-chip",
            "data-active": t,
            onClick: () => d(!0),
            children: [
              "Running now (",
              l,
              ")"
            ]
          }
        )
      ] })
    ] }),
    p.length === 0 ? /* @__PURE__ */ e("p", { style: { fontSize: 13, color: "var(--muted)", margin: 0 }, children: t ? "No live chat processes running right now." : "No open Kiro Crew chats found." }) : /* @__PURE__ */ e("div", { className: "aiu-table-wrap", children: /* @__PURE__ */ n("table", { className: "aiu-table", children: [
      /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
        /* @__PURE__ */ e("th", { align: "left", children: "Chat" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Account" }),
        /* @__PURE__ */ e("th", { align: "left", children: "Model" }),
        /* @__PURE__ */ e("th", { align: "right", children: "5h Replies" }),
        /* @__PURE__ */ e("th", { align: "right", children: "5h Output" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Total Output" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Active" })
      ] }) }),
      /* @__PURE__ */ e("tbody", { children: p.slice(0, 12).map((s) => {
        var u;
        const r = Xe(s.provider), c = (u = s.models) != null && u[0] ? E(s.models[0]) : "--";
        return /* @__PURE__ */ n("tr", { children: [
          /* @__PURE__ */ e("td", { style: { maxWidth: 320 }, children: /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 7, minWidth: 0 }, children: [
            /* @__PURE__ */ n(
              "span",
              {
                className: "aiu-tag",
                style: s.running ? { background: "rgba(16, 185, 129, 0.14)", color: "#10b981" } : { border: "1px solid var(--border)", color: "var(--muted)" },
                children: [
                  s.running && /* @__PURE__ */ e("span", { className: "aiu-dot" }),
                  s.running ? "RUN" : "OPEN"
                ]
              }
            ),
            s.chat_id ? /* @__PURE__ */ n(
              "a",
              {
                href: `/chat?sid=${encodeURIComponent(s.chat_id)}`,
                className: "aiu-chat-link",
                title: s.title,
                children: [
                  /* @__PURE__ */ e("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: s.title }),
                  /* @__PURE__ */ e($e, { size: 11, style: { flexShrink: 0, opacity: 0.6 } })
                ]
              }
            ) : /* @__PURE__ */ e("span", { style: { fontWeight: 550, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: s.title })
          ] }) }),
          /* @__PURE__ */ e("td", { children: /* @__PURE__ */ e(
            "span",
            {
              className: "aiu-tag",
              style: {
                background: `color-mix(in srgb, ${r} 14%, transparent)`,
                color: r
              },
              children: Ye(s.provider)
            }
          ) }),
          /* @__PURE__ */ e("td", { className: "aiu-mono", style: { fontSize: 12, color: "var(--muted)", whiteSpace: "nowrap" }, children: c }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", children: s.five_hour.messages || 0 }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { fontWeight: 650 }, children: f(s.five_hour.output || 0) }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { color: "var(--muted)" }, children: f(s.total.output || 0) }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)", whiteSpace: "nowrap" }, children: R(s.last_active) })
        ] }, `open-${s.session_key || s.id}`);
      }) })
    ] }) })
  ] });
}
function ct({
  usage: i,
  accountLabel: t,
  countLabel: d,
  showThinking: l
}) {
  var N;
  const [p, s] = M("five_hour"), [r, c] = M("all"), u = ((N = i.sources) == null ? void 0 : N[p]) ?? [], m = (i.chats ?? []).filter((a) => {
    const h = K(a, p);
    return (h.messages || 0) === 0 && (h.output || 0) === 0 ? !1 : r === "open" ? a.open || a.running : r !== "all" ? a.source === r : !0;
  }).sort((a, h) => {
    const _ = K(a, p), x = K(h, p);
    return (x.output || 0) - (_.output || 0) || (x.messages || 0) - (_.messages || 0);
  });
  return /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
    /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
      /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
        /* @__PURE__ */ e(We, { size: 14 }),
        t,
        " · Usage by Source & Chat"
      ] }),
      /* @__PURE__ */ e("div", { className: "aiu-cluster", children: [
        { key: "five_hour", label: "5h" },
        { key: "today", label: "Today" },
        { key: "seven_day", label: "7d" },
        { key: "all", label: "All" }
      ].map(({ key: a, label: h }) => /* @__PURE__ */ e(
        "button",
        {
          type: "button",
          className: "aiu-chip",
          "data-active": p === a,
          onClick: () => s(a),
          children: h
        },
        `win-${a}`
      )) })
    ] }),
    u.length > 0 && /* @__PURE__ */ n("div", { style: { marginBottom: 16 }, children: [
      /* @__PURE__ */ e("div", { style: { display: "flex", height: 10, borderRadius: 999, overflow: "hidden", gap: 2, marginBottom: 10 }, children: u.map((a) => /* @__PURE__ */ e(
        "div",
        {
          title: `${a.label}: ${a.share_pct}% (${f(a.output || 0)} out)`,
          style: {
            width: `${Math.max(a.share_pct, 1.5)}%`,
            background: X[a.source] || "#94a3b8"
          }
        },
        `bar-${a.source}`
      )) }),
      /* @__PURE__ */ n("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }, children: [
        /* @__PURE__ */ e(
          "button",
          {
            type: "button",
            className: "aiu-chip",
            "data-active": r === "all",
            onClick: () => c("all"),
            children: "All sources"
          }
        ),
        /* @__PURE__ */ e(
          "button",
          {
            type: "button",
            className: "aiu-chip",
            "data-active": r === "open",
            onClick: () => c("open"),
            children: "Open only"
          }
        ),
        u.map((a) => /* @__PURE__ */ n(
          "button",
          {
            type: "button",
            className: "aiu-chip",
            "data-active": r === a.source,
            onClick: () => c(r === a.source ? "all" : a.source),
            children: [
              /* @__PURE__ */ e(
                "span",
                {
                  style: {
                    width: 7,
                    height: 7,
                    borderRadius: 2,
                    background: X[a.source] || "#94a3b8"
                  }
                }
              ),
              a.label,
              " · ",
              Math.round(a.share_pct),
              "%",
              /* @__PURE__ */ n("span", { className: "aiu-mono", style: { opacity: 0.75 }, children: [
                "(",
                f(a.output || 0),
                ")"
              ] })
            ]
          },
          `src-${a.source}`
        ))
      ] })
    ] }),
    m.length === 0 ? /* @__PURE__ */ n("p", { style: { fontSize: 13, color: "var(--muted)", margin: 0 }, children: [
      "No ",
      t,
      " activity in this window",
      r !== "all" ? " for the selected filter" : "",
      "."
    ] }) : /* @__PURE__ */ e("div", { className: "aiu-table-wrap", children: /* @__PURE__ */ n("table", { className: "aiu-table", children: [
      /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
        /* @__PURE__ */ e("th", { align: "left", children: "Chat / Source" }),
        /* @__PURE__ */ e("th", { align: "left", children: "From" }),
        /* @__PURE__ */ e("th", { align: "right", children: d }),
        /* @__PURE__ */ e("th", { align: "right", children: "Output" }),
        l && /* @__PURE__ */ e("th", { align: "right", children: "Think" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Cache" }),
        /* @__PURE__ */ e("th", { align: "right", children: "Active" })
      ] }) }),
      /* @__PURE__ */ e("tbody", { children: m.slice(0, 20).map((a) => {
        const h = K(a, p), _ = X[a.source] || "#94a3b8";
        return /* @__PURE__ */ n("tr", { children: [
          /* @__PURE__ */ e("td", { style: { maxWidth: 280 }, children: /* @__PURE__ */ n("div", { style: { display: "flex", alignItems: "center", gap: 6, minWidth: 0 }, children: [
            a.running && /* @__PURE__ */ n(
              "span",
              {
                className: "aiu-tag",
                style: { background: "rgba(16, 185, 129, 0.14)", color: "#10b981" },
                children: [
                  /* @__PURE__ */ e("span", { className: "aiu-dot" }),
                  " RUN"
                ]
              }
            ),
            !a.running && a.open && /* @__PURE__ */ e("span", { className: "aiu-tag", style: { border: "1px solid var(--border)", color: "var(--muted)" }, children: "OPEN" }),
            a.chat_id ? /* @__PURE__ */ n(
              "a",
              {
                href: `/chat?sid=${encodeURIComponent(a.chat_id)}`,
                className: "aiu-chat-link",
                title: a.title,
                children: [
                  /* @__PURE__ */ e("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: a.title }),
                  /* @__PURE__ */ e($e, { size: 11, style: { flexShrink: 0, opacity: 0.6 } })
                ]
              }
            ) : /* @__PURE__ */ e(
              "span",
              {
                title: a.title,
                style: { fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
                children: a.title
              }
            )
          ] }) }),
          /* @__PURE__ */ e("td", { children: /* @__PURE__ */ e(
            "span",
            {
              className: "aiu-tag",
              style: {
                background: `color-mix(in srgb, ${_} 14%, transparent)`,
                color: _
              },
              children: a.source_label
            }
          ) }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", children: h.messages || 0 }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { fontWeight: 650 }, children: f(h.output || 0) }),
          l && /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { color: "var(--muted)" }, children: f(h.thinking || 0) }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { color: "var(--muted)" }, children: f(h.cache_read || 0) }),
          /* @__PURE__ */ e("td", { align: "right", className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)", whiteSpace: "nowrap" }, children: R(a.last_active) })
        ] }, `chat-${a.session_key || a.id}`);
      }) })
    ] }) })
  ] });
}
function ut({ est: i }) {
  if (!i) return null;
  const t = Object.entries(i.by_model).sort((d, l) => l[1] - d[1]);
  return /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
    /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
      /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
        /* @__PURE__ */ e(We, { size: 14 }),
        "Strands · Estimated Cost at Direct API Rates"
      ] }),
      /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 12, color: "var(--muted)" }, children: [
        "would have spent ",
        L(i.usd)
      ] })
    ] }),
    /* @__PURE__ */ n("div", { className: "aiu-mono", style: { fontSize: 30, fontWeight: 750, lineHeight: 1.05 }, children: [
      "≈",
      L(i.usd)
    ] }),
    /* @__PURE__ */ e("div", { style: { fontSize: 12, color: "var(--muted)", marginTop: 4 }, children: "DeepSeek direct list price, for comparison. Not a bill. Experiential Labs credits are shown above." }),
    /* @__PURE__ */ n("div", { style: { marginTop: 14 }, children: [
      /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Peak hours" }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: L(i.peak_usd) })
      ] }),
      /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Off-peak" }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: L(i.off_peak_usd) })
      ] }),
      /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Cache-miss input tokens" }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(i.tokens.cache_miss) })
      ] }),
      /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Cache-hit input tokens" }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(i.tokens.cache_hit) })
      ] }),
      /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Output tokens" }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(i.tokens.output) })
      ] }),
      t.map(([d, l]) => /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
        /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: E(d) }),
        /* @__PURE__ */ e("span", { className: "aiu-mono", children: L(l) })
      ] }, `est-${d}`))
    ] }),
    /* @__PURE__ */ e("div", { style: { fontSize: 11.5, color: "var(--muted)", marginTop: 10, lineHeight: 1.5 }, children: i.basis })
  ] });
}
function ht({
  rolling: i,
  countLabel: t,
  showThinking: d,
  showCost: l
}) {
  if (!i) return null;
  const p = [
    { label: "Last 5 hours", data: i.five_hour },
    { label: "Today", data: i.today },
    { label: "Last 7 days", data: i.seven_day }
  ];
  return /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
    /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
      /* @__PURE__ */ e("th", { align: "left", children: "Window" }),
      /* @__PURE__ */ e("th", { align: "right", children: t }),
      /* @__PURE__ */ e("th", { align: "right", children: "Output" }),
      d && /* @__PURE__ */ e("th", { align: "right", children: "Thinking" }),
      /* @__PURE__ */ e("th", { align: "right", children: "Cache read" }),
      /* @__PURE__ */ e("th", { align: "right", children: "Hit %" }),
      l && /* @__PURE__ */ e("th", { align: "right", children: "Est. cost" })
    ] }) }),
    /* @__PURE__ */ e("tbody", { children: p.map(({ label: s, data: r }) => {
      const c = Te(r);
      return /* @__PURE__ */ n("tr", { children: [
        /* @__PURE__ */ e("td", { style: { fontFamily: "inherit", fontWeight: 550 }, children: s }),
        /* @__PURE__ */ e("td", { align: "right", children: r.messages || 0 }),
        /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: f(r.output || 0) }),
        d && /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: f(r.thinking || 0) }),
        /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: f(r.cache_read || 0) }),
        /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: c != null ? `${c}%` : "--" }),
        l && /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: r.est_usd ? `≈${L(r.est_usd)}` : "$0.00" })
      ] }, s);
    }) })
  ] });
}
function pt({ claude: i, gemini: t }) {
  var o, m, v, N, a, h, _, x;
  const d = ((m = (o = i == null ? void 0 : i.rolling) == null ? void 0 : o.seven_day) == null ? void 0 : m.output) || 0, l = ((N = (v = t == null ? void 0 : t.rolling) == null ? void 0 : v.seven_day) == null ? void 0 : N.output) || 0, p = ((h = (a = i == null ? void 0 : i.rolling) == null ? void 0 : a.seven_day) == null ? void 0 : h.messages) || 0, s = ((x = (_ = t == null ? void 0 : t.rolling) == null ? void 0 : _.seven_day) == null ? void 0 : x.messages) || 0, r = d + l, c = r > 0 ? Math.round(d / r * 100) : 50, u = r > 0 ? 100 - c : 50;
  return /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
    /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
      /* @__PURE__ */ e("span", { className: "aiu-panel-title", children: "7-Day Account Split" }),
      /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 12, color: "var(--muted)" }, children: [
        f(r),
        " total output"
      ] })
    ] }),
    r === 0 ? /* @__PURE__ */ e("p", { style: { fontSize: 13, color: "var(--muted)", margin: 0 }, children: "No Claude or Gemini replies in the last 7 days." }) : /* @__PURE__ */ n(T, { children: [
      /* @__PURE__ */ n("div", { style: { display: "flex", height: 10, borderRadius: 999, overflow: "hidden", gap: 2 }, children: [
        d > 0 && /* @__PURE__ */ e("div", { style: { width: `${c}%`, background: w.claude.accent } }),
        l > 0 && /* @__PURE__ */ e("div", { style: { width: `${u}%`, background: w.gemini.accent } })
      ] }),
      /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 12.5 }, children: [
        /* @__PURE__ */ n("div", { children: [
          /* @__PURE__ */ e("span", { style: { display: "inline-block", width: 8, height: 8, borderRadius: 2, background: w.claude.accent, marginRight: 6 } }),
          /* @__PURE__ */ e("strong", { children: "Claude" }),
          " ",
          /* @__PURE__ */ n("span", { className: "aiu-mono", style: { color: "var(--muted)" }, children: [
            c,
            "% · ",
            f(d),
            " (",
            p,
            ")"
          ] })
        ] }),
        /* @__PURE__ */ n("div", { style: { textAlign: "right" }, children: [
          /* @__PURE__ */ e("span", { style: { display: "inline-block", width: 8, height: 8, borderRadius: 2, background: w.gemini.accent, marginRight: 6 } }),
          /* @__PURE__ */ e("strong", { children: "Gemini" }),
          " ",
          /* @__PURE__ */ n("span", { className: "aiu-mono", style: { color: "var(--muted)" }, children: [
            u,
            "% · ",
            f(l),
            " (",
            s,
            ")"
          ] })
        ] })
      ] })
    ] })
  ] });
}
function mt() {
  return /* @__PURE__ */ n("div", { children: [
    /* @__PURE__ */ n("div", { className: "aiu-deck", children: [
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 186 } }),
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 186 } }),
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 186 } }),
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 186 } })
    ] }),
    /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 140, marginBottom: 16 } }),
    /* @__PURE__ */ n("div", { className: "aiu-workspace", children: [
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 240 } }),
      /* @__PURE__ */ e("div", { className: "aiu-skel", style: { height: 240 } })
    ] })
  ] });
}
function xt() {
  var ie, ne, ae, le, re, se, oe, de, ce, ue, he, pe, me, ge, fe, ye, be, ve, xe, Ne, _e;
  const i = Fe(), [t, d] = M(null), [l, p] = M("claude"), s = Se(!1), r = Se(null), [c, u] = M(null), [o, m] = M(!0), [v, N] = M(!1), a = J(
    async (g = !1) => {
      var b, I, F;
      g && N(!0), u(null);
      try {
        const A = await i.get(`${Ve}/overview${g ? "?refresh=1" : ""}`);
        d(A);
        const ke = (b = A.harness) == null ? void 0 : b.tab, Le = r.current !== null && r.current !== ((I = A.harness) == null ? void 0 : I.backend);
        r.current = ((F = A.harness) == null ? void 0 : F.backend) ?? null, ke && (!s.current || Le) && (s.current = !1, p(ke));
      } catch (A) {
        u(A instanceof Error ? A.message : String(A));
      } finally {
        m(!1), N(!1);
      }
    },
    [i]
  );
  Y(() => {
    a(!1);
    const g = setInterval(() => void a(!1), 6e4);
    return () => clearInterval(g);
  }, [a]);
  const h = J((g) => {
    s.current = !0, p(g);
  }, []), _ = J(() => {
    h(we[l]);
  }, [h, l]);
  Y(() => {
    const g = (b) => {
      var F;
      if (b.metaKey || b.ctrlKey || b.altKey) return;
      const I = (F = b.target) == null ? void 0 : F.tagName;
      I === "INPUT" || I === "TEXTAREA" || I === "SELECT" || (b.key === "f" || b.key === "F") && (b.preventDefault(), _());
    };
    return window.addEventListener("keydown", g), () => window.removeEventListener("keydown", g);
  }, [_]);
  const x = t == null ? void 0 : t.harness, y = t ? t[l] : void 0, z = w[l], j = (y == null ? void 0 : y.messages_label) || "Replies", O = Je(y == null ? void 0 : y.days), D = (O.thinking || 0) > 0, U = y ? Object.entries(y.days).slice(-14) : [], Q = (g) => l === "kiro" ? g.credits || 0 : g.output || 0, Ie = Math.max(1, ...U.map(([, g]) => Q(g))), Me = (/* @__PURE__ */ new Date()).toLocaleDateString("en-CA"), H = y ? Object.entries(y.models).sort((g, b) => (b[1].credits || 0) - (g[1].credits || 0) || (b[1].output || 0) - (g[1].output || 0)) : [], k = t == null ? void 0 : t.kiro_plan, je = k && k.used != null && k.included ? [
    ...k.windows ? Object.values(k.windows) : [],
    {
      percent: k.percent ?? 100 * k.used / k.included,
      remaining_percent: k.percent != null ? 100 - k.percent : null,
      resets_at: k.resets_at ?? k.resets_on ?? null,
      label: `${k.plan ?? "Kiro"} credits · ${W(k.used)} of ${f(k.included)}`,
      projection: k.projection
    },
    ...k.bonus_total ? [
      {
        percent: 100 * (k.bonus_used ?? 0) / k.bonus_total,
        resets_at: null,
        label: `Bonus credits · ${W(k.bonus_used ?? 0)} of ${f(k.bonus_total)}${k.bonus_expires_days ? ` · expire in ${k.bonus_expires_days} days` : ""}`
      }
    ] : []
  ] : [], S = (t == null ? void 0 : t.experiential) ?? (y == null ? void 0 : y.experiential), Z = (g, b) => b && b.limit_usd ? [
    {
      percent: Math.min(100, Math.max(0, 100 * b.used_usd / b.limit_usd)),
      remaining_percent: 100 - Math.min(100, Math.max(0, 100 * b.used_usd / b.limit_usd)),
      resets_at: b.resets_at,
      label: `${g} · ${C(b.remaining_usd)} left of ${C(b.limit_usd)}`
    }
  ] : [], Oe = S ? [
    ...S.total_usd != null && S.remaining_usd != null ? [
      {
        percent: Math.min(100, Math.max(0, S.percent_used ?? 100 * (S.used_usd || 0) / S.total_usd)),
        remaining_percent: 100 - Math.min(100, Math.max(0, S.percent_used ?? 100 * (S.used_usd || 0) / S.total_usd)),
        resets_at: ((ne = (ie = S.allowance) == null ? void 0 : ie.billing_cycle) == null ? void 0 : ne.resets_at) ?? null,
        label: `Credit balance · ${C(S.remaining_usd)} left of ${C(S.total_usd)}`
      }
    ] : [],
    ...Z("Today’s included allowance", (ae = S.allowance) == null ? void 0 : ae.today),
    ...Z("Billing cycle", (le = S.allowance) == null ? void 0 : le.billing_cycle)
  ] : [], V = l === "claude" ? Object.values(((re = t == null ? void 0 : t.limits) == null ? void 0 : re.windows) ?? {}) : l === "gemini" ? Object.values(((se = t == null ? void 0 : t.gemini_limits) == null ? void 0 : se.windows) ?? {}) : l === "kiro" ? je : l === "strands" ? Oe : Object.values(((oe = y == null ? void 0 : y.limits) == null ? void 0 : oe.windows) ?? {}), ee = l === "gemini" ? (((de = t == null ? void 0 : t.gemini_limits) == null ? void 0 : de.groups) ?? []).filter((g) => !g.primary && g.buckets.length > 0) : [], q = l === "claude" ? (ue = (ce = t == null ? void 0 : t.limits) == null ? void 0 : ce.error) == null ? void 0 : ue.message : l === "gemini" ? (pe = (he = t == null ? void 0 : t.gemini_limits) == null ? void 0 : he.error) == null ? void 0 : pe.message : l === "kiro" ? (me = k == null ? void 0 : k.error) == null ? void 0 : me.message : l === "codex" && y && !V.length ? y.note : l === "strands" ? (ge = S == null ? void 0 : S.error) != null && ge.message ? `Experiential Labs credits could not be read: ${S.error.message}. Showing Kiro Crew telemetry.` : S != null && S.fetched_at ? `Live from Experiential Labs · ${S.tier ? `${S.tier.charAt(0).toUpperCase()}${S.tier.slice(1)} plan` : "credits"} · read ${$(S.fetched_at)}` : (y == null ? void 0 : y.note) ?? "Credits waiting for first Experiential Labs reading." : null;
  (fe = t == null ? void 0 : t.codex) != null && fe.sessions;
  const te = Te(O), Re = (t == null ? void 0 : t.open_chats) ?? [], Ae = it(t);
  return /* @__PURE__ */ n("div", { className: "aiu-root flex flex-col flex-1 min-h-0", children: [
    /* @__PURE__ */ e("style", { children: Qe }),
    /* @__PURE__ */ e(Ee, { title: "AI Usage", subtitle: "One place for plan limits, credits, telemetry and open chats across Claude, Gemini, Kiro, Codex and Strands" }),
    /* @__PURE__ */ n("div", { className: "px-6 pb-8 overflow-y-auto flex-1 min-h-0", children: [
      /* @__PURE__ */ n("div", { className: "aiu-bar", children: [
        /* @__PURE__ */ n("div", { className: "aiu-cluster", children: [
          x && /* @__PURE__ */ n(
            "span",
            {
              style: {
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12.5,
                color: "var(--muted)"
              },
              children: [
                /* @__PURE__ */ e(Be, { size: 13 }),
                "Active harness: ",
                /* @__PURE__ */ e("strong", { style: { color: "var(--text)" }, children: x.name })
              ]
            }
          ),
          /* @__PURE__ */ n("a", { href: "/settings", className: "aiu-pill-link", children: [
            /* @__PURE__ */ e(De, { size: 12 }),
            "Switch in Settings"
          ] }),
          (t == null ? void 0 : t.generated) && /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: [
            "Synced ",
            $(t.generated)
          ] })
        ] }),
        /* @__PURE__ */ n("div", { className: "aiu-cluster", children: [
          /* @__PURE__ */ n(
            "button",
            {
              type: "button",
              className: "aiu-btn aiu-btn-primary",
              onClick: _,
              title: "Press F to flip between Claude, Gemini, Kiro, Codex and Strands",
              children: [
                /* @__PURE__ */ e(Ue, { size: 14 }),
                "Flip to ",
                w[we[l]].label
              ]
            }
          ),
          /* @__PURE__ */ n(
            "button",
            {
              type: "button",
              className: "aiu-btn",
              onClick: () => void a(!0),
              disabled: v,
              children: [
                /* @__PURE__ */ e(Ge, { size: 14, className: v ? "aiu-spin" : void 0 }),
                v ? "Syncing" : "Refresh"
              ]
            }
          )
        ] })
      ] }),
      c && /* @__PURE__ */ n(
        "div",
        {
          className: "aiu-panel",
          style: { borderColor: "var(--danger, #e5484d)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 },
          children: [
            /* @__PURE__ */ n("span", { style: { fontSize: 13 }, children: [
              "Could not load usage data: ",
              c
            ] }),
            /* @__PURE__ */ e("button", { type: "button", className: "aiu-btn", onClick: () => void a(!0), children: "Retry" })
          ]
        }
      ),
      o && !t ? /* @__PURE__ */ e(mt, {}) : /* @__PURE__ */ n(T, { children: [
        /* @__PURE__ */ n("div", { className: "aiu-deck", role: "tablist", "aria-label": "Primary accounts", children: [
          /* @__PURE__ */ e(
            et,
            {
              tel: t == null ? void 0 : t.telemetry,
              usage: t == null ? void 0 : t.claude,
              limits: t == null ? void 0 : t.limits,
              selected: l === "claude",
              inUse: (x == null ? void 0 : x.tab) === "claude",
              onSelect: () => h("claude")
            }
          ),
          /* @__PURE__ */ e(
            tt,
            {
              tel: t == null ? void 0 : t.telemetry,
              usage: t == null ? void 0 : t.gemini,
              limits: t == null ? void 0 : t.gemini_limits,
              selected: l === "gemini",
              inUse: (x == null ? void 0 : x.tab) === "gemini",
              onSelect: () => h("gemini")
            }
          ),
          /* @__PURE__ */ e(
            rt,
            {
              tel: t == null ? void 0 : t.telemetry,
              usage: t == null ? void 0 : t.kiro,
              plan: t == null ? void 0 : t.kiro_plan,
              selected: l === "kiro",
              inUse: (x == null ? void 0 : x.tab) === "kiro",
              onSelect: () => h("kiro")
            }
          ),
          /* @__PURE__ */ e(
            at,
            {
              usage: t == null ? void 0 : t.codex,
              selected: l === "codex",
              onSelect: () => h("codex"),
              tel: t == null ? void 0 : t.telemetry
            }
          ),
          /* @__PURE__ */ e(
            lt,
            {
              usage: t == null ? void 0 : t.strands,
              selected: l === "strands",
              inUse: (x == null ? void 0 : x.tab) === "strands",
              onSelect: () => h("strands"),
              tel: t == null ? void 0 : t.telemetry
            }
          )
        ] }),
        /* @__PURE__ */ e(nt, { alerts: Ae }),
        /* @__PURE__ */ e(dt, { chats: Re }),
        y && /* @__PURE__ */ n("div", { className: "aiu-workspace", children: [
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
              /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
                /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
                  z.label,
                  " · Plan Limits & Rolling Windows",
                  l === "gemini" && ((ye = t == null ? void 0 : t.gemini_limits) == null ? void 0 : ye.tier) && /* @__PURE__ */ e(
                    "span",
                    {
                      className: "aiu-tag",
                      style: { background: z.softBg, color: z.accent, textTransform: "none", letterSpacing: 0 },
                      children: t.gemini_limits.tier
                    }
                  )
                ] }),
                /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: ((be = y.pace) == null ? void 0 : be.status) === "active" ? `${y.pace.messages_per_hour} ${j.toLowerCase()}/hr · ${f(y.pace.output_per_hour)} out/hr` : `Last active ${R((ve = y.pace) == null ? void 0 : ve.last_active)}` })
              ] }),
              /* @__PURE__ */ n("div", { style: { marginBottom: V.length || q || ee.length ? 16 : 0 }, children: [
                q && /* @__PURE__ */ e("div", { style: { fontSize: 12.5, color: "var(--muted)", marginBottom: 10 }, children: q }),
                V.map((g) => /* @__PURE__ */ e(Ze, { w: g, accent: z.accent }, `lim-${l}-${g.label}`)),
                ee.map((g) => /* @__PURE__ */ n("div", { className: "aiu-subbox", children: [
                  /* @__PURE__ */ n("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }, children: [
                    /* @__PURE__ */ e("span", { style: { fontSize: 12.5, fontWeight: 600 }, children: g.display_name }),
                    /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: g.buckets.map(
                      (b) => b.percent != null ? `${b.label}: ${Math.round(b.percent)}% used` : `${b.label}: --`
                    ).join(" · ") })
                  ] }),
                  g.description && /* @__PURE__ */ e("div", { style: { fontSize: 11.5, color: "var(--muted)", marginTop: 3 }, children: g.description })
                ] }, `grp-${g.display_name}`)),
                l === "claude" && ((Ne = (xe = t == null ? void 0 : t.limits) == null ? void 0 : xe.breakdown) == null ? void 0 : Ne.some((g) => g.percent > 0)) && /* @__PURE__ */ n("div", { style: { fontSize: 12, color: "var(--muted)", marginTop: 4 }, children: [
                  "Weekly mix:",
                  " ",
                  t.limits.breakdown.filter((g) => g.percent > 0).map((g) => `${g.display_name} ${g.percent}%`).join(" · ")
                ] }),
                l === "codex" && ((_e = y.limits) == null ? void 0 : _e.fetched_at) && /* @__PURE__ */ n("div", { style: { fontSize: 12, color: "var(--muted)" }, children: [
                  "Reported on last Codex turn · ",
                  $(y.limits.fetched_at)
                ] })
              ] }),
              l === "kiro" ? /* @__PURE__ */ e(st, { rolling: y.rolling }) : /* @__PURE__ */ e(ht, { rolling: y.rolling, countLabel: j, showThinking: D, showCost: l === "strands" })
            ] }),
            l === "strands" && /* @__PURE__ */ e(ut, { est: y.est_cost }),
            l !== "kiro" && /* @__PURE__ */ e(
              ct,
              {
                usage: y,
                accountLabel: z.label,
                countLabel: j,
                showThinking: D
              },
              l
            ),
            /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
              /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
                /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
                  z.label,
                  " · 14-Day ",
                  l === "kiro" ? "Credit" : "Output",
                  " Rhythm"
                ] }),
                /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: [
                  U.length,
                  " active ",
                  U.length === 1 ? "day" : "days"
                ] })
              ] }),
              U.length ? /* @__PURE__ */ e(
                "div",
                {
                  style: {
                    display: "grid",
                    gridTemplateColumns: "92px 1fr 68px 54px",
                    gap: "7px 10px",
                    alignItems: "center"
                  },
                  children: U.map(([g, b]) => {
                    const I = g === Me, F = Math.max(2, Math.round(Q(b) / Ie * 100));
                    return /* @__PURE__ */ n("div", { style: { display: "contents" }, children: [
                      /* @__PURE__ */ e(
                        "span",
                        {
                          className: "aiu-mono",
                          style: {
                            fontSize: 12,
                            fontWeight: I ? 700 : 400,
                            color: I ? "var(--text)" : "var(--muted)"
                          },
                          children: g
                        }
                      ),
                      /* @__PURE__ */ e("div", { className: "aiu-track", style: { height: 10 }, children: /* @__PURE__ */ e(
                        "div",
                        {
                          className: "aiu-fill",
                          style: {
                            width: `${F}%`,
                            background: z.accent,
                            opacity: I ? 1 : 0.65
                          }
                        }
                      ) }),
                      /* @__PURE__ */ e(
                        "span",
                        {
                          className: "aiu-mono",
                          style: {
                            fontSize: 12.5,
                            textAlign: "right",
                            fontWeight: I ? 700 : 500
                          },
                          children: l === "kiro" ? W(b.credits || 0) : f(b.output || 0)
                        }
                      ),
                      /* @__PURE__ */ n(
                        "span",
                        {
                          className: "aiu-mono",
                          style: { fontSize: 11.5, textAlign: "right", color: "var(--muted)" },
                          children: [
                            b.messages || 0,
                            " msg"
                          ]
                        }
                      )
                    ] }, `day-${g}`);
                  })
                }
              ) : /* @__PURE__ */ n("p", { style: { fontSize: 13, color: "var(--muted)", margin: 0 }, children: [
                "No ",
                z.label,
                " usage recorded yet on this computer."
              ] })
            ] })
          ] }),
          /* @__PURE__ */ n("div", { children: [
            /* @__PURE__ */ e(pt, { claude: t == null ? void 0 : t.claude, gemini: t == null ? void 0 : t.gemini }),
            /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
              /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
                /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
                  z.label,
                  " · All-Time Local Totals"
                ] }),
                /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: [
                  y.sessions,
                  " ",
                  y.sessions === 1 ? "chat" : "chats"
                ] })
              ] }),
              /* @__PURE__ */ n("div", { children: [
                l === "kiro" && /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Credits measured" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontWeight: 650 }, children: W(O.credits || 0) })
                ] }),
                l === "strands" && y.est_cost && /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Est. cost at DeepSeek list price" }),
                  /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontWeight: 650 }, children: [
                    "≈",
                    L(y.est_cost.usd)
                  ] })
                ] }),
                /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: j }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontWeight: 650 }, children: O.messages || 0 })
                ] }),
                /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Output tokens" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontWeight: 650 }, children: f(O.output || 0) })
                ] }),
                D && /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Thinking tokens" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(O.thinking || 0) })
                ] }),
                /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Uncached input" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(O.input || 0) })
                ] }),
                (O.cache_write || 0) > 0 && /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Cache write" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(O.cache_write || 0) })
                ] }),
                /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Cache read" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", children: f(O.cache_read || 0) })
                ] }),
                /* @__PURE__ */ n("div", { className: "aiu-kv", children: [
                  /* @__PURE__ */ e("span", { style: { color: "var(--muted)" }, children: "Cache hit rate" }),
                  /* @__PURE__ */ e("span", { className: "aiu-mono", style: { fontWeight: 650, color: z.accent }, children: te != null ? `${te}%` : "--" })
                ] })
              ] })
            ] }),
            /* @__PURE__ */ n("div", { className: "aiu-panel", children: [
              /* @__PURE__ */ n("div", { className: "aiu-panel-head", children: [
                /* @__PURE__ */ n("span", { className: "aiu-panel-title", children: [
                  z.label,
                  " · By Model"
                ] }),
                /* @__PURE__ */ n("span", { className: "aiu-mono", style: { fontSize: 11.5, color: "var(--muted)" }, children: [
                  H.length,
                  " ",
                  H.length === 1 ? "model" : "models"
                ] })
              ] }),
              H.length ? /* @__PURE__ */ n("table", { className: "aiu-table aiu-mono", children: [
                /* @__PURE__ */ e("thead", { children: /* @__PURE__ */ n("tr", { children: [
                  /* @__PURE__ */ e("th", { align: "left", children: "Model" }),
                  /* @__PURE__ */ e("th", { align: "right", children: j }),
                  l === "kiro" && /* @__PURE__ */ e("th", { align: "right", children: "Credits" }),
                  /* @__PURE__ */ e("th", { align: "right", children: "Out" }),
                  D && /* @__PURE__ */ e("th", { align: "right", children: "Think" }),
                  /* @__PURE__ */ e("th", { align: "right", children: "Cache" }),
                  l === "strands" && /* @__PURE__ */ e("th", { align: "right", children: "Est. cost" })
                ] }) }),
                /* @__PURE__ */ e("tbody", { children: H.map(([g, b]) => /* @__PURE__ */ n("tr", { children: [
                  /* @__PURE__ */ e("td", { style: { fontFamily: "inherit", fontWeight: 550 }, children: E(g) }),
                  /* @__PURE__ */ e("td", { align: "right", children: b.messages || 0 }),
                  l === "kiro" && /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: W(b.credits || 0) }),
                  /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: f(b.output || 0) }),
                  D && /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: f(b.thinking || 0) }),
                  /* @__PURE__ */ e("td", { align: "right", style: { color: "var(--muted)" }, children: f(b.cache_read || 0) }),
                  l === "strands" && /* @__PURE__ */ e("td", { align: "right", style: { fontWeight: 600 }, children: b.est_usd ? `≈${L(b.est_usd)}` : "$0.00" })
                ] }, `mod-${g}`)) })
              ] }) : /* @__PURE__ */ e("p", { style: { fontSize: 13, color: "var(--muted)", margin: 0 }, children: "No model entries yet." })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ e(ot, { t: t == null ? void 0 : t.telemetry })
      ] })
    ] })
  ] });
}
export {
  xt as default
};
