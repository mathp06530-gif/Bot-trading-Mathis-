import { isRecord, readNumber } from "@/lib/liveRecords"
import type { LiveProfile } from "@/lib/live"

export type PnlBreakdown = {
  grossEur: number | null
  feesEur: number | null
  fundingEur: number | null
  netEur: number
  complete: boolean
}

function sumField(rows: unknown[], keys: string[]): { sum: number; seen: number; missing: number } {
  let sum = 0
  let seen = 0
  let missing = 0
  for (const item of rows) {
    if (!isRecord(item)) {
      missing += 1
      continue
    }
    const value = readNumber(item, keys)
    if (value === null) missing += 1
    else {
      sum += value
      seen += 1
    }
  }
  return { sum, seen, missing }
}

export function livePnlBreakdown(profile: LiveProfile): PnlBreakdown {
  const rows = [...profile.closed_trades, ...profile.open_positions]
  if (rows.length === 0) {
    return { grossEur: 0, feesEur: 0, fundingEur: 0, netEur: 0, complete: true }
  }

  const netClosed = sumField(profile.closed_trades, ["net_pnl", "pnl_eur"])
  const netOpen = sumField(profile.open_positions, ["unrealized_pnl_eur"])
  const netEur =
    (netClosed.missing === 0 ? netClosed.sum : 0) + (netOpen.missing === 0 ? netOpen.sum : 0)

  const gross = sumField(rows, ["gross_pnl", "gross_pnl_eur", "pnl_gross"])
  const fees = sumField(rows, ["fees", "fee_eur", "fees_eur", "entry_fee"])
  const funding = sumField(rows, ["funding_pnl", "funding_eur", "funding"])

  const complete = gross.missing === 0 && fees.missing === 0 && funding.missing === 0 && netClosed.missing === 0 && netOpen.missing === 0

  return {
    grossEur: gross.missing === 0 ? gross.sum : null,
    feesEur: fees.missing === 0 ? fees.sum : null,
    fundingEur: funding.missing === 0 ? funding.sum : null,
    netEur: netClosed.missing === 0 && netOpen.missing === 0 ? netEur : profile.current_balance_eur - profile.initial_capital_eur,
    complete,
  }
}

export type TradeAnalyticsRow = {
  id: string
  symbol: string
  engine: string
  pnlEur: number | null
  mae: number | null
  mfe: number | null
  rMultiple: number | null
  note: string
}

export function closedTradeAnalytics(profile: LiveProfile): TradeAnalyticsRow[] {
  return profile.closed_trades.flatMap((item, index) => {
    if (!isRecord(item)) return []
    const symbol = typeof item.sym === "string" ? item.sym : typeof item.symbol === "string" ? item.symbol : "—"
    const engine = typeof item.engine === "string" ? item.engine : typeof item.sleeve === "string" ? item.sleeve : "—"
    const pnlEur = readNumber(item, ["net_pnl", "pnl_eur"])
    const mae = readNumber(item, ["mae", "mae_pct", "mae_eur"])
    const mfe = readNumber(item, ["mfe", "mfe_pct", "mfe_eur"])
    const publishedR = readNumber(item, ["r_multiple", "r", "realized_r"])
    const entry = readNumber(item, ["entry_px", "entry_price"])
    const stop = readNumber(item, ["stop_px", "stop_loss", "stop_price"])
    const direction = readNumber(item, ["dir"])
    const notional = readNumber(item, ["notional"])
    let rMultiple = publishedR
    if (rMultiple === null && pnlEur !== null && entry !== null && stop !== null && direction !== null && notional !== null && entry > 0) {
      const risk = Math.abs(notional * direction * (stop / entry - 1))
      rMultiple = risk > 0 ? pnlEur / risk : null
    }
    const missing = mae === null || mfe === null
    return [
      {
        id: `${symbol}-${index}`,
        symbol,
        engine,
        pnlEur,
        mae,
        mfe,
        rMultiple,
        note: missing ? "MAE/MFE non publiés par le flux" : "Publié par le flux live",
      },
    ]
  })
}
