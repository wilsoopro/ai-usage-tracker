import { useAppApi } from '@kirocrew/app-sdk'
import { PageHeader } from '@kirocrew/app-sdk/ui'
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Layers,
  MessageSquare,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

type Counts = {
  input?: number
  output?: number
  thinking?: number
  cache_write?: number
  cache_read?: number
  messages?: number
  credits?: number
  est_usd?: number
}

type EstCost = {
  usd: number
  peak_usd: number
  off_peak_usd: number
  by_day: Record<string, number>
  by_model: Record<string, number>
  tokens: { cache_miss: number; cache_hit: number; output: number }
  basis: string
}

type ExperientialWindow = {
  used_usd: number
  limit_usd: number
  remaining_usd: number
  resets_at: string | null
}

type Experiential = {
  error: { code: string; message: string } | null
  fetched_at: string | null
  total_usd: number | null
  used_usd: number | null
  remaining_usd: number | null
  percent_used: number | null
  tier: string | null
  allowance: { today?: ExperientialWindow; billing_cycle?: ExperientialWindow } | null
  today_usd: number | null
  today_requests: number | null
  today_by_model?: { model: string; usd: number; requests: number }[]
  basis?: string
  source?: string
}

type Rolling = {
  today: Counts
  five_hour: Counts
  seven_day: Counts
}

type Pace = {
  status: 'active' | 'idle'
  messages_per_hour: number
  output_per_hour: number
  last_active: string | null
}

type Projection = {
  status: string
  rate_per_hour: number | null
  full_at: string | null
  at_reset: number | null
}

type WindowLimit = {
  percent: number
  remaining_percent?: number | null
  resets_at: string | null
  label: string
  description?: string
  projection?: Projection
}

type QuotaBucket = {
  bucket_id: string
  window: string
  window_key: string | null
  label: string
  display_name: string
  percent: number | null
  remaining_percent: number | null
  resets_at: string | null
  description: string
  disabled: boolean
}

type QuotaGroup = {
  display_name: string
  description: string
  primary: boolean
  buckets: QuotaBucket[]
}

type GeminiLimits = {
  error: { code: string; message: string } | null
  fetched_at: string | null
  tier?: string | null
  windows: Record<string, WindowLimit>
  groups?: QuotaGroup[]
  quota_note?: string | null
}

type SourceRow = Counts & {
  source: string
  label: string
  sessions: number
  share_pct: number
}

type ChatRow = {
  id: string
  session_key: string | null
  chat_id: string | null
  title: string
  source: string
  source_label: string
  open: boolean
  running: boolean
  provider: string
  project?: string
  models: string[]
  five_hour: Counts
  today: Counts
  seven_day: Counts
  total: Counts
  last_active: string | null
}

type WindowKey = 'five_hour' | 'today' | 'seven_day' | 'all'

type Usage = {
  generated: string
  sessions: number
  days: Record<string, Counts>
  models: Record<string, Counts>
  rolling?: Rolling
  pace?: Pace
  sources?: Record<WindowKey, SourceRow[]>
  chats?: ChatRow[]
  settings?: Record<string, unknown>
  note?: string | null
  messages_label?: string
  est_cost?: EstCost
  experiential?: Experiential
  limits?: { fetched_at: string | null; windows: Record<string, WindowLimit> }
}

type Limits = {
  error: { code: string; message: string } | null
  fetched_at: string | null
  windows: Record<string, WindowLimit>
  breakdown: { key: string; display_name: string; percent: number }[]
  extra_usage?: { enabled: boolean } | null
}

type TabId = 'claude' | 'gemini' | 'codex' | 'kiro' | 'strands'
type Harness = { backend: string; name: string; tab: TabId | null }

type Overview = {
  generated: string
  harness: Harness
  claude: Usage
  limits: Limits
  gemini: Usage
  gemini_limits?: GeminiLimits
  codex: Usage
  strands?: Usage
  kiro?: Usage
  kiro_plan?: KiroPlan
  telemetry?: Telemetry
  experiential?: Experiential
  open_chats?: ChatRow[]
}

type KiroPlan = {
  error: { code: string; message: string } | null
  fetched_at: string | null
  plan?: string | null
  resets_on?: string | null
  resets_at?: string | null
  used?: number | null
  included?: number | null
  percent?: number | null
  remaining?: number
  bonus_used?: number | null
  bonus_total?: number | null
  bonus_expires_days?: number | null
  projection?: Projection
  windows?: Record<string, WindowLimit>
}

type TBucket = {
  turns: number
  input: number
  output: number
  cache_read: number
  cache_write: number
  credits: number
  cost_usd: number
  duration_s: number
  max_context_pct: number
}
type TRow = TBucket & { tab: string; key: string }
type TRecent = {
  ts: string
  tab: string
  model: string
  surface: string
  agent: string
  input: number
  output: number
  cache_read: number
  credits: number
  cost_usd: number
  duration_s: number
  context_pct: number | null
  stop_reason: string
}
type Telemetry = {
  rows: number
  tabs: Record<string, { label: string; last_ts: string; windows: Record<'five_hour' | 'today' | 'seven_day' | 'all', TBucket> }>
  by_model: TRow[]
  by_surface: TRow[]
  by_agent: TRow[]
  by_app: TRow[]
  by_day: TRow[]
  stop_reasons: Record<string, number>
  recent: TRecent[]
}


const BASE = '/apps/claude-usage/api'
const FLIP_NEXT: Record<TabId, TabId> = { claude: 'gemini', gemini: 'kiro', kiro: 'codex', codex: 'strands', strands: 'claude' }

const ACCOUNT_META: Record<TabId, { label: string; sub: string; accent: string; softBg: string }> = {
  claude: {
    label: 'Claude',
    sub: 'Claude Code',
    accent: '#d97757',
    softBg: 'rgba(217, 119, 87, 0.12)',
  },
  gemini: {
    label: 'Gemini',
    sub: 'Antigravity',
    accent: '#4f8cff',
    softBg: 'rgba(79, 140, 255, 0.12)',
  },
  kiro: {
    label: 'Kiro',
    sub: 'Credits',
    accent: '#9046ff',
    softBg: 'rgba(144, 70, 255, 0.12)',
  },
  codex: {
    label: 'Codex',
    sub: 'ChatGPT',
    accent: '#10a37f',
    softBg: 'rgba(16, 163, 127, 0.12)',
  },
  strands: {
    label: 'Strands',
    sub: 'Experiential API',
    accent: '#c026d3',
    softBg: 'rgba(192, 38, 211, 0.12)',
  },
}

const SOURCE_COLORS: Record<string, string> = {
  chat: '#4f8cff',
  subagent: '#a855f7',
  memory: '#f59e0b',
  background: '#64748b',
  app: '#10b981',
  other: '#94a3b8',
}

const MODEL_NAMES: Record<string, string> = {
  'claude-opus-4-8': 'Opus 4.8',
  'claude-sonnet-5': 'Sonnet 5',
  'claude-opus-5-5': 'Opus 5.5',
  'claude-sonnet-5-5': 'Sonnet 5.5',
  'claude-haiku-5-5': 'Haiku 5.5',
  'claude-fable-5-2': 'Fable 5.2',
  'gemini-4-neon': 'Gemini 4 Neon',
  'gemini-4-carbon': 'Gemini 4 Carbon',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'litellm/openai/deepseek-v4.1-flash-1214-uncensored:free': 'DeepSeek V4.1 Flash',
  'litellm/openai/deepseek-v4.1-flash-1214-uncensored-fast': 'DeepSeek V4.1 Flash Fast',
  'deepseek-v4.1-flash-1214-uncensored-fast': 'DeepSeek V4.1 Flash Fast',
  '(default)': 'Background helper',
}

const modelName = (m: string) => MODEL_NAMES[m] ?? m

