export const PAPER_LIVE_URL =
  "https://raw.githubusercontent.com/mathp06530-gif/moonx-enzo-bot/paper-live-state/paper_live_state.json"

export type TopCandidate = {
  rank: number
  symbol: string
  score: number
  tau_top2: number
  gap_to_tau: number
  percentile_180d: number
  triggered: boolean
  side: string
  price: number
}

export type Top2Radar = {
  bar_close_utc: string
  engine: string
  tau_top2: number
  required_percentile: number
  universe_scored: number
  triggered_count: number
  top_candidates: TopCandidate[]
  model_mode: string
  is_trained: boolean
  model_cutoff_utc: string
}

export type EquityCurvePoint = {
  bar_close_utc: string
  equity_eur: number
}

export type LiveProfile = {
  label: string
  initial_capital_eur: number
  current_balance_eur: number
  cumulative_gain_pct: number
  current_drawdown_pct: number
  max_drawdown_pct: number
  total_trades: number
  open_positions_count: number
  liquidations: number
  equity_curve: EquityCurvePoint[]
  open_positions: unknown[]
  closed_trades: unknown[]
  engines: unknown
  allocations: unknown
}

export type PaperLiveState = {
  schema_version: number
  paper_only: boolean
  updated_at_utc: string
  last_bar_utc: string
  created_utc: string
  recent_4h_events: unknown[]
  top2_radar: Top2Radar | null
  profiles: Record<string, LiveProfile>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function parseEquityCurve(raw: Record<string, unknown>): EquityCurvePoint[] {
  const source = Array.isArray(raw.equity_curve) && raw.equity_curve.length > 0
    ? raw.equity_curve
    : Array.isArray(raw.equity_history)
      ? raw.equity_history
      : Array.isArray(raw.bars)
        ? raw.bars
        : Array.isArray(raw.equity_curve)
          ? raw.equity_curve
          : []

  return source.flatMap((point) => {
    if (!isRecord(point)) return []
    const equity = Number(point.equity_eur ?? point.equity)
    const stamp = point.bar_close_utc ?? point.t ?? point.time
    if (!Number.isFinite(equity) || stamp === undefined || stamp === null) return []
    return [
      {
        bar_close_utc: String(stamp),
        equity_eur: equity,
      },
    ]
  })
}

export function parsePaperLiveState(value: unknown): PaperLiveState {
  if (!isRecord(value)) {
    throw new Error("Réponse live invalide")
  }
  if (typeof value.paper_only !== "boolean") {
    throw new Error("Statut PAPER_ONLY manquant")
  }
  if (typeof value.last_bar_utc !== "string" || typeof value.updated_at_utc !== "string") {
    throw new Error("Horodatage live manquant")
  }
  if (!isRecord(value.profiles)) {
    throw new Error("Profils live manquants")
  }

  const profiles: Record<string, LiveProfile> = {}
  for (const [id, raw] of Object.entries(value.profiles)) {
    if (!isRecord(raw)) continue
    profiles[id] = {
      label: typeof raw.label === "string" ? raw.label : id,
      initial_capital_eur: Number(raw.initial_capital_eur),
      current_balance_eur: Number(raw.current_balance_eur),
      cumulative_gain_pct: Number(raw.cumulative_gain_pct),
      current_drawdown_pct: Number(raw.current_drawdown_pct),
      max_drawdown_pct: Number(raw.max_drawdown_pct),
      total_trades: Number(raw.total_trades),
      open_positions_count: Number(raw.open_positions_count),
      liquidations: Number(raw.liquidations),
      equity_curve: parseEquityCurve(raw),
      open_positions: Array.isArray(raw.open_positions) ? raw.open_positions : [],
      closed_trades: Array.isArray(raw.closed_trades) ? raw.closed_trades : [],
      engines: raw.engines ?? null,
      allocations: raw.allocations ?? null,
    }
  }

  let top2: Top2Radar | null = null
  if (isRecord(value.top2_radar)) {
    const radar = value.top2_radar
    const candidates = Array.isArray(radar.top_candidates) ? radar.top_candidates : []
    top2 = {
      bar_close_utc: String(radar.bar_close_utc ?? ""),
      engine: String(radar.engine ?? ""),
      tau_top2: Number(radar.tau_top2),
      required_percentile: Number(radar.required_percentile),
      universe_scored: Number(radar.universe_scored),
      triggered_count: Number(radar.triggered_count),
      model_mode: String(radar.model_mode ?? ""),
      is_trained: Boolean(radar.is_trained),
      model_cutoff_utc: String(radar.model_cutoff_utc ?? ""),
      top_candidates: candidates.flatMap((item) => {
        if (!isRecord(item)) return []
        return [
          {
            rank: Number(item.rank),
            symbol: String(item.symbol ?? ""),
            score: Number(item.score),
            tau_top2: Number(item.tau_top2),
            gap_to_tau: Number(item.gap_to_tau),
            percentile_180d: Number(item.percentile_180d),
            triggered: Boolean(item.triggered),
            side: String(item.side ?? ""),
            price: Number(item.price),
          },
        ]
      }),
    }
  }

  return {
    schema_version: Number(value.schema_version ?? 0),
    paper_only: value.paper_only,
    updated_at_utc: value.updated_at_utc,
    last_bar_utc: value.last_bar_utc,
    created_utc: typeof value.created_utc === "string" ? value.created_utc : "",
    recent_4h_events: Array.isArray(value.recent_4h_events) ? value.recent_4h_events : [],
    top2_radar: top2,
    profiles,
  }
}

export async function fetchPaperLiveState(signal?: AbortSignal): Promise<PaperLiveState> {
  const response = await fetch(PAPER_LIVE_URL, {
    signal,
    cache: "no-store",
  })
  if (!response.ok) {
    throw new Error(`Flux live indisponible (${response.status})`)
  }
  const payload: unknown = await response.json()
  return parsePaperLiveState(payload)
}
