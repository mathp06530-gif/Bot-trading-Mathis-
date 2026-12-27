import { markFapiUnavailable, prepareUsdmHost, usdmRestHosts } from "@/lib/usdmHost"

export type PerpRow = {
  symbol: string
  lastPrice: number | null
  changePct: number | null
  quoteVolume: number | null
  fundingRate: number | null
  nextFundingTime: number | null
  openInterest: number | null
}

const cache = new Map<string, { at: number; value: unknown }>()
const CACHE_MS = 30_000

async function fetchJson(path: string, signal: AbortSignal): Promise<unknown> {
  const cached = cache.get(path)
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value

  await prepareUsdmHost(signal)
  const errors: string[] = []
  for (const host of usdmRestHosts()) {
    try {
      const response = await fetch(`${host}${path}`, { signal, cache: "no-store" })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const value: unknown = await response.json()
      cache.set(path, { at: Date.now(), value })
      return value
    } catch (cause) {
      if (signal.aborted) throw cause
      if (host.includes("fapi.binance.com")) markFapiUnavailable()
      errors.push(cause instanceof Error ? cause.message : "échec")
    }
  }
  throw new Error(`Binance USD-M indisponible (${errors[errors.length - 1] ?? "aucune source"})`)
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
}

function num(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN
  return Number.isFinite(parsed) ? parsed : null
}

async function mapPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let cursor = 0
  async function run() {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      const item = items[index]
      if (item === undefined) return
      results[index] = await worker(item)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()))
  return results
}

export async function fetchPerpRows(symbols: string[], signal: AbortSignal): Promise<PerpRow[]> {
  const [tickersRaw, premiumRaw] = await Promise.all([
    fetchJson("/fapi/v1/ticker/24hr", signal),
    fetchJson("/fapi/v1/premiumIndex", signal),
  ])
  const tickers = new Map(asArray(tickersRaw).map((row) => [String(row.symbol ?? ""), row]))
  const premiums = new Map(asArray(premiumRaw).map((row) => [String(row.symbol ?? ""), row]))

  const openInterest = await mapPool(symbols, 4, async (symbol) => {
    if (!tickers.has(symbol)) return null
    try {
      const payload = await fetchJson(`/fapi/v1/openInterest?symbol=${symbol}`, signal)
      if (typeof payload !== "object" || payload === null) return null
      return num((payload as Record<string, unknown>).openInterest)
    } catch (cause) {
      if (signal.aborted) throw cause
      return null
    }
  })

  return symbols.map((symbol, index) => {
    const ticker = tickers.get(symbol)
    const premium = premiums.get(symbol)
    return {
      symbol,
      lastPrice: num(ticker?.lastPrice ?? premium?.markPrice),
      changePct: num(ticker?.priceChangePercent),
      quoteVolume: num(ticker?.quoteVolume),
      fundingRate: num(premium?.lastFundingRate),
      nextFundingTime: num(premium?.nextFundingTime),
      openInterest: openInterest[index] ?? null,
    }
  })
}

export type MarketRegime = {
  label: "Tendance Haussière" | "Range / Neutre" | "Pression Baissière" | "Funding Extrême"
  btcChangePct: number | null
  breadthPct: number | null
  avgFunding: number | null
  greenCount: number
  scoredCount: number
}

export function computeRegime(rows: PerpRow[]): MarketRegime {
  const btc = rows.find((row) => row.symbol === "BTCUSDT")
  const scored = rows.filter((row) => row.changePct !== null)
  const greenCount = scored.filter((row) => (row.changePct ?? 0) > 0).length
  const breadthPct = scored.length > 0 ? (greenCount / scored.length) * 100 : null
  const fundings = rows.flatMap((row) => (row.fundingRate === null ? [] : [row.fundingRate]))
  const avgFunding = fundings.length > 0 ? fundings.reduce((sum, value) => sum + value, 0) / fundings.length : null
  const btcChangePct = btc?.changePct ?? null

  let label: MarketRegime["label"] = "Range / Neutre"
  if (avgFunding !== null && Math.abs(avgFunding) >= 0.0005) label = "Funding Extrême"
  else if (btcChangePct !== null && breadthPct !== null && btcChangePct > 1 && breadthPct >= 55) label = "Tendance Haussière"
  else if (btcChangePct !== null && breadthPct !== null && btcChangePct < -1 && breadthPct <= 45) label = "Pression Baissière"

  return { label, btcChangePct, breadthPct, avgFunding, greenCount, scoredCount: scored.length }
}