const fmt = (n = 0) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k`
  return String(n)
}

const when = (iso: string | null | undefined) => {
  if (!iso) return '--'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '--'
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

const ago = (iso: string | null | undefined) => {
  if (!iso) return 'No recent runs'
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms) || ms < 0) return 'Just now'
  const mins = Math.floor(ms / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

const cacheHitRate = (c?: Counts) => {
  if (!c) return null
  const read = c.cache_read || 0
  const inp = (c.input || 0) + (c.cache_write || 0) + read
  if (inp <= 0) return null
  return Math.round((read / inp) * 100)
}

const sumDays = (days?: Record<string, Counts>): Counts => {
  const out: Required<Counts> = { input: 0, output: 0, thinking: 0, cache_write: 0, cache_read: 0, messages: 0, credits: 0 }
  if (!days) return out
  for (const v of Object.values(days)) {
    out.input += v.input || 0
    out.output += v.output || 0
    out.thinking += v.thinking || 0
    out.cache_write += v.cache_write || 0
    out.cache_read += v.cache_read || 0
    out.messages += v.messages || 0
    out.credits += v.credits || 0
  }
  return out
}

const projectionText = (p?: Projection, remainingPct?: number | null) => {
  if (!p) return remainingPct != null ? `${Math.round(remainingPct)}% remaining` : ''
  switch (p.status) {
    case 'full':
      return 'Limit reached'
    case 'will_run_out':
      return `Runs out ~${when(p.full_at)}`
    case 'on_track':
      return `On track · ~${p.at_reset ?? '?'}% by reset`
    case 'idle':
      return 'Not rising right now'
    case 'learning':
      return remainingPct != null ? `${Math.round(remainingPct)}% left · measuring pace` : 'Measuring pace...'
    default:
      return remainingPct != null ? `${Math.round(remainingPct)}% remaining` : ''
  }
}

const chatBucket = (c: ChatRow, win: WindowKey): Counts => {
  if (win === 'five_hour') return c.five_hour
  if (win === 'today') return c.today
  if (win === 'seven_day') return c.seven_day
  return c.total
}

const providerAccent = (provider: string) => {
  if (provider.includes('gemini') && provider.includes('claude')) return '#8b7cf6'
  if (provider.includes('gemini')) return ACCOUNT_META.gemini.accent
  if (provider.includes('codex')) return ACCOUNT_META.codex.accent
  if (provider.includes('kiro')) return ACCOUNT_META.kiro.accent
  if (provider.includes('strands')) return ACCOUNT_META.strands.accent
  return ACCOUNT_META.claude.accent
}

const providerLabel = (provider: string) => {
  if (provider.includes('gemini') && provider.includes('claude')) return 'Claude + Gemini'
  if (provider.includes('gemini')) return 'Gemini'
  if (provider.includes('codex')) return 'Codex'
  if (provider.includes('claude')) return 'Claude'
  if (provider.includes('strands')) return 'Strands'
  return provider
}

const STYLES = `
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
`

function LimitRow({ w, accent }: { w: WindowLimit; accent: string }) {
  const pct = Math.min(100, Math.max(0, w.percent))
  const warn = w.projection?.status === 'will_run_out' || w.projection?.status === 'full' || pct >= 90
  const barColor = warn ? 'var(--danger, #e5484d)' : accent
  const proj = projectionText(w.projection, w.remaining_percent)
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{w.label}</span>
        <div className="aiu-mono" style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          {w.projection?.rate_per_hour != null && w.projection.rate_per_hour > 0 && (
            <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{w.projection.rate_per_hour}%/hr</span>
          )}
          <span style={{ fontSize: 15, fontWeight: 700, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}>
            {Math.round(pct)}%
          </span>
        </div>
      </div>
      <div className="aiu-track">
        <div className="aiu-fill" style={{ width: `${pct}%`, background: barColor }} />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 10,
          marginTop: 5,
          fontSize: 12,
          color: 'var(--muted)',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Clock size={12} /> {w.resets_at ? `Resets ${when(w.resets_at)}` : 'No reset'}
        </span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)',
            fontWeight: warn ? 600 : 400,
          }}
        >
          {warn ? <AlertTriangle size={12} /> : w.projection?.status === 'on_track' ? <CheckCircle2 size={12} /> : null}
          {proj}
        </span>
      </div>
    </div>
  )
}

function ClaudeDeckCard({
  usage,
  limits,
  selected,
  inUse,
  onSelect,
  tel,
}: {
  usage?: Usage
  limits?: Limits
  selected: boolean
  inUse: boolean
  onSelect: () => void
  tel?: Telemetry
}) {
  const meta = ACCOUNT_META.claude
  const fiveH = limits?.windows?.five_hour
  const sevenD = limits?.windows?.seven_day
  const r5 = usage?.rolling?.five_hour
  const pace = usage?.pace
  const warn = fiveH ? fiveH.projection?.status === 'will_run_out' || fiveH.percent >= 90 : false

  return (
    <button
      type="button"
      className="aiu-account"
      data-selected={selected}
      style={{ ['--acc' as string]: meta.accent }}
      onClick={onSelect}
    >
      <div className="aiu-account-topstrip" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{meta.label}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{meta.sub}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {inUse && (
            <span className="aiu-badge" style={{ background: meta.softBg, color: meta.accent }}>
              <span className="aiu-dot" /> IN USE
            </span>
          )}
          {selected && (
            <span className="aiu-badge" style={{ border: '1px solid var(--border)', color: 'var(--text)' }}>
              VIEWING
            </span>
          )}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {fiveH ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span
                  className="aiu-mono"
                  style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}
                >
                  {Math.round(fiveH.percent)}%
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>5-hour plan limit</span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Resets {when(fiveH.resets_at)}</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div
                className="aiu-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, fiveH.percent))}%`,
                  background: warn ? 'var(--danger, #e5484d)' : meta.accent,
                }}
              />
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)',
                fontWeight: warn ? 600 : 400,
              }}
            >
              {projectionText(fiveH.projection) || 'Live OAuth reading'}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05 }}>
                {fmt(r5?.output || 0)}
              </span>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>5h output tokens</span>
            </div>
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>
              {limits?.error?.message || 'Plan limits waiting for first reading'}
            </div>
          </>
        )}
      </div>

      <WeeklyBar w={limits?.windows?.seven_day} accent={ACCOUNT_META.claude.accent} />
      <div className="aiu-deck-foot">
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>5h output</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {fmt(r5?.output || 0)}
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)', marginLeft: 4 }}>
              ({r5?.messages || 0})
            </span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Activity</div>
          <div className="aiu-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            {pace?.status === 'active' ? `${pace.messages_per_hour}/hr` : ago(pace?.last_active)}
          </div>
        </div>
      </div>
      <CrewStrip tel={tel} tab="claude" />
    </button>
  )
}

function GeminiDeckCard({
  usage,
  limits,
  selected,
  inUse,
  onSelect,
  tel,
}: {
  usage?: Usage
  limits?: GeminiLimits
  selected: boolean
  inUse: boolean
  onSelect: () => void
  tel?: Telemetry
}) {
  const meta = ACCOUNT_META.gemini
  const fiveH = limits?.windows?.five_hour
  const sevenD = limits?.windows?.seven_day
  const r5 = usage?.rolling?.five_hour
  const r7 = usage?.rolling?.seven_day
  const pace = usage?.pace
  const warn = fiveH ? fiveH.projection?.status === 'will_run_out' || fiveH.percent >= 90 : false
  const share5h = r7?.output ? Math.min(100, Math.round(((r5?.output || 0) / r7.output) * 100)) : 0

  return (
    <button
      type="button"
      className="aiu-account"
      data-selected={selected}
      style={{ ['--acc' as string]: meta.accent }}
      onClick={onSelect}
    >
      <div className="aiu-account-topstrip" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{meta.label}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {limits?.tier ? `${meta.sub} · ${limits.tier}` : meta.sub}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {inUse && (
            <span className="aiu-badge" style={{ background: meta.softBg, color: meta.accent }}>
              <span className="aiu-dot" /> IN USE
            </span>
          )}
          {selected && (
            <span className="aiu-badge" style={{ border: '1px solid var(--border)', color: 'var(--text)' }}>
              VIEWING
            </span>
          )}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {fiveH ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span
                  className="aiu-mono"
                  style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}
                >
                  {Math.round(fiveH.percent)}%
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>5-hour plan limit</span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Resets {when(fiveH.resets_at)}</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div
                className="aiu-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, fiveH.percent))}%`,
                  background: warn ? 'var(--danger, #e5484d)' : meta.accent,
                }}
              />
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)',
                fontWeight: warn ? 600 : 400,
              }}
            >
              {projectionText(fiveH.projection, fiveH.remaining_percent) || 'Live Google quota'}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05 }}>
                  {fmt(r5?.output || 0)}
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  5h output · {r5?.messages || 0} replies
                </span>
              </div>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div className="aiu-fill" style={{ width: `${share5h}%`, background: meta.accent }} />
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>
              {limits?.error?.message || 'Waiting for first Google quota reading'}
            </div>
          </>
        )}
      </div>

      <WeeklyBar w={limits?.windows?.seven_day} accent={ACCOUNT_META.gemini.accent} />
      <div className="aiu-deck-foot">
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>5h output</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {fmt(r5?.output || 0)}
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)', marginLeft: 4 }}>
              ({r5?.messages || 0})
            </span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Activity</div>
          <div className="aiu-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            {pace?.status === 'active' ? `${pace.messages_per_hour}/hr` : ago(pace?.last_active)}
          </div>
        </div>
      </div>
      <CrewStrip tel={tel} tab="gemini" />
    </button>
  )
}

const credits = (n = 0) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2))
const usd = (n = 0) => `$${n >= 100 ? n.toFixed(0) : n.toFixed(2)}`
const estUsd = (n = 0) => `$${n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(2) : n >= 0.01 ? n.toFixed(3) : n > 0 ? n.toFixed(4) : '0.00'}`
const dur = (s = 0) => (s >= 3600 ? `${(s / 3600).toFixed(1)}h` : s >= 60 ? `${Math.round(s / 60)}m` : `${Math.round(s)}s`)

