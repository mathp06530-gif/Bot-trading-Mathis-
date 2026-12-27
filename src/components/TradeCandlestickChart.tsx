import { useEffect, useRef } from "react"
import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts"
import { useChartTheme } from "@/hooks/useChartTheme"
import type { MarketCandle } from "@/lib/binanceMarket"
import type { LiveTradeFocus } from "@/lib/liveTrades"

export type ChartOverlay = {
  trade: LiveTradeFocus | null
}

type TradeCandlestickChartProps = {
  candles: MarketCandle[]
  liveCandle: MarketCandle | null
  overlay: LiveTradeFocus | null
}

function snapTime(candles: MarketCandle[], timeSec: number | null): UTCTimestamp | null {
  if (timeSec === null || candles.length === 0) return null
  let chosen: number | null = null
  for (const candle of candles) {
    if (candle.time <= timeSec) chosen = candle.time
    else break
  }
  return chosen === null ? null : (chosen as UTCTimestamp)
}

export function TradeCandlestickChart({ candles, liveCandle, overlay }: TradeCandlestickChartProps) {
  const palette = useChartTheme()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null)
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null)
  const priceLinesRef = useRef<IPriceLine[]>([])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const chart = createChart(container, {
      autoSize: false,
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        attributionLogo: false,
        background: { type: ColorType.Solid, color: palette.candleBg },
        textColor: palette.tick,
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: palette.crosshair, width: 1, style: LineStyle.Solid, labelBackgroundColor: palette.crosshairLabel },
        horzLine: { color: palette.crosshair, width: 1, style: LineStyle.Solid, labelBackgroundColor: palette.crosshairLabel },
      },
      rightPriceScale: {
        borderColor: palette.axis,
        entireTextOnly: true,
      },
      timeScale: {
        borderColor: palette.axis,
        timeVisible: true,
        secondsVisible: false,
      },
      localization: {
        locale: "fr-FR",
      },
    })

    const series = chart.addSeries(CandlestickSeries, {
      upColor: palette.positive,
      downColor: palette.negative,
      borderUpColor: palette.positive,
      borderDownColor: palette.negative,
      wickUpColor: palette.positive,
      wickDownColor: palette.negative,
    })
    const markers = createSeriesMarkers(series, [])

    chartRef.current = chart
    seriesRef.current = series
    markersRef.current = markers

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const width = Math.floor(entry.contentRect.width)
      const height = Math.floor(entry.contentRect.height)
      if (width > 0 && height > 0) {
        chart.applyOptions({ width, height })
      }
    })
    observer.observe(container)

    return () => {
      observer.disconnect()
      markers.detach()
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      markersRef.current = null
      priceLinesRef.current = []
    }
  }, [palette])

  useEffect(() => {
    const series = seriesRef.current
    const chart = chartRef.current
    if (!series || !chart) return
    series.setData(
      candles.map((candle) => ({
        time: candle.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      })),
    )
    if (candles.length > 0) chart.timeScale().fitContent()
  }, [candles, palette])

  useEffect(() => {
    const series = seriesRef.current
    if (!series || !liveCandle) return
    series.update({
      time: liveCandle.time as UTCTimestamp,
      open: liveCandle.open,
      high: liveCandle.high,
      low: liveCandle.low,
      close: liveCandle.close,
    })
  }, [liveCandle, palette])

  useEffect(() => {
    const series = seriesRef.current
    const markers = markersRef.current
    if (!series || !markers) return

    for (const line of priceLinesRef.current) {
      series.removePriceLine(line)
    }
    priceLinesRef.current = []

    const nextMarkers: SeriesMarker<UTCTimestamp>[] = []
    if (overlay?.entryPrice) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price: overlay.entryPrice,
          color: palette.ink,
          lineWidth: 1,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: "Entrée",
        }),
      )
      const entryTime = snapTime(candles, overlay.entryTimeSec)
      if (entryTime !== null) {
        nextMarkers.push({
          time: entryTime,
          position: overlay.side === "SHORT" ? "aboveBar" : "belowBar",
          color: palette.ink,
          shape: overlay.side === "SHORT" ? "arrowDown" : "arrowUp",
          text: "Entrée",
        })
      }
    }
    if (overlay?.stopPrice) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price: overlay.stopPrice,
          color: palette.negative,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "Stop-Loss",
        }),
      )
    }
    if (overlay?.exitPrice) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price: overlay.exitPrice,
          color: palette.positive,
          lineWidth: 1,
          lineStyle: LineStyle.Solid,
          axisLabelVisible: true,
          title: "Sortie",
        }),
      )
      const exitTime = snapTime(candles, overlay.exitTimeSec)
      if (exitTime !== null) {
        nextMarkers.push({
          time: exitTime,
          position: overlay.side === "SHORT" ? "belowBar" : "aboveBar",
          color: palette.positive,
          shape: overlay.side === "SHORT" ? "arrowUp" : "arrowDown",
          text: "Sortie",
        })
      }
    }
    markers.setMarkers(nextMarkers)
  }, [overlay, candles, palette])

  return <div ref={containerRef} className="h-[420px] w-full" data-testid="trade-candlestick-chart" />
}
