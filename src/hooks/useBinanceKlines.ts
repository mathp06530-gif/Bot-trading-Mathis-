import { useCallback, useEffect, useState } from "react"
import { fetchKlineHistory, type CandleInterval, type MarketCandle, type MarketSource } from "@/lib/binanceMarket"
import { subscribeKlines } from "@/lib/klineStream"

type StreamStatus = "loading" | "live" | "error"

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

    setStatus("loading")
    setError(null)
    setCandles([])
    setLiveCandle(null)
    setMarkPrice(null)
    setSource(null)

    const startStream = (nextSource: MarketSource) => {
      stopStream?.()
      stopStream = subscribeKlines(symbol, interval, nextSource, {
        onCandle: (candle) => {
          setLiveCandle(candle)
          setMarkPrice(candle.close)
          setStatus("live")
        },
        onOpen: () => {
          setStatus("live")
        },
        onDrop: () => {
          setStatus((current) => (current === "error" ? current : "loading"))
        },
      })
    }

    startStream("usdm")

    void fetchKlineHistory(symbol, interval, controller.signal)
      .then((history) => {
        if (controller.signal.aborted || closed) return
        setCandles(history.candles)
        setSource(history.source)
        const last = history.candles[history.candles.length - 1]
        setMarkPrice(last?.close ?? null)
        if (history.source !== "usdm") startStream(history.source)
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted || closed) return
        const message = cause instanceof Error ? cause.message : "Marché Binance indisponible"
        setError(message)
        setStatus("error")
      })

    return () => {
      closed = true
      controller.abort()
      stopStream?.()
      stopStream = null
    }
  }, [symbol, interval, reloadToken])

  return { candles, liveCandle, markPrice, source, status, error, retry }
}
