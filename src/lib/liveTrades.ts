import { normalizeEngineKey, engineLabel } from "@/lib/engineCapital"

export type LiveTradeSide = "LONG" | "SHORT"

export type LiveTradeFocus = {
  id: string
  kind: "open" | "closed"
  profileId: string
  symbol: string
  side: LiveTradeSide | null
  engine: string | null
  engineLabel: string | null
  leverage: number | null
  entryPrice: number | null
  stopPrice: number | null
  exitPrice: number | null
  entryTimeSec: number | null
  exitTimeSec: number | null
  notional: number | null
  direction: number | null
  publishedPnlEur: number | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function readSymbol(row: Record<string, unknown>): string | null {
  const raw = row.sym ?? row.symbol
  if (typeof raw !== "string") return null
  const symbol = raw.trim().toUpperCase()
  return /^[A-Z0-9]{5,20}$/.test(symbol) ? symbol : null
}

function readSide(row: Record<string, unknown>): { side: LiveTradeSide | null; direction: number | null } {
  if (row.side === "LONG" || row.side === "SHORT") {
    return { side: row.side, direction: row.side === "LONG" ? 1 : -1 }
  }
  const direction = finiteNumber(row.dir)
  if (direction === 1) return { side: "LONG", direction }
  if (direction === -1) return { side: "SHORT", direction }
  return { side: null, direction }
}

function readEngine(row: Record<string, unknown>): { engine: string | null; engineLabel: string | null } {
  const raw = row.sleeve ?? row.engine
  if (typeof raw !== "string" || !raw.trim()) return { engine: null, engineLabel: null }
  const key = normalizeEngineKey(raw)
  return { engine: key, engineLabel: key ? engineLabel(key) : raw }
}

function toSeconds(value: unknown): number | null {
  const numeric = finiteNumber(value)
  if (numeric !== null) {
    if (numeric > 1e12) return Math.floor(numeric / 1000)
    if (numeric > 1e9) return Math.floor(numeric)
  }
  if (typeof value === "string" && value) {
    const ms = Date.parse(value)
    if (!Number.isNaN(ms)) return Math.floor(ms / 1000)
  }
  return null
}

function stopFromOpen(row: Record<string, unknown>, entry: number | null, direction: number | null): number | null {
  const published = finiteNumber(row.stop_px ?? row.stop_price)
  if (published !== null && published > 0) return published
  const slPct = finiteNumber(row.sl_pct)
  if (entry === null || slPct === null || direction === null) return null
  const stop = direction === 1 ? entry * (1 - slPct) : entry * (1 + slPct)
  return stop > 0 ? stop : null
}

export function parseLiveTrade(
  row: unknown,
  kind: "open" | "closed",
  profileId: string,
  index: number,
): LiveTradeFocus | null {
  if (!isRecord(row)) return null
  const symbol = readSymbol(row)
  if (!symbol) return null
  const { side, direction } = readSide(row)
  const { engine, engineLabel: label } = readEngine(row)
  const entryPrice = finiteNumber(row.entry_px ?? row.entry_price)
  const exitPrice = finiteNumber(row.exit_px ?? row.exit_price ?? row.close_px)
  const leverage = finiteNumber(row.lev ?? row.leverage)
  const notional = finiteNumber(row.notional)
  const publishedPnlEur =
    kind === "open"
      ? finiteNumber(row.unrealized_pnl_eur)
      : finiteNumber(row.net_pnl ?? row.pnl_eur)
  const entryTimeSec = toSeconds(row.opened_utc ?? row.opened_ms ?? row.entry_time)
  const exitTimeSec = kind === "closed" ? toSeconds(row.closed_utc ?? row.t_ms ?? row.exit_time) : null

  return {
    id: `${profileId}-${kind}-${index}-${symbol}`,
    kind,
    profileId,
    symbol,
    side,
    engine,
    engineLabel: label,
    leverage,
    entryPrice,
    stopPrice: kind === "open" ? stopFromOpen(row, entryPrice, direction) : finiteNumber(row.stop_px),
    exitPrice,
    entryTimeSec,
    exitTimeSec,
    notional,
    direction,
    publishedPnlEur,
  }
}

export function liveMarkPnlEur(trade: LiveTradeFocus, markPrice: number | null): number | null {
  if (trade.kind !== "open") return trade.publishedPnlEur
  if (
    markPrice === null ||
    trade.entryPrice === null ||
    trade.entryPrice <= 0 ||
    trade.notional === null ||
    trade.direction === null
  ) {
    return trade.publishedPnlEur
  }
  return trade.notional * trade.direction * (markPrice / trade.entryPrice - 1)
}
