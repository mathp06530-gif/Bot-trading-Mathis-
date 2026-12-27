import { useCallback, useEffect, useState } from "react"
import {
  fetchKlineHistory,
  fetchRecentKlines,
  type CandleInterval,
  type MarketCandle,
  type MarketSource,
} from "@/lib/binanceMarket"
import { subscribeKlines } from "@/lib/klineStream"

export type StreamStatus = "loading" | "live" | "reconnecting" | "error"

const STALE_MS = 3000
const POLL_MS = 2000

export function useBinanceKlines(symbol: string, interval: CandleInterval) {
  const [candles, setCandles] = useState<MarketCandle[]>([])
  const [liveCandle, setLiveCandle] = useState<MarketCandle | null>(null)
  const [markPrice, setMarkPrice] = useState<number | null>(null)
  const [source, setSource] = useState<MarketSource | null>(null)
  const [status, setStatus] = useState<StreamStatus>("loading")
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  const retry = useCallback(() => {
    setReloadToken((token) => token + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let stopStream: (() => void) | null = null
    let closed = false
    let activeSource: MarketSource = "usdm"
    let historyReady = false
    let lastWsTickAt = 0
    let lastTickAt = 0
    let pollInFlight = false
    const startedAt = Date.now()

    setStatus("loading")
    setError(null)
    setCandles([])
    setLiveCandle(null)
    setMarkPrice(null)
    setSource(null)

    const applyCandle = (candle: MarketCandle, fromWs: boolean) => {
      const now = Date.now()
      lastTickAt = now
      if (fromWs) lastWsTickAt = now
      setLiveCandle(candle)
      setMarkPrice(candle.close)
      setStatus("live")
    }

    const startStream = (nextSource: MarketSource) => {
      stopStream?.()
      activeSource = nextSource
      stopStream = subscribeKlines(symbol, interval, nextSource, {
        onCandle: (candle) => {
          applyCandle(candle, true)
        },
        onOpen: () => {
          setStatus((current) => (current === "live" || current === "error" ? current : "loading"))
        },
        onDrop: () => {
          setStatus((current) => {
            if (current === "error") return current
            if (lastTickAt !== 0 && Date.now() - lastTickAt < STALE_MS) return current
            return historyReady ? "reconnecting" : "loading"
          })
        },
      })
    }

    const pollRest = async () => {
      if (closed || pollInFlight || !historyReady) return
      if (lastWsTickAt !== 0 && Date.now() - lastWsTickAt < STALE_MS) return
      pollInFlight = true
      try {
        const recent = await fetchRecentKlines(symbol, interval, activeSource, controller.signal, 2)
        if (closed || controller.signal.aborted) return
        const last = recent[recent.length - 1]
        if (last) applyCandle(last, false)
      } catch (cause) {
        if (controller.signal.aborted || closed) return
        if (cause instanceof DOMException && cause.name === "AbortError") return
      } finally {
        pollInFlight = false
      }
    }

    const watchFreshness = () => {
      if (closed || !historyReady) return
      if (lastTickAt !== 0 && Date.now() - lastTickAt < STALE_MS) {
        setStatus("live")
        return
      }
      const anchor = lastTickAt === 0 ? startedAt : lastTickAt
      if (Date.now() - anchor >= STALE_MS) {
        setStatus((current) => (current === "error" ? current : "reconnecting"))
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        setReloadToken((token) => token + 1)
      }
    }

    startStream("usdm")

    void fetchKlineHistory(symbol, interval, controller.signal)
      .then((history) => {
        if (controller.signal.aborted || closed) return
        historyReady = true
        setCandles(history.candles)
        setSource(history.source)
        const last = history.candles[history.candles.length - 1]
        setMarkPrice(last?.close ?? null)
        if (history.source !== "usdm") startStream(history.source)
        void pollRest()
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || closed) return
        const message = cause instanceof Error ? cause.message : "Marché Binance indisponible"
        setError(message)
        setStatus("error")
      })

    const pollTimer = window.setInterval(() => {
      void pollRest()
    }, POLL_MS)
    const watchTimer = window.setInterval(watchFreshness, 1000)
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      closed = true
      controller.abort()
      stopStream?.()
      stopStream = null
      window.clearInterval(pollTimer)
      window.clearInterval(watchTimer)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [symbol, interval, reloadToken])

  return { candles, liveCandle, markPrice, source, status, error, retry }
}
