import { finiteNumber, isRecord, readNumber } from "@/lib/liveRecords"
import type { LiveProfile } from "@/lib/live"

export type ExposureSummary = {
  longEur: number
  shortEur: number
  netEur: number
  grossEur: number
  longPct: number
  shortPct: number
  netPct: number
  effectiveLeverage: number
  stopRiskEur: number | null
  stopRiskPct: number | null
  positionsMissingStop: number
  openCount: number
}

function positionNotionals(row: Record<string, unknown>): { long: number; short: number } {
  const direction = finiteNumber(row.dir)
  const notional = readNumber(row, ["notional"])
  let long = 0
  let short = 0
  if (notional !== null && direction !== null) {
    if (direction >= 0) long += Math.abs(notional)
    else short += Math.abs(notional)
  }
  const notional1 = readNumber(row, ["notional_1"])
  const notional2 = readNumber(row, ["notional_2"])
  const btcDir = finiteNumber(row.btc_dir)
  if (notional1 !== null && direction !== null) {
    if (direction >= 0) long += Math.abs(notional1)
    else short += Math.abs(notional1)
  }
  if (notional2 !== null && btcDir !== null) {
    if (btcDir >= 0) long += Math.abs(notional2)
    else short += Math.abs(notional2)
  }
  return { long, short }
}

function stopLossEur(row: Record<string, unknown>): number | null {
  const direction = finiteNumber(row.dir)
  const entry = readNumber(row, ["entry_px", "entry_price"])
  const stop = readNumber(row, ["stop_px", "stop_price"])
  const notional = readNumber(row, ["notional", "notional_1"])
  if (direction === null || entry === null || stop === null || notional === null || entry <= 0) return null
  const pnlAtStop = Math.abs(notional) * direction * (stop / entry - 1)
  return pnlAtStop < 0 ? -pnlAtStop : 0
}

export function summarizeExposure(profile: LiveProfile): ExposureSummary {
  const equity = profile.current_balance_eur
  let longEur = 0
  let shortEur = 0
  let stopRiskEur = 0
  let positionsMissingStop = 0
  let stopsKnown = 0

  for (const item of profile.open_positions) {
    if (!isRecord(item)) continue
    const notionals = positionNotionals(item)
    longEur += notionals.long
    shortEur += notionals.short
    const risk = stopLossEur(item)
    if (risk === null) positionsMissingStop += 1
    else {
      stopRiskEur += risk
      stopsKnown += 1
    }
  }

  const grossEur = longEur + shortEur
  const openCount = profile.open_positions.length
  const pct = (value: number) => (equity !== 0 ? (value / equity) * 100 : 0)
  const stopComplete = openCount === 0 || (positionsMissingStop === 0 && stopsKnown === openCount)

  return {
    longEur,
    shortEur,
    netEur: longEur - shortEur,
    grossEur,
    longPct: pct(longEur),
    shortPct: pct(shortEur),
    netPct: pct(longEur - shortEur),
    effectiveLeverage: equity !== 0 ? grossEur / equity : 0,
    stopRiskEur: stopComplete ? stopRiskEur : null,
    stopRiskPct: stopComplete && equity !== 0 ? (stopRiskEur / equity) * 100 : stopComplete ? 0 : null,
    positionsMissingStop,
    openCount,
  }
}