function WeeklyBar({ w, accent }: { w?: WindowLimit; accent: string }) {
  const pct = w ? Math.min(100, Math.max(0, w.percent)) : 0
  const warn = w ? w.projection?.status === 'will_run_out' || w.percent >= 90 : false
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span className="aiu-mono" style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}>
            {w ? `${Math.round(w.percent)}%` : '--'}
          </span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>Weekly limit</span>
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{w?.resets_at ? `Resets ${when(w.resets_at)}` : ''}</span>
      </div>
      <div className="aiu-track" style={{ marginTop: 6 }}>
        <div className="aiu-fill" style={{ width: `${w ? Math.max(1, pct) : 0}%`, background: warn ? 'var(--danger, #e5484d)' : accent }} />
      </div>
      {w && (
        <div style={{ marginTop: 5, fontSize: 12, color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)', fontWeight: warn ? 600 : 400 }}>
          {projectionText(w.projection, w.remaining_percent)}
        </div>
      )}
    </div>
  )
}

function CrewStrip({ tel, tab }: { tel?: Telemetry; tab: string }) {
  const w = tel?.tabs?.[tab]?.windows
  const cell = (b?: TBucket) =>
    !b ? '--' : b.credits ? `${credits(b.credits)} cr` : b.cost_usd ? usd(b.cost_usd) : '0'
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', fontSize: 11.5, color: 'var(--muted)' }}>
      <span>Crew spend</span>
      <span className="aiu-mono">5h {cell(w?.five_hour)} · 7d {cell(w?.seven_day)} · all {cell(w?.all)}</span>
    </div>
  )
}

type AlertItem = { id: string; level: 'warn' | 'crit'; text: string }

function buildAlerts(o?: Overview | null): AlertItem[] {
  if (!o) return []
  const out: AlertItem[] = []
  const check = (tool: string, w: WindowLimit | undefined, key: string) => {
    if (!w) return
    const run = w.projection?.status === 'will_run_out'
    if (w.percent >= 95 || w.projection?.status === 'full')
      out.push({ id: `${tool}-${key}-crit`, level: 'crit', text: `${tool} ${w.label || key} is at ${Math.round(w.percent)}%. Resets ${when(w.resets_at)}.` })
    else if (w.percent >= 80)
      out.push({ id: `${tool}-${key}-warn`, level: 'warn', text: `${tool} ${w.label || key} is at ${Math.round(w.percent)}%. Resets ${when(w.resets_at)}.` })
    else if (run)
      out.push({ id: `${tool}-${key}-run`, level: 'warn', text: `${tool} ${w.label || key} will run out about ${when(w.projection?.full_at)}.` })
  }
  for (const [k, w] of Object.entries(o.limits?.windows ?? {})) check('Claude', w, k)
  for (const [k, w] of Object.entries(o.gemini_limits?.windows ?? {})) check('Gemini', w, k)
  for (const [k, w] of Object.entries(o.codex?.limits?.windows ?? {})) check('Codex', w, k)
  const kp = o.kiro_plan
  if (kp?.used != null && kp.included) {
    check('Kiro', { percent: kp.percent ?? (100 * kp.used) / kp.included, resets_at: kp.resets_at ?? kp.resets_on ?? null, label: 'monthly credits', projection: kp.projection }, 'plan')
  }
  const ex = o.experiential
  if (ex && ex.remaining_usd != null && ex.total_usd) {
    const pct = ex.percent_used ?? (100 * (ex.used_usd || 0)) / ex.total_usd
    if (pct >= 90 || ex.remaining_usd < 1)
      out.push({ id: 'strands-balance-crit', level: 'crit', text: `Strands credits low: ${usd(ex.remaining_usd)} left of ${usd(ex.total_usd)}.` })
    else if (pct >= 75)
      out.push({ id: 'strands-balance-warn', level: 'warn', text: `Strands credits at ${Math.round(pct)}% used. ${usd(ex.remaining_usd)} left.` })
  }
  return out
}

function AlertsBar({ alerts }: { alerts: AlertItem[] }) {
  const [hidden, setHidden] = useState<string[]>([])
  useEffect(() => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    let seen: string[] = []
    try {
      seen = JSON.parse(localStorage.getItem('aiu-alerts-seen') || '[]')
    } catch {
      seen = []
    }
    const fresh = alerts.filter((a) => !seen.includes(a.id))
    fresh.forEach((a) => new Notification('AI Usage', { body: a.text }))
    if (fresh.length) localStorage.setItem('aiu-alerts-seen', JSON.stringify([...seen, ...fresh.map((a) => a.id)].slice(-60)))
  }, [alerts])
  const shown = alerts.filter((a) => !hidden.includes(a.id))
  const canAsk = typeof Notification !== 'undefined' && Notification.permission === 'default'
  if (!shown.length && !canAsk) return null
  return (
    <div style={{ marginBottom: 14, display: 'grid', gap: 8 }}>
      {shown.map((a) => (
        <div
          key={`al-${a.id}`}
          className="aiu-panel"
          style={{
            margin: 0,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            borderColor: a.level === 'crit' ? 'var(--danger, #e5484d)' : '#f59e0b',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            <AlertTriangle size={14} color={a.level === 'crit' ? '#e5484d' : '#f59e0b'} />
            {a.text}
          </span>
          <button type="button" className="aiu-btn" onClick={() => setHidden((h) => [...h, a.id])}>
            Dismiss
          </button>
        </div>
      ))}
      {canAsk && (
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
          Want a pop-up when a limit gets close?{' '}
          <button type="button" className="aiu-btn" onClick={() => void Notification.requestPermission().then(() => setHidden((h) => [...h]))}>
            Turn on alerts
          </button>
        </div>
      )}
    </div>
  )
}

function CodexDeckCard({
  usage,
  selected,
  onSelect,
  tel,
}: {
  usage?: Usage
  selected: boolean
  onSelect: () => void
  tel?: Telemetry
}) {
  const meta = ACCOUNT_META.codex
  const fiveH = usage?.limits?.windows?.five_hour
  const sevenD = usage?.limits?.windows?.seven_day
  const warn = fiveH ? fiveH.percent >= 90 || fiveH.projection?.status === 'will_run_out' : false
  return (
    <button type="button" className="aiu-account" data-selected={selected} style={{ ['--acc' as string]: meta.accent }} onClick={onSelect}>
      <div className="aiu-account-topstrip" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{meta.label}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{meta.sub}</span>
        </div>
        {selected && (
          <span className="aiu-badge" style={{ border: '1px solid var(--border)', color: 'var(--text)' }}>VIEWING</span>
        )}
      </div>
      <div style={{ marginTop: 14 }}>
        {fiveH ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}>
                  {Math.round(fiveH.percent)}%
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>5-hour limit</span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Resets {when(fiveH.resets_at)}</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div className="aiu-fill" style={{ width: `${Math.min(100, Math.max(1, fiveH.percent))}%`, background: warn ? 'var(--danger, #e5484d)' : meta.accent }} />
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>{projectionText(fiveH.projection, fiveH.remaining_percent)}</div>
          </>
        ) : (
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{usage?.note || 'No Codex limits read yet. Run a Codex chat to fill this in.'}</div>
        )}
      </div>
      <WeeklyBar w={usage?.limits?.windows?.seven_day} accent={ACCOUNT_META.codex.accent} />
      <div className="aiu-deck-foot">
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Chats</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>{usage?.sessions ?? 0}</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Activity</div>
          <div className="aiu-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{ago(usage?.pace?.last_active)}</div>
        </div>
      </div>
      <CrewStrip tel={tel} tab="codex" />
    </button>
  )
}

function StrandsDeckCard({
  usage,
  selected,
  inUse,
  onSelect,
  tel,
}: {
  usage?: Usage
  selected: boolean
  inUse: boolean
  onSelect: () => void
  tel?: Telemetry
}) {
  const meta = ACCOUNT_META.strands
  const r5 = usage?.rolling?.five_hour
  const r7 = usage?.rolling?.seven_day
  const pace = usage?.pace
  const est = usage?.est_cost
  const ex = usage?.experiential
  const share5h = r7?.output ? Math.min(100, Math.round(((r5?.output || 0) / r7.output) * 100)) : 0
  const modelKeys = Object.keys(usage?.models ?? {}).filter((m) => m !== '(default)')
  const hasBalance = ex && ex.remaining_usd != null && ex.total_usd != null
  const pct = ex?.percent_used ?? (ex && ex.total_usd ? (100 * (ex.used_usd || 0)) / ex.total_usd : 0)
  const warn = hasBalance && (pct >= 90 || (ex?.remaining_usd ?? 0) < 1)
  return (
    <button
      type="button"
      className="aiu-account"
      data-selected={selected}
      style={{ ['--acc' as string]: meta.accent }}
      onClick={onSelect}
    >
      <div className="aiu-account-topstrip" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{meta.label}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
            {modelKeys.length ? modelKeys.map(modelName).join(' · ') : meta.sub}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {inUse && (
            <span className="aiu-badge" style={{ background: meta.softBg, color: meta.accent }}>
              <span className="aiu-dot" /> IN USE
            </span>
          )}
          {selected && (
            <span className="aiu-badge" style={{ border: '1px solid var(--border)', color: 'var(--text)' }}>
              VIEWING
            </span>
          )}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {hasBalance ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span
                  className="aiu-mono"
                  style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}
                >
                  {usd(ex!.remaining_usd || 0)}
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>left of {usd(ex!.total_usd || 0)}</span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                {ex!.tier ? `${ex!.tier.charAt(0).toUpperCase()}${ex!.tier.slice(1)} plan` : 'Credits'}
              </span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div
                className="aiu-fill"
                style={{ width: `${Math.min(100, Math.max(1, pct))}%`, background: warn ? 'var(--danger, #e5484d)' : meta.accent }}
              />
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)', fontWeight: warn ? 600 : 400 }}>
              Spent {usd(ex!.used_usd || 0)} ({Math.round(pct)}%){ex!.today_usd != null ? ` · today ${usd(ex!.today_usd)}` : ''}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05 }}>
                {fmt(r5?.output || 0)}
              </span>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>5h output · {r5?.messages || 0} turns</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div className="aiu-fill" style={{ width: `${share5h}%`, background: meta.accent }} />
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>
              {ex?.error?.message || usage?.note || 'Credits waiting for first Experiential Labs reading.'}
            </div>
          </>
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span className="aiu-mono" style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1 }}>
              {fmt(r7?.output || 0)}
            </span>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>7-day output · {r7?.messages || 0} turns</span>
          </div>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{fmt(r7?.input || 0)} in</span>
        </div>
      </div>
      <div className="aiu-deck-foot">
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Free allowance today</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {ex?.allowance?.today ? `${usd(ex.allowance.today.remaining_usd)} / ${usd(ex.allowance.today.limit_usd)}` : '--'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>5h output</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {fmt(r5?.output || 0)}
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)', marginLeft: 4 }}>
              ({r5?.messages || 0})
            </span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Activity</div>
          <div className="aiu-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            {pace?.status === 'active' ? `${pace.messages_per_hour}/hr` : ago(pace?.last_active)}
          </div>
        </div>
      </div>
      <CrewStrip tel={tel} tab="strands" />
    </button>
  )
}

