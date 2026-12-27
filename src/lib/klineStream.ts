import {
  klineSocketUrls,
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

const KLINE_WAIT_MS = 3000
const RECONNECT_MS = 2500

export function subscribeKlines(
  symbol: string,
  interval: CandleInterval,
  source: MarketSource,
  handlers: StreamHandlers,
): () => void {
  let closed = false
  let socket: WebSocket | null = null
  let reconnectTimer: number | null = null
  let waitTimer: number | null = null
  let urlIndex = 0
  let gotKline = false
  const urls = klineSocketUrls(symbol, interval, source)

  const clearWait = () => {
    if (waitTimer !== null) {
      window.clearTimeout(waitTimer)
      waitTimer = null
    }
  }

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
  }

  const detach = (target: WebSocket | null) => {
    if (!target) return
    target.onopen = null
    target.onclose = null
    target.onerror = null
    target.onmessage = null
  }

  const closeSocket = () => {
    if (!socket) return
    const current = socket
    socket = null
    detach(current)
    current.close()
  }

  const scheduleReconnect = () => {
    if (closed || reconnectTimer !== null) return
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null
      urlIndex = 0
      connect()
    }, RECONNECT_MS)
  }

  const failoverOrReconnect = () => {
    if (closed) return
    handlers.onDrop()
    clearWait()
    closeSocket()
    if (urlIndex < urls.length - 1) {
      urlIndex += 1
      connect()
      return
    }
    scheduleReconnect()
  }

  const connect = () => {
    if (closed) return
    clearWait()
    closeSocket()
    gotKline = false
    const url = urls[urlIndex]
    if (!url) {
      scheduleReconnect()
      return
    }

    const next = new WebSocket(url)
    socket = next
    next.onopen = () => {
      if (closed || socket !== next) return
      handlers.onOpen()
    }
    next.onmessage = (event) => {
      if (closed || socket !== next) return
      if (typeof event.data !== "string") return
      const candle = parseKlineMessage(event.data)
      if (!candle) return
      gotKline = true
      clearWait()
      handlers.onCandle(candle)
    }
    next.onclose = () => {
      if (closed || socket !== next) return
      socket = null
      failoverOrReconnect()
    }
    next.onerror = () => {
      if (socket !== next) return
      next.close()
    }
    waitTimer = window.setTimeout(() => {
      waitTimer = null
      if (closed || socket !== next || gotKline) return
      failoverOrReconnect()
    }, KLINE_WAIT_MS)
  }

  connect()

  return () => {
    closed = true
    clearWait()
    clearReconnect()
    closeSocket()
  }
}
