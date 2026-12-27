import { markFapiUnavailable, prepareUsdmHost, usdmRestHosts } from "@/lib/usdmHost"

export type CandleInterval = "15m" | "1h" | "4h" | "1d"

export type MarketCandle = {
  time: number
  open: number
  high: number
  low: number
  close: number
}

export type MarketSource = "usdm" | "spot"

export type KlineHistory = {
  candles: MarketCandle[]
  source: MarketSource
  endpoint: string
}

const SYMBOL_RE = /^[A-Z0-9]{5,20}$/

type Endpoint = {
  source: MarketSource
  url: (symbol: string, interval: CandleInterval, limit: number) => string
}

let preferredEndpoint = 0

const HISTORY_LIMIT = 200
const RECENT_LIMIT = 2

const HISTORY_ENDPOINTS: Endpoint[] = [
  {
    source: "usdm",
    url: (symbol, interval, limit) =>
      `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  },
  {
    source: "usdm",
    url: (symbol, interval, limit) =>
      `https://www.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  },
  {
    source: "spot",
    url: (symbol, interval, limit) =>
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  },
  {
    source: "spot",
    url: (symbol, interval, limit) =>
      `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  },
]

export function isMarketSymbol(symbol: string): boolean {
  return SYMBOL_RE.test(symbol)
}

function parseKlineRow(row: unknown): MarketCandle | null {
  if (!Array.isArray(row) || row.length < 5) return null
  const openTime = Number(row[0])
  const open = Number(row[1])
  const high = Number(row[2])
  const low = Number(row[3])
  const close = Number(row[4])
  if (![openTime, open, high, low, close].every((value) => Number.isFinite(value))) return null
  return {
    time: Math.floor(openTime / 1000),
    open,
    high,
    low,
    close,
  }
}

async function fetchEndpoint(url: string, signal: AbortSignal): Promise<MarketCandle[]> {
  const response = await fetch(url, { signal, cache: "no-store" })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const payload: unknown = await response.json()
  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error("Réponse de bougies vide")
  }
  const candles = payload.flatMap((row) => {
    const candle = parseKlineRow(row)
    return candle ? [candle] : []
  })
  if (candles.length === 0) {
    throw new Error("Bougies illisibles")
  }
  return candles
}

export async function fetchKlineHistory(
  symbol: string,
  interval: CandleInterval,
  signal: AbortSignal,
): Promise<KlineHistory> {
  if (!isMarketSymbol(symbol)) {
    throw new Error("Symbole de marché invalide")
  }

  const errors: string[] = []
  await prepareUsdmHost(signal)
  const order = HISTORY_ENDPOINTS.map((_, index) => (preferredEndpoint + index) % HISTORY_ENDPOINTS.length)
  for (const index of order) {
    const endpoint = HISTORY_ENDPOINTS[index]
    if (!endpoint) continue
    if (signal.aborted) throw new DOMException("Aborted", "AbortError")
    const url = endpoint.url(symbol, interval, HISTORY_LIMIT)
    if (url.startsWith("https://fapi.binance.com") && !usdmRestHosts().includes("https://fapi.binance.com")) continue
    try {
      const candles = await fetchEndpoint(url, signal)
      preferredEndpoint = index
      return { candles, source: endpoint.source, endpoint: url }
    } catch (cause) {
      if (signal.aborted) throw cause
      if (url.startsWith("https://fapi.binance.com")) markFapiUnavailable()
      const message = cause instanceof Error ? cause.message : "échec"
      errors.push(message)
    }
  }

  throw new Error(
    `Marché Binance indisponible pour ${symbol}. ${errors[errors.length - 1] ?? "Aucune source n'a répondu."}`,
  )
}

export async function fetchRecentKlines(
  symbol: string,
  interval: CandleInterval,
  source: MarketSource,
  signal: AbortSignal,
  limit = RECENT_LIMIT,
): Promise<MarketCandle[]> {
  if (!isMarketSymbol(symbol)) {
    throw new Error("Symbole de marché invalide")
  }

  const errors: string[] = []
  await prepareUsdmHost(signal)
  const preferred = HISTORY_ENDPOINTS.filter((endpoint) => endpoint.source === source)
  const fallback = HISTORY_ENDPOINTS.filter((endpoint) => endpoint.source !== source)
  for (const endpoint of [...preferred, ...fallback]) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError")
    const url = endpoint.url(symbol, interval, limit)
    if (url.startsWith("https://fapi.binance.com") && !usdmRestHosts().includes("https://fapi.binance.com")) continue
    try {
      return await fetchEndpoint(url, signal)
    } catch (cause) {
      if (signal.aborted) throw cause
      if (url.startsWith("https://fapi.binance.com")) markFapiUnavailable()
      const message = cause instanceof Error ? cause.message : "échec"
      errors.push(message)
    }
  }

  throw new Error(
    `Bougies récentes indisponibles pour ${symbol}. ${errors[errors.length - 1] ?? "Aucune source n'a répondu."}`,
  )
}

export function klineSocketUrls(symbol: string, interval: CandleInterval, source: MarketSource): string[] {
  const stream = `${symbol.toLowerCase()}@kline_${interval}`
  if (source === "usdm") {
    return [`wss://fstream.binance.com/ws/${stream}`, `wss://data-stream.binance.vision/ws/${stream}`]
  }
  return [`wss://data-stream.binance.vision/ws/${stream}`]
}

export function klineSocketUrl(symbol: string, interval: CandleInterval, source: MarketSource): string {
  const urls = klineSocketUrls(symbol, interval, source)
  const first = urls[0]
  if (!first) {
    throw new Error("Aucune URL de flux kline")
  }
  return first
}

export function parseKlineMessage(raw: string): MarketCandle | null {
  let payload: unknown
  try {
    payload = JSON.parse(raw) as unknown
  } catch {
    return null
  }
  if (typeof payload !== "object" || payload === null) return null
  const record = payload as Record<string, unknown>
  const kline = record.k
  if (typeof kline !== "object" || kline === null) return null
  const bar = kline as Record<string, unknown>
  const timeMs = Number(bar.t)
  const open = Number(bar.o)
  const high = Number(bar.h)
  const low = Number(bar.l)
  const close = Number(bar.c)
  if (![timeMs, open, high, low, close].every((value) => Number.isFinite(value))) return null
  return {
    time: Math.floor(timeMs / 1000),
    open,
    high,
    low,
    close,
  }
}