function KiroDeckCard({
  usage,
  plan,
  selected,
  inUse,
  onSelect,
  tel,
}: {
  usage?: Usage
  plan?: KiroPlan
  selected: boolean
  inUse: boolean
  onSelect: () => void
  tel?: Telemetry
}) {
  const meta = ACCOUNT_META.kiro
  const pct = plan?.percent ?? null
  const warn = plan?.projection?.status === 'will_run_out' || (pct != null && pct >= 90)
  const t = usage?.rolling?.today
  const w = usage?.rolling?.seven_day
  const pace = usage?.pace as (Pace & { credits_per_hour?: number }) | undefined
  return (
    <button
      type="button"
      className="aiu-account"
      data-selected={selected}
      style={{ ['--acc' as string]: meta.accent }}
      onClick={onSelect}
    >
      <div className="aiu-account-topstrip" />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{meta.label}</span>
          <span style={{ fontSize: 12, color: 'var(--muted)' }}>{plan?.plan ? `Credits · ${plan.plan}` : meta.sub}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {inUse && (
            <span className="aiu-badge" style={{ background: meta.softBg, color: meta.accent }}>
              <span className="aiu-dot" /> IN USE
            </span>
          )}
          {selected && (
            <span className="aiu-badge" style={{ border: '1px solid var(--border)', color: 'var(--text)' }}>
              VIEWING
            </span>
          )}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        {plan?.used != null && plan.included ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05, color: warn ? 'var(--danger, #e5484d)' : 'var(--text)' }}>
                  {credits(plan.used)}
                </span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>of {fmt(plan.included)} credits</span>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Resets {when(plan.resets_at ?? plan.resets_on)}</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}>
              <div className="aiu-fill" style={{ width: `${Math.min(100, Math.max(1, pct ?? 0))}%`, background: warn ? 'var(--danger, #e5484d)' : meta.accent }} />
            </div>
            <div style={{ marginTop: 6, fontSize: 12, color: warn ? 'var(--danger, #e5484d)' : 'var(--muted)', fontWeight: warn ? 600 : 400 }}>
              {projectionText(plan.projection, pct != null ? 100 - pct : null) || 'Plan credits'}
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05 }}>{credits(t?.credits || 0)}</span>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>credits today</span>
            </div>
            <div className="aiu-track" style={{ marginTop: 8 }}><div className="aiu-fill" style={{ width: '0%', background: meta.accent }} /></div>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>{plan?.error?.message || 'Waiting for first Kiro plan reading'}</div>
          </>
        )}
      </div>

      <WeeklyBar w={plan?.windows?.seven_day} accent={ACCOUNT_META.kiro.accent} />
      <div className="aiu-deck-foot">
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Remaining</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {plan?.remaining != null ? fmt(Math.round(plan.remaining)) : '--'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Today / 7d</div>
          <div className="aiu-mono" style={{ fontSize: 14, fontWeight: 650, marginTop: 2 }}>
            {credits(t?.credits || 0)}
            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--muted)', marginLeft: 4 }}>/ {credits(w?.credits || 0)}</span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>Activity</div>
          <div className="aiu-mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            {pace?.status === 'active' ? `${pace.credits_per_hour ?? 0}/hr` : ago(pace?.last_active)}
          </div>
        </div>
      </div>
      <CrewStrip tel={tel} tab="kiro" />
    </button>
  )
}

