import {
  klineSocketUrl,
  parseKlineMessage,
  type CandleInterval,
  type MarketCandle,
  type MarketSource,
} from "@/lib/binanceMarket"

type StreamHandlers = {
  onCandle: (candle: MarketCandle) => void
  onOpen: () => void
  onDrop: () => void
}

export function subscribeKlines(
  symbol: string,
  interval: CandleInterval,
  source: MarketSource,
  handlers: StreamHandlers,
): () => void {
  let closed = false
  let socket: WebSocket | null = null
  let reconnectTimer: number | null = null

  const connect = () => {
    if (closed) return
    socket = new WebSocket(klineSocketUrl(symbol, interval, source))
    socket.onopen = () => {
      if (!closed) handlers.onOpen()
    }
    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return
      const candle = parseKlineMessage(event.data)
      if (candle) handlers.onCandle(candle)
    }
    socket.onclose = () => {
      if (closed) return
      handlers.onDrop()
      reconnectTimer = window.setTimeout(connect, 2500)
    }
    socket.onerror = () => {
      socket?.close()
    }
  }

  connect()

  return () => {
    closed = true
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer)
    if (socket) {
      socket.onclose = null
      socket.onerror = null
      socket.onmessage = null
      socket.close()
    }
    socket = null
  }
}
