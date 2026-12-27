import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { TradeCandlestickChart } from "@/components/TradeCandlestickChart"
import { useBinanceKlines, type StreamStatus } from "@/hooks/useBinanceKlines"
import type { CandleInterval, MarketSource } from "@/lib/binanceMarket"
import { formatEuro, formatNumber, pnlClass } from "@/lib/format"
import { liveMarkPnlEur, type LiveTradeFocus } from "@/lib/liveTrades"
import { cn } from "@/lib/utils"

const TIMEFRAMES: { id: CandleInterval; label: string }[] = [
  { id: "15m", label: "15m" },
  { id: "1h", label: "1H" },
  { id: "4h", label: "4H" },
  { id: "1d", label: "1D" },
]

type LiveMarketPanelProps = {
  symbol: string
  interval: CandleInterval
  pairs: string[]
  trade: LiveTradeFocus | null
  flatPreview: boolean
  onSymbolChange: (symbol: string) => void
  onIntervalChange: (interval: CandleInterval) => void
}

export function LiveMarketPanel({
  symbol,
  interval,
  pairs,
  trade,
  flatPreview,
  onSymbolChange,
  onIntervalChange,
}: LiveMarketPanelProps) {
  const { candles, liveCandle, markPrice, source, status, error, retry } = useBinanceKlines(symbol, interval)

  return (
    <Card id="live-market-anchor" className="rounded-md ring-border" data-testid="live-market-panel">
      <CardHeader className="border-b border-border pb-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle>Graphique temps réel</CardTitle>
            <CardDescription>{chartCaption(trade, flatPreview)}</CardDescription>
          </div>
          <StreamBadge status={status} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        <ChartSelectors
          symbol={symbol}
          interval={interval}
          pairs={pairs}
          onSymbolChange={onSymbolChange}
          onIntervalChange={onIntervalChange}
        />
        <ChartHeader symbol={symbol} trade={trade} markPrice={markPrice} source={source} />
        <ChartBody
          status={status}
          error={error}
          candlesReady={candles.length > 0}
          candles={candles}
          liveCandle={liveCandle}
          trade={trade}
          onRetry={retry}
        />
        <ChartFootnote flatPreview={flatPreview} trade={trade} />
      </CardContent>
    </Card>
  )
}

function chartCaption(trade: LiveTradeFocus | null, flatPreview: boolean): string {
  if (trade) {
    return "Trade sélectionné dans le carnet live. Les lignes de prix n'apparaissent que si le flux publie ces niveaux."
  }
  if (flatPreview) return "Aperçu marché temps réel (aucune position ouverte)"
  return "Aperçu marché temps réel"
}

function streamLabel(status: StreamStatus): string {
  switch (status) {
    case "live":
      return "Temps réel"
    case "reconnecting":
      return "Reconnexion"
    case "error":
      return "Hors ligne"
    case "loading":
      return "Connexion"
    default: {
      const exhaustive: never = status
      return exhaustive
    }
  }
}

function StreamBadge({ status }: { status: StreamStatus }) {
  const label = streamLabel(status)
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span
        className={cn("inline-block size-2 rounded-full", status === "live" ? "live-dot bg-positive" : "bg-muted-foreground")}
        data-testid="live-stream-dot"
      />
      <span data-testid="live-stream-label">{label}</span>
    </div>
  )
}

function ChartSelectors({
  symbol,
  interval,
  pairs,
  onSymbolChange,
  onIntervalChange,
}: {
  symbol: string
  interval: CandleInterval
  pairs: string[]
  onSymbolChange: (symbol: string) => void
  onIntervalChange: (interval: CandleInterval) => void
}) {
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={symbol}
        onValueChange={(value) => {
          if (value) onSymbolChange(value)
        }}
        className="flex flex-wrap justify-start"
        data-testid="pair-selector"
      >
        {pairs.map((pair) => (
          <ToggleGroupItem key={pair} value={pair} className="num px-2 text-xs" data-testid={`pair-${pair}`}>
            {pair}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={interval}
        onValueChange={(value) => {
          if (value === "15m" || value === "1h" || value === "4h" || value === "1d") onIntervalChange(value)
        }}
        data-testid="timeframe-selector"
      >
        {TIMEFRAMES.map((item) => (
          <ToggleGroupItem key={item.id} value={item.id} className="px-2 text-xs" data-testid={`tf-${item.label}`}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function ChartHeader({
  symbol,
  trade,
  markPrice,
  source,
}: {
  symbol: string
  trade: LiveTradeFocus | null
  markPrice: number | null
  source: MarketSource | null
}) {
  const livePnl = trade ? liveMarkPnlEur(trade, markPrice) : null
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="chart-header">
      <HeaderMetric label="Symbole" value={symbol} />
      <HeaderMetric label="Sens" value={trade?.side ?? "—"} />
      <HeaderMetric label="Moteur" value={trade?.engineLabel ?? "—"} />
      <HeaderMetric label="Levier" value={trade?.leverage == null ? "—" : `${formatNumber(trade.leverage, 2)}x`} />
      <HeaderMetric label="Entrée" value={trade?.entryPrice == null ? "—" : formatNumber(trade.entryPrice, 4)} />
      <HeaderMetric label="Mark live" value={markPrice === null ? "—" : formatNumber(markPrice, 4)} />
      <HeaderMetric
        label="PnL live"
        value={livePnl === null ? "—" : formatEuro(livePnl)}
        className={livePnl === null ? undefined : pnlClass(livePnl)}
      />
      <HeaderMetric label="Source" value={sourceLabel(source)} />
    </div>
  )
}

function sourceLabel(source: MarketSource | null): string {
  if (source === "usdm") return "Binance USD-M"
  if (source === "spot") return "Binance spot, repli"
  return "—"
}

function ChartBody({
  status,
  error,
  candlesReady,
  candles,
  liveCandle,
  trade,
  onRetry,
}: {
  status: StreamStatus
  error: string | null
  candlesReady: boolean
  candles: Parameters<typeof TradeCandlestickChart>[0]["candles"]
  liveCandle: Parameters<typeof TradeCandlestickChart>[0]["liveCandle"]
  trade: LiveTradeFocus | null
  onRetry: () => void
}) {
  return (
    <>
      {status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>Marché hors ligne</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>{error ?? "Impossible de charger les bougies Binance."} Aucune bougie de substitution n'est affichée.</span>
            <Button type="button" variant="outline" onClick={onRetry} data-testid="chart-retry">
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {status !== "error" && !candlesReady ? <Skeleton className="h-[420px] rounded-md" /> : null}
      {candlesReady ? (
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <TradeCandlestickChart candles={candles} liveCandle={liveCandle} overlay={trade} />
        </div>
      ) : null}
    </>
  )
}

function ChartFootnote({ flatPreview, trade }: { flatPreview: boolean; trade: LiveTradeFocus | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {flatPreview && !trade ? (
        <Badge variant="outline" className="rounded-md" data-testid="flat-preview-label">
          Aperçu marché temps réel (aucune position ouverte)
        </Badge>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Lightweight Charts™, TradingView. Le logo d'attribution est désactivé sur le canevas.
      </p>
    </div>
  )
}

function HeaderMetric({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className={cn("num text-sm", className)}>{value}</div>
    </div>
  )
}