function KiroRollingTable({ rolling }: { rolling?: Rolling }) {
  if (!rolling) return null
  const rows: { label: string; data: Counts }[] = [
    { label: 'Last 5 hours', data: rolling.five_hour },
    { label: 'Today', data: rolling.today },
    { label: 'Last 7 days', data: rolling.seven_day },
  ]
  return (
    <table className="aiu-table aiu-mono">
      <thead>
        <tr>
          <th align="left">Window</th>
          <th align="right">Turns</th>
          <th align="right">Credits</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, data }) => (
          <tr key={`kr-${label}`}>
            <td style={{ fontFamily: 'inherit', fontWeight: 550 }}>{label}</td>
            <td align="right">{data.messages || 0}</td>
            <td align="right" style={{ fontWeight: 600 }}>{credits(data.credits || 0)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type TView = 'accounts' | 'models' | 'surfaces' | 'agents' | 'days' | 'recent'

function TelemetryPanel({ t }: { t?: Telemetry }) {
  const [view, setView] = useState<TView>('accounts')
  const [win, setWin] = useState<'five_hour' | 'today' | 'seven_day' | 'all'>('seven_day')
  if (!t) return null
  const views: { id: TView; label: string }[] = [
    { id: 'accounts', label: 'By tool' },
    { id: 'models', label: 'Models' },
    { id: 'surfaces', label: 'Surfaces' },
    { id: 'agents', label: 'Agents & apps' },
    { id: 'days', label: 'Days' },
    { id: 'recent', label: 'Recent turns' },
  ]
  const accent = (tab: string) => (ACCOUNT_META as Record<string, { accent: string }>)[tab]?.accent ?? '#94a3b8'
  const label = (tab: string) => (ACCOUNT_META as Record<string, { label: string }>)[tab]?.label ?? tab
  const head = (
    <tr>
      <th align="left">Tool</th>
      <th align="left">{view === 'models' ? 'Model' : view === 'surfaces' ? 'Surface' : view === 'days' ? 'Day' : 'Name'}</th>
      <th align="right">Turns</th>
      <th align="right">Credits</th>
      <th align="right">Cost</th>
      <th align="right">Input</th>
      <th align="right">Output</th>
      <th align="right">Cache read</th>
      <th align="right">Time</th>
      <th align="right">Max ctx</th>
    </tr>
  )
  const cells = (b: TBucket) => (
    <>
      <td align="right">{b.turns}</td>
      <td align="right" style={{ fontWeight: 600 }}>{b.credits ? credits(b.credits) : '--'}</td>
      <td align="right">{b.cost_usd ? usd(b.cost_usd) : '--'}</td>
      <td align="right" style={{ color: 'var(--muted)' }}>{b.input ? fmt(b.input) : '--'}</td>
      <td align="right" style={{ color: 'var(--muted)' }}>{b.output ? fmt(b.output) : '--'}</td>
      <td align="right" style={{ color: 'var(--muted)' }}>{b.cache_read ? fmt(b.cache_read) : '--'}</td>
      <td align="right" style={{ color: 'var(--muted)' }}>{dur(b.duration_s)}</td>
      <td align="right" style={{ color: 'var(--muted)' }}>{b.max_context_pct ? `${Math.round(b.max_context_pct)}%` : '--'}</td>
    </>
  )
  const tool = (tab: string) => (
    <td style={{ fontFamily: 'inherit' }}>
      <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: accent(tab), marginRight: 6 }} />
      {label(tab)}
    </td>
  )
  const list: TRow[] | undefined =
    view === 'models'
      ? t.by_model
      : view === 'surfaces'
        ? t.by_surface
        : view === 'agents'
          ? t.by_agent
          : view === 'days'
            ? [...t.by_day].sort((a, b) => b.key.localeCompare(a.key))
            : undefined
  const pill = (on: boolean) => (on ? { borderColor: 'var(--text)', fontWeight: 650 } : undefined)
  return (
    <div className="aiu-panel">
      <div className="aiu-panel-head">
        <span className="aiu-panel-title">Telemetry · every tool, every value</span>
        <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.rows} turns recorded by Kiro Crew</span>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {views.map((v) => (
          <button key={`tv-${v.id}`} type="button" className="aiu-btn" onClick={() => setView(v.id)} style={pill(view === v.id)}>
            {v.label}
          </button>
        ))}
        {view === 'accounts' && (
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
            {(['five_hour', 'today', 'seven_day', 'all'] as const).map((k) => (
              <button key={`tw-${k}`} type="button" className="aiu-btn" onClick={() => setWin(k)} style={pill(win === k)}>
                {k === 'five_hour' ? '5h' : k === 'today' ? 'Today' : k === 'seven_day' ? '7d' : 'All'}
              </button>
            ))}
          </span>
        )}
      </div>
      <div style={{ overflowX: 'auto' }}>
        {view === 'recent' ? (
          <table className="aiu-table aiu-mono">
            <thead>
              <tr>
                <th align="left">When</th>
                <th align="left">Tool</th>
                <th align="left">Model</th>
                <th align="left">Surface</th>
                <th align="left">Agent</th>
                <th align="right">In</th>
                <th align="right">Out</th>
                <th align="right">Credits</th>
                <th align="right">Cost</th>
                <th align="right">Time</th>
                <th align="right">Ctx</th>
                <th align="left">Stop</th>
              </tr>
            </thead>
            <tbody>
              {t.recent.map((r, i) => (
                <tr key={`rc-${r.ts}-${i}`}>
                  <td style={{ fontFamily: 'inherit' }}>{when(r.ts)}</td>
                  {tool(r.tab)}
                  <td style={{ fontFamily: 'inherit' }}>{r.model ? modelName(r.model) : '--'}</td>
                  <td style={{ fontFamily: 'inherit' }}>{r.surface}</td>
                  <td style={{ fontFamily: 'inherit' }}>{r.agent || '--'}</td>
                  <td align="right">{r.input ? fmt(r.input) : '--'}</td>
                  <td align="right">{r.output ? fmt(r.output) : '--'}</td>
                  <td align="right" style={{ fontWeight: 600 }}>{r.credits ? credits(r.credits) : '--'}</td>
                  <td align="right">{r.cost_usd ? usd(r.cost_usd) : '--'}</td>
                  <td align="right">{dur(r.duration_s)}</td>
                  <td align="right">{r.context_pct != null ? `${Math.round(r.context_pct)}%` : '--'}</td>
                  <td style={{ fontFamily: 'inherit', color: 'var(--muted)' }}>{r.stop_reason || '--'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : view === 'accounts' ? (
          <table className="aiu-table aiu-mono">
            <thead>{head}</thead>
            <tbody>
              {Object.entries(t.tabs).map(([tab, v]) => (
                <tr key={`ta-${tab}`}>
                  {tool(tab)}
                  <td style={{ fontFamily: 'inherit', color: 'var(--muted)' }}>last {ago(v.last_ts)}</td>
                  {cells(v.windows[win])}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="aiu-table aiu-mono">
            <thead>{head}</thead>
            <tbody>
              {(list ?? []).map((r) => (
                <tr key={`tr-${view}-${r.tab}-${r.key}`}>
                  {tool(r.tab)}
                  <td style={{ fontFamily: 'inherit', fontWeight: 550 }}>{view === 'models' ? modelName(r.key) : r.key}</td>
                  {cells(r)}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 10 }}>
        Claude and Gemini show USD cost and tokens. Kiro shows credits. Source: Kiro Crew per-turn telemetry. Stop reasons:{' '}
        {Object.entries(t.stop_reasons).map(([k, n]) => `${k} ${n}`).join(' · ')}
      </div>
    </div>
  )
}

function OpenChatsPanel({ chats }: { chats: ChatRow[] }) {
  const [onlyRunning, setOnlyRunning] = useState(false)
  const runningCount = chats.filter((c) => c.running).length
  const visible = onlyRunning ? chats.filter((c) => c.running) : chats

  return (
    <div className="aiu-panel">
      <div className="aiu-panel-head">
        <span className="aiu-panel-title">
          <MessageSquare size={14} />
          Open & Running Chats
        </span>
        <div className="aiu-cluster">
          <button
            type="button"
            className="aiu-chip"
            data-active={!onlyRunning}
            onClick={() => setOnlyRunning(false)}
          >
            All open ({chats.length})
          </button>
          <button
            type="button"
            className="aiu-chip"
            data-active={onlyRunning}
            onClick={() => setOnlyRunning(true)}
          >
            Running now ({runningCount})
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
          {onlyRunning ? 'No live chat processes running right now.' : 'No open Kiro Crew chats found.'}
        </p>
      ) : (
        <div className="aiu-table-wrap">
          <table className="aiu-table">
            <thead>
              <tr>
                <th align="left">Chat</th>
                <th align="left">Account</th>
                <th align="left">Model</th>
                <th align="right">5h Replies</th>
                <th align="right">5h Output</th>
                <th align="right">Total Output</th>
                <th align="right">Active</th>
              </tr>
            </thead>
            <tbody>
              {visible.slice(0, 12).map((c) => {
                const pColor = providerAccent(c.provider)
                const m = c.models?.[0] ? modelName(c.models[0]) : '--'
                return (
                  <tr key={`open-${c.session_key || c.id}`}>
                    <td style={{ maxWidth: 320 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <span
                          className="aiu-tag"
                          style={
                            c.running
                              ? { background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }
                              : { border: '1px solid var(--border)', color: 'var(--muted)' }
                          }
                        >
                          {c.running && <span className="aiu-dot" />}
                          {c.running ? 'RUN' : 'OPEN'}
                        </span>
                        {c.chat_id ? (
                          <a
                            href={`/chat?sid=${encodeURIComponent(c.chat_id)}`}
                            className="aiu-chat-link"
                            title={c.title}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.title}
                            </span>
                            <ExternalLink size={11} style={{ flexShrink: 0, opacity: 0.6 }} />
                          </a>
                        ) : (
                          <span style={{ fontWeight: 550, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.title}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className="aiu-tag"
                        style={{
                          background: `color-mix(in srgb, ${pColor} 14%, transparent)`,
                          color: pColor,
                        }}
                      >
                        {providerLabel(c.provider)}
                      </span>
                    </td>
                    <td className="aiu-mono" style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {m}
                    </td>
                    <td align="right" className="aiu-mono">
                      {c.five_hour.messages || 0}
                    </td>
                    <td align="right" className="aiu-mono" style={{ fontWeight: 650 }}>
                      {fmt(c.five_hour.output || 0)}
                    </td>
                    <td align="right" className="aiu-mono" style={{ color: 'var(--muted)' }}>
                      {fmt(c.total.output || 0)}
                    </td>
                    <td align="right" className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {ago(c.last_active)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function UsageBreakdownPanel({
  usage,
  accountLabel,
  countLabel,
  showThinking,
}: {
  usage: Usage
  accountLabel: string
  countLabel: string
  showThinking: boolean
}) {
  const [win, setWin] = useState<WindowKey>('five_hour')
  const [srcFilter, setSrcFilter] = useState<string>('all')

  const sources = usage.sources?.[win] ?? []
  const allChats = usage.chats ?? []
  const filteredChats = allChats
    .filter((c) => {
      const b = chatBucket(c, win)
      if ((b.messages || 0) === 0 && (b.output || 0) === 0) return false
      if (srcFilter === 'open') return c.open || c.running
      if (srcFilter !== 'all') return c.source === srcFilter
      return true
    })
    .sort((a, b) => {
      const ba = chatBucket(a, win)
      const bb = chatBucket(b, win)
      return (bb.output || 0) - (ba.output || 0) || (bb.messages || 0) - (ba.messages || 0)
    })

  const winLabels: { key: WindowKey; label: string }[] = [
    { key: 'five_hour', label: '5h' },
    { key: 'today', label: 'Today' },
    { key: 'seven_day', label: '7d' },
    { key: 'all', label: 'All' },
  ]

  return (
    <div className="aiu-panel">
      <div className="aiu-panel-head">
        <span className="aiu-panel-title">
          <Layers size={14} />
          {accountLabel} · Usage by Source & Chat
        </span>
        <div className="aiu-cluster">
          {winLabels.map(({ key, label }) => (
            <button
              key={`win-${key}`}
              type="button"
              className="aiu-chip"
              data-active={win === key}
              onClick={() => setWin(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sources.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', gap: 2, marginBottom: 10 }}>
            {sources.map((s) => (
              <div
                key={`bar-${s.source}`}
                title={`${s.label}: ${s.share_pct}% (${fmt(s.output || 0)} out)`}
                style={{
                  width: `${Math.max(s.share_pct, 1.5)}%`,
                  background: SOURCE_COLORS[s.source] || '#94a3b8',
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            <button
              type="button"
              className="aiu-chip"
              data-active={srcFilter === 'all'}
              onClick={() => setSrcFilter('all')}
            >
              All sources
            </button>
            <button
              type="button"
              className="aiu-chip"
              data-active={srcFilter === 'open'}
              onClick={() => setSrcFilter('open')}
            >
              Open only
            </button>
            {sources.map((s) => (
              <button
                key={`src-${s.source}`}
                type="button"
                className="aiu-chip"
                data-active={srcFilter === s.source}
                onClick={() => setSrcFilter(srcFilter === s.source ? 'all' : s.source)}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 2,
                    background: SOURCE_COLORS[s.source] || '#94a3b8',
                  }}
                />
                {s.label} · {Math.round(s.share_pct)}%
                <span className="aiu-mono" style={{ opacity: 0.75 }}>
                  ({fmt(s.output || 0)})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filteredChats.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
          No {accountLabel} activity in this window{srcFilter !== 'all' ? ' for the selected filter' : ''}.
        </p>
      ) : (
        <div className="aiu-table-wrap">
          <table className="aiu-table">
            <thead>
              <tr>
                <th align="left">Chat / Source</th>
                <th align="left">From</th>
                <th align="right">{countLabel}</th>
                <th align="right">Output</th>
                {showThinking && <th align="right">Think</th>}
                <th align="right">Cache</th>
                <th align="right">Active</th>
              </tr>
            </thead>
            <tbody>
              {filteredChats.slice(0, 20).map((c) => {
                const b = chatBucket(c, win)
                const sColor = SOURCE_COLORS[c.source] || '#94a3b8'
                return (
                  <tr key={`chat-${c.session_key || c.id}`}>
                    <td style={{ maxWidth: 280 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        {c.running && (
                          <span
                            className="aiu-tag"
                            style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10b981' }}
                          >
                            <span className="aiu-dot" /> RUN
                          </span>
                        )}
                        {!c.running && c.open && (
                          <span className="aiu-tag" style={{ border: '1px solid var(--border)', color: 'var(--muted)' }}>
                            OPEN
                          </span>
                        )}
                        {c.chat_id ? (
                          <a
                            href={`/chat?sid=${encodeURIComponent(c.chat_id)}`}
                            className="aiu-chat-link"
                            title={c.title}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.title}
                            </span>
                            <ExternalLink size={11} style={{ flexShrink: 0, opacity: 0.6 }} />
                          </a>
                        ) : (
                          <span
                            title={c.title}
                            style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          >
                            {c.title}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className="aiu-tag"
                        style={{
                          background: `color-mix(in srgb, ${sColor} 14%, transparent)`,
                          color: sColor,
                        }}
                      >
                        {c.source_label}
                      </span>
                    </td>
                    <td align="right" className="aiu-mono">
                      {b.messages || 0}
                    </td>
                    <td align="right" className="aiu-mono" style={{ fontWeight: 650 }}>
                      {fmt(b.output || 0)}
                    </td>
                    {showThinking && (
                      <td align="right" className="aiu-mono" style={{ color: 'var(--muted)' }}>
                        {fmt(b.thinking || 0)}
                      </td>
                    )}
                    <td align="right" className="aiu-mono" style={{ color: 'var(--muted)' }}>
                      {fmt(b.cache_read || 0)}
                    </td>
                    <td align="right" className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {ago(c.last_active)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function StrandsCostPanel({ est }: { est?: EstCost }) {
  if (!est) return null
  const models = Object.entries(est.by_model).sort((a, b) => b[1] - a[1])
  return (
    <div className="aiu-panel">
      <div className="aiu-panel-head">
        <span className="aiu-panel-title">
          <Layers size={14} />
          Strands · Estimated Cost at Direct API Rates
        </span>
        <span className="aiu-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
          would have spent {estUsd(est.usd)}
        </span>
      </div>
      <div className="aiu-mono" style={{ fontSize: 30, fontWeight: 750, lineHeight: 1.05 }}>
        ≈{estUsd(est.usd)}
      </div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
        DeepSeek direct list price, for comparison. Not a bill. Experiential Labs credits are shown above.
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="aiu-kv">
          <span style={{ color: 'var(--muted)' }}>Peak hours</span>
          <span className="aiu-mono">{estUsd(est.peak_usd)}</span>
        </div>
        <div className="aiu-kv">
          <span style={{ color: 'var(--muted)' }}>Off-peak</span>
          <span className="aiu-mono">{estUsd(est.off_peak_usd)}</span>
        </div>
        <div className="aiu-kv">
          <span style={{ color: 'var(--muted)' }}>Cache-miss input tokens</span>
          <span className="aiu-mono">{fmt(est.tokens.cache_miss)}</span>
        </div>
        <div className="aiu-kv">
          <span style={{ color: 'var(--muted)' }}>Cache-hit input tokens</span>
          <span className="aiu-mono">{fmt(est.tokens.cache_hit)}</span>
        </div>
        <div className="aiu-kv">
          <span style={{ color: 'var(--muted)' }}>Output tokens</span>
          <span className="aiu-mono">{fmt(est.tokens.output)}</span>
        </div>
        {models.map(([m, v]) => (
          <div className="aiu-kv" key={`est-${m}`}>
            <span style={{ color: 'var(--muted)' }}>{modelName(m)}</span>
            <span className="aiu-mono">{estUsd(v)}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 10, lineHeight: 1.5 }}>{est.basis}</div>
    </div>
  )
}

function RollingTable({
  rolling,
  countLabel,
  showThinking,
  showCost,
}: {
  rolling?: Rolling
  countLabel: string
  showThinking: boolean
  showCost?: boolean
}) {
  if (!rolling) return null
  const rows: { label: string; data: Counts }[] = [
    { label: 'Last 5 hours', data: rolling.five_hour },
    { label: 'Today', data: rolling.today },
    { label: 'Last 7 days', data: rolling.seven_day },
  ]
  return (
    <table className="aiu-table aiu-mono">
      <thead>
        <tr>
          <th align="left">Window</th>
          <th align="right">{countLabel}</th>
          <th align="right">Output</th>
          {showThinking && <th align="right">Thinking</th>}
          <th align="right">Cache read</th>
          <th align="right">Hit %</th>
          {showCost && <th align="right">Est. cost</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, data }) => {
          const hit = cacheHitRate(data)
          return (
            <tr key={label}>
              <td style={{ fontFamily: 'inherit', fontWeight: 550 }}>{label}</td>
              <td align="right">{data.messages || 0}</td>
              <td align="right" style={{ fontWeight: 600 }}>{fmt(data.output || 0)}</td>
              {showThinking && <td align="right" style={{ color: 'var(--muted)' }}>{fmt(data.thinking || 0)}</td>}
              <td align="right" style={{ color: 'var(--muted)' }}>{fmt(data.cache_read || 0)}</td>
              <td align="right" style={{ color: 'var(--muted)' }}>{hit != null ? `${hit}%` : '--'}</td>
              {showCost && (
                <td align="right" style={{ fontWeight: 600 }}>
                  {data.est_usd ? `≈${estUsd(data.est_usd)}` : '$0.00'}
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function CompareSplit({ claude, gemini }: { claude?: Usage; gemini?: Usage }) {
  const cOut = claude?.rolling?.seven_day?.output || 0
  const gOut = gemini?.rolling?.seven_day?.output || 0
  const cMsg = claude?.rolling?.seven_day?.messages || 0
  const gMsg = gemini?.rolling?.seven_day?.messages || 0
  const totalOut = cOut + gOut
  const cPct = totalOut > 0 ? Math.round((cOut / totalOut) * 100) : 50
  const gPct = totalOut > 0 ? 100 - cPct : 50

  return (
    <div className="aiu-panel">
      <div className="aiu-panel-head">
        <span className="aiu-panel-title">7-Day Account Split</span>
        <span className="aiu-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
          {fmt(totalOut)} total output
        </span>
      </div>
      {totalOut === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>No Claude or Gemini replies in the last 7 days.</p>
      ) : (
        <>
          <div style={{ display: 'flex', height: 10, borderRadius: 999, overflow: 'hidden', gap: 2 }}>
            {cOut > 0 && <div style={{ width: `${cPct}%`, background: ACCOUNT_META.claude.accent }} />}
            {gOut > 0 && <div style={{ width: `${gPct}%`, background: ACCOUNT_META.gemini.accent }} />}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 12.5 }}>
            <div>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: ACCOUNT_META.claude.accent, marginRight: 6 }} />
              <strong>Claude</strong>{' '}
              <span className="aiu-mono" style={{ color: 'var(--muted)' }}>
                {cPct}% · {fmt(cOut)} ({cMsg})
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: ACCOUNT_META.gemini.accent, marginRight: 6 }} />
              <strong>Gemini</strong>{' '}
              <span className="aiu-mono" style={{ color: 'var(--muted)' }}>
                {gPct}% · {fmt(gOut)} ({gMsg})
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div>
      <div className="aiu-deck">
        <div className="aiu-skel" style={{ height: 186 }} />
        <div className="aiu-skel" style={{ height: 186 }} />
        <div className="aiu-skel" style={{ height: 186 }} />
        <div className="aiu-skel" style={{ height: 186 }} />
      </div>
      <div className="aiu-skel" style={{ height: 140, marginBottom: 16 }} />
      <div className="aiu-workspace">
        <div className="aiu-skel" style={{ height: 240 }} />
        <div className="aiu-skel" style={{ height: 240 }} />
      </div>
    </div>
  )
}

export default function AiUsage() {
  const api = useAppApi()
  const [overview, setOverview] = useState<Overview | null>(null)
  const [tab, setTab] = useState<TabId>('claude')
  const picked = useRef(false)
  const lastBackend = useRef<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadAll = useCallback(
    async (force = false) => {
      if (force) setRefreshing(true)
      setError(null)
      try {
        const res = await api.get<Overview>(`${BASE}/overview${force ? '?refresh=1' : ''}`)
        setOverview(res)
        const hTab = res.harness?.tab
        const backendChanged = lastBackend.current !== null && lastBackend.current !== res.harness?.backend
        lastBackend.current = res.harness?.backend ?? null
        if (hTab && (!picked.current || backendChanged)) {
          picked.current = false
          setTab(hTab)
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [api],
  )

  useEffect(() => {
    void loadAll(false)
    const timer = setInterval(() => void loadAll(false), 60_000)
    return () => clearInterval(timer)
  }, [loadAll])

  const selectTab = useCallback((next: TabId) => {
    picked.current = true
    setTab(next)
  }, [])

  const flipPrimary = useCallback(() => {
    selectTab(FLIP_NEXT[tab])
  }, [selectTab, tab])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        flipPrimary()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [flipPrimary])

  const harness = overview?.harness
  const cur: Usage | undefined = overview ? overview[tab] : undefined
  const meta = ACCOUNT_META[tab]
  const countLabel = cur?.messages_label || 'Replies'
  const totals = sumDays(cur?.days)
  const showThinking = (totals.thinking || 0) > 0
  const days = cur ? Object.entries(cur.days).slice(-14) : []
  const dayVal = (v: Counts) => (tab === 'kiro' ? v.credits || 0 : v.output || 0)
  const maxOut = Math.max(1, ...days.map(([, v]) => dayVal(v)))
  const todayStr = new Date().toLocaleDateString('en-CA')
  const models = cur
    ? Object.entries(cur.models).sort((a, b) => (b[1].credits || 0) - (a[1].credits || 0) || (b[1].output || 0) - (a[1].output || 0))
    : []
  const kp = overview?.kiro_plan
  const kiroWindows: WindowLimit[] =
    kp && kp.used != null && kp.included
      ? [
          ...(kp.windows ? Object.values(kp.windows) : []),
          {
            percent: kp.percent ?? (100 * kp.used) / kp.included,
            remaining_percent: kp.percent != null ? 100 - kp.percent : null,
            resets_at: kp.resets_at ?? kp.resets_on ?? null,
            label: `${kp.plan ?? 'Kiro'} credits · ${credits(kp.used)} of ${fmt(kp.included)}`,
            projection: kp.projection,
          },
          ...(kp.bonus_total
            ? [
                {
                  percent: (100 * (kp.bonus_used ?? 0)) / kp.bonus_total,
                  resets_at: null,
                  label: `Bonus credits · ${credits(kp.bonus_used ?? 0)} of ${fmt(kp.bonus_total)}${kp.bonus_expires_days ? ` · expire in ${kp.bonus_expires_days} days` : ''}`,
                },
              ]
            : []),
        ]
      : []
  const ex = overview?.experiential ?? cur?.experiential
  const exWin = (label: string, w?: ExperientialWindow): WindowLimit[] =>
    w && w.limit_usd
      ? [
          {
            percent: Math.min(100, Math.max(0, (100 * w.used_usd) / w.limit_usd)),
            remaining_percent: 100 - Math.min(100, Math.max(0, (100 * w.used_usd) / w.limit_usd)),
            resets_at: w.resets_at,
            label: `${label} · ${usd(w.remaining_usd)} left of ${usd(w.limit_usd)}`,
          },
        ]
      : []
  const strandsWindows: WindowLimit[] = ex
    ? [
        ...(ex.total_usd != null && ex.remaining_usd != null
          ? [
              {
                percent: Math.min(100, Math.max(0, ex.percent_used ?? (100 * (ex.used_usd || 0)) / ex.total_usd)),
                remaining_percent: 100 - Math.min(100, Math.max(0, ex.percent_used ?? (100 * (ex.used_usd || 0)) / ex.total_usd)),
                resets_at: ex.allowance?.billing_cycle?.resets_at ?? null,
                label: `Credit balance · ${usd(ex.remaining_usd)} left of ${usd(ex.total_usd)}`,
              },
            ]
          : []),
        ...exWin('Today\u2019s included allowance', ex.allowance?.today),
        ...exWin('Billing cycle', ex.allowance?.billing_cycle),
      ]
    : []
  const windows: WindowLimit[] =
    tab === 'claude'
      ? Object.values(overview?.limits?.windows ?? {})
      : tab === 'gemini'
        ? Object.values(overview?.gemini_limits?.windows ?? {})
        : tab === 'kiro'
          ? kiroWindows
          : tab === 'strands'
            ? strandsWindows
            : Object.values(cur?.limits?.windows ?? {})
  const secondaryGeminiGroups =
    tab === 'gemini'
      ? (overview?.gemini_limits?.groups ?? []).filter((g) => !g.primary && g.buckets.length > 0)
      : []
  const limitNote =
    tab === 'claude'
      ? overview?.limits?.error?.message
      : tab === 'gemini'
        ? overview?.gemini_limits?.error?.message
        : tab === 'kiro'
          ? kp?.error?.message
          : tab === 'codex' && cur && !windows.length
            ? cur.note
            : tab === 'strands'
              ? ex?.error?.message
                ? `Experiential Labs credits could not be read: ${ex.error.message}. Showing Kiro Crew telemetry.`
                : ex?.fetched_at
                  ? `Live from Experiential Labs · ${ex.tier ? `${ex.tier.charAt(0).toUpperCase()}${ex.tier.slice(1)} plan` : 'credits'} · read ${when(ex.fetched_at)}`
                  : cur?.note ?? 'Credits waiting for first Experiential Labs reading.'
              : null
  const codexCount = overview?.codex?.sessions || 0
  const hitAll = cacheHitRate(totals)
  const openChats = overview?.open_chats ?? []
  const alerts = buildAlerts(overview)

  return (
    <div className="aiu-root flex flex-col flex-1 min-h-0">
      <style>{STYLES}</style>
      <PageHeader title="AI Usage" subtitle="One place for plan limits, credits, telemetry and open chats across Claude, Gemini, Kiro, Codex and Strands" />

      <div className="px-6 pb-8 overflow-y-auto flex-1 min-h-0">
        <div className="aiu-bar">
          <div className="aiu-cluster">
            {harness && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12.5,
                  color: 'var(--muted)',
                }}
              >
                <Activity size={13} />
                Active harness: <strong style={{ color: 'var(--text)' }}>{harness.name}</strong>
              </span>
            )}
            <a href="/settings" className="aiu-pill-link">
              <SlidersHorizontal size={12} />
              Switch in Settings
            </a>
            {overview?.generated && (
              <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                Synced {when(overview.generated)}
              </span>
            )}
          </div>

          <div className="aiu-cluster">
            <button
              type="button"
              className="aiu-btn aiu-btn-primary"
              onClick={flipPrimary}
              title="Press F to flip between Claude, Gemini, Kiro, Codex and Strands"
            >
              <ArrowLeftRight size={14} />
              Flip to {ACCOUNT_META[FLIP_NEXT[tab]].label}
            </button>
            <button
              type="button"
              className="aiu-btn"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? 'aiu-spin' : undefined} />
              {refreshing ? 'Syncing' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <div
            className="aiu-panel"
            style={{ borderColor: 'var(--danger, #e5484d)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
          >
            <span style={{ fontSize: 13 }}>Could not load usage data: {error}</span>
            <button type="button" className="aiu-btn" onClick={() => void loadAll(true)}>
              Retry
            </button>
          </div>
        )}

        {loading && !overview ? (
          <LoadingSkeleton />
        ) : (
          <>
            <div className="aiu-deck" role="tablist" aria-label="Primary accounts">
              <ClaudeDeckCard
                tel={overview?.telemetry}
                usage={overview?.claude}
                limits={overview?.limits}
                selected={tab === 'claude'}
                inUse={harness?.tab === 'claude'}
                onSelect={() => selectTab('claude')}
              />
              <GeminiDeckCard
                tel={overview?.telemetry}
                usage={overview?.gemini}
                limits={overview?.gemini_limits}
                selected={tab === 'gemini'}
                inUse={harness?.tab === 'gemini'}
                onSelect={() => selectTab('gemini')}
              />
              <KiroDeckCard
                tel={overview?.telemetry}
                usage={overview?.kiro}
                plan={overview?.kiro_plan}
                selected={tab === 'kiro'}
                inUse={harness?.tab === 'kiro'}
                onSelect={() => selectTab('kiro')}
              />
              <CodexDeckCard
                usage={overview?.codex}
                selected={tab === 'codex'}
                onSelect={() => selectTab('codex')}
                tel={overview?.telemetry}
              />
              <StrandsDeckCard
                usage={overview?.strands}
                selected={tab === 'strands'}
                inUse={harness?.tab === 'strands'}
                onSelect={() => selectTab('strands')}
                tel={overview?.telemetry}
              />
            </div>

            <AlertsBar alerts={alerts} />

            <OpenChatsPanel chats={openChats} />

            {cur && (
              <div className="aiu-workspace">
                <div>
                  <div className="aiu-panel">
                    <div className="aiu-panel-head">
                      <span className="aiu-panel-title">
                        {meta.label} · Plan Limits & Rolling Windows
                        {tab === 'gemini' && overview?.gemini_limits?.tier && (
                          <span
                            className="aiu-tag"
                            style={{ background: meta.softBg, color: meta.accent, textTransform: 'none', letterSpacing: 0 }}
                          >
                            {overview.gemini_limits.tier}
                          </span>
                        )}
                      </span>
                      <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {cur.pace?.status === 'active'
                          ? `${cur.pace.messages_per_hour} ${countLabel.toLowerCase()}/hr · ${fmt(cur.pace.output_per_hour)} out/hr`
                          : `Last active ${ago(cur.pace?.last_active)}`}
                      </span>
                    </div>

                    <div style={{ marginBottom: windows.length || limitNote || secondaryGeminiGroups.length ? 16 : 0 }}>
                      {limitNote && (
                        <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 10 }}>{limitNote}</div>
                      )}
                      {windows.map((w) => (
                        <LimitRow key={`lim-${tab}-${w.label}`} w={w} accent={meta.accent} />
                      ))}
                      {secondaryGeminiGroups.map((g) => (
                        <div key={`grp-${g.display_name}`} className="aiu-subbox">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12.5, fontWeight: 600 }}>{g.display_name}</span>
                            <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                              {g.buckets
                                .map((b) =>
                                  b.percent != null
                                    ? `${b.label}: ${Math.round(b.percent)}% used`
                                    : `${b.label}: --`,
                                )
                                .join(' · ')}
                            </span>
                          </div>
                          {g.description && (
                            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>{g.description}</div>
                          )}
                        </div>
                      ))}
                      {tab === 'claude' && overview?.limits?.breakdown?.some((b) => b.percent > 0) && (
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                          Weekly mix:{' '}
                          {overview.limits.breakdown
                            .filter((b) => b.percent > 0)
                            .map((b) => `${b.display_name} ${b.percent}%`)
                            .join(' · ')}
                        </div>
                      )}
                      {tab === 'codex' && cur.limits?.fetched_at && (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          Reported on last Codex turn · {when(cur.limits.fetched_at)}
                        </div>
                      )}
                    </div>

                    {tab === 'kiro' ? (
                      <KiroRollingTable rolling={cur.rolling} />
                    ) : (
                      <RollingTable rolling={cur.rolling} countLabel={countLabel} showThinking={showThinking} showCost={tab === 'strands'} />
                    )}
                  </div>

                  {tab === 'strands' && <StrandsCostPanel est={cur.est_cost} />}

                  {tab !== 'kiro' && (
                    <UsageBreakdownPanel
                      key={tab}
                      usage={cur}
                      accountLabel={meta.label}
                      countLabel={countLabel}
                      showThinking={showThinking}
                    />
                  )}

                  <div className="aiu-panel">
                    <div className="aiu-panel-head">
                      <span className="aiu-panel-title">{meta.label} · 14-Day {tab === 'kiro' ? 'Credit' : 'Output'} Rhythm</span>
                      <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {days.length} active {days.length === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                    {!days.length ? (
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                        No {meta.label} usage recorded yet on this computer.
                      </p>
                    ) : (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '92px 1fr 68px 54px',
                          gap: '7px 10px',
                          alignItems: 'center',
                        }}
                      >
                        {days.map(([d, v]) => {
                          const isToday = d === todayStr
                          const pct = Math.max(2, Math.round((dayVal(v) / maxOut) * 100))
                          return (
                            <div key={`day-${d}`} style={{ display: 'contents' }}>
                              <span
                                className="aiu-mono"
                                style={{
                                  fontSize: 12,
                                  fontWeight: isToday ? 700 : 400,
                                  color: isToday ? 'var(--text)' : 'var(--muted)',
                                }}
                              >
                                {d}
                              </span>
                              <div className="aiu-track" style={{ height: 10 }}>
                                <div
                                  className="aiu-fill"
                                  style={{
                                    width: `${pct}%`,
                                    background: meta.accent,
                                    opacity: isToday ? 1 : 0.65,
                                  }}
                                />
                              </div>
                              <span
                                className="aiu-mono"
                                style={{
                                  fontSize: 12.5,
                                  textAlign: 'right',
                                  fontWeight: isToday ? 700 : 500,
                                }}
                              >
                                {tab === 'kiro' ? credits(v.credits || 0) : fmt(v.output || 0)}
                              </span>
                              <span
                                className="aiu-mono"
                                style={{ fontSize: 11.5, textAlign: 'right', color: 'var(--muted)' }}
                              >
                                {v.messages || 0} msg
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <CompareSplit claude={overview?.claude} gemini={overview?.gemini} />

                  <div className="aiu-panel">
                    <div className="aiu-panel-head">
                      <span className="aiu-panel-title">{meta.label} · All-Time Local Totals</span>
                      <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {cur.sessions} {cur.sessions === 1 ? 'chat' : 'chats'}
                      </span>
                    </div>
                    <div>
                      {tab === 'kiro' && (
                        <div className="aiu-kv">
                          <span style={{ color: 'var(--muted)' }}>Credits measured</span>
                          <span className="aiu-mono" style={{ fontWeight: 650 }}>{credits(totals.credits || 0)}</span>
                        </div>
                      )}
                      {tab === 'strands' && cur.est_cost && (
                        <div className="aiu-kv">
                          <span style={{ color: 'var(--muted)' }}>Est. cost at DeepSeek list price</span>
                          <span className="aiu-mono" style={{ fontWeight: 650 }}>≈{estUsd(cur.est_cost.usd)}</span>
                        </div>
                      )}
                      <div className="aiu-kv">
                        <span style={{ color: 'var(--muted)' }}>{countLabel}</span>
                        <span className="aiu-mono" style={{ fontWeight: 650 }}>{totals.messages || 0}</span>
                      </div>
                      <div className="aiu-kv">
                        <span style={{ color: 'var(--muted)' }}>Output tokens</span>
                        <span className="aiu-mono" style={{ fontWeight: 650 }}>{fmt(totals.output || 0)}</span>
                      </div>
                      {showThinking && (
                        <div className="aiu-kv">
                          <span style={{ color: 'var(--muted)' }}>Thinking tokens</span>
                          <span className="aiu-mono">{fmt(totals.thinking || 0)}</span>
                        </div>
                      )}
                      <div className="aiu-kv">
                        <span style={{ color: 'var(--muted)' }}>Uncached input</span>
                        <span className="aiu-mono">{fmt(totals.input || 0)}</span>
                      </div>
                      {(totals.cache_write || 0) > 0 && (
                        <div className="aiu-kv">
                          <span style={{ color: 'var(--muted)' }}>Cache write</span>
                          <span className="aiu-mono">{fmt(totals.cache_write || 0)}</span>
                        </div>
                      )}
                      <div className="aiu-kv">
                        <span style={{ color: 'var(--muted)' }}>Cache read</span>
                        <span className="aiu-mono">{fmt(totals.cache_read || 0)}</span>
                      </div>
                      <div className="aiu-kv">
                        <span style={{ color: 'var(--muted)' }}>Cache hit rate</span>
                        <span className="aiu-mono" style={{ fontWeight: 650, color: meta.accent }}>
                          {hitAll != null ? `${hitAll}%` : '--'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="aiu-panel">
                    <div className="aiu-panel-head">
                      <span className="aiu-panel-title">{meta.label} · By Model</span>
                      <span className="aiu-mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                        {models.length} {models.length === 1 ? 'model' : 'models'}
                      </span>
                    </div>
                    {!models.length ? (
                      <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>No model entries yet.</p>
                    ) : (
                      <table className="aiu-table aiu-mono">
                        <thead>
                          <tr>
                            <th align="left">Model</th>
                            <th align="right">{countLabel}</th>
                            {tab === 'kiro' && <th align="right">Credits</th>}
                            <th align="right">Out</th>
                            {showThinking && <th align="right">Think</th>}
                            <th align="right">Cache</th>
                            {tab === 'strands' && <th align="right">Est. cost</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {models.map(([m, v]) => (
                            <tr key={`mod-${m}`}>
                              <td style={{ fontFamily: 'inherit', fontWeight: 550 }}>{modelName(m)}</td>
                              <td align="right">{v.messages || 0}</td>
                              {tab === 'kiro' && <td align="right" style={{ fontWeight: 600 }}>{credits(v.credits || 0)}</td>}
                              <td align="right" style={{ fontWeight: 600 }}>{fmt(v.output || 0)}</td>
                              {showThinking && (
                                <td align="right" style={{ color: 'var(--muted)' }}>{fmt(v.thinking || 0)}</td>
                              )}
                              <td align="right" style={{ color: 'var(--muted)' }}>{fmt(v.cache_read || 0)}</td>
                              {tab === 'strands' && (
                                <td align="right" style={{ fontWeight: 600 }}>
                                  {v.est_usd ? `≈${estUsd(v.est_usd)}` : '$0.00'}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            )}

            <TelemetryPanel t={overview?.telemetry} />
          </>
        )}
      </div>
    </div>
  )
}
