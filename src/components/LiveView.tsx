import { useMemo, useState } from "react"
import { RefreshCwIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { EngineCapitalPanel } from "@/components/EngineCapitalPanel"
import { LiveMarketPanel } from "@/components/LiveMarketPanel"
import { LiveBooks, LiveMetric, LiveProfileGrid, LiveRadar } from "@/components/LivePanels"
import { usePaperLive } from "@/hooks/usePaperLive"
import type { CandleInterval } from "@/lib/binanceMarket"
import { formatNumber, formatParis } from "@/lib/format"
import type { PaperLiveState, Top2Radar } from "@/lib/live"
import type { LiveTradeFocus } from "@/lib/liveTrades"

const BASE_PAIRS = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

export function LiveView() {
  const { status, data, error, fetchedAt, refresh } = usePaperLive()
  const profileIds = data ? Object.keys(data.profiles) : []
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [symbol, setSymbol] = useState("BTCUSDT")
  const [interval, setInterval] = useState<CandleInterval>("4h")
  const [trade, setTrade] = useState<LiveTradeFocus | null>(null)

  const activeProfileId =
    selectedProfileId && data?.profiles[selectedProfileId] ? selectedProfileId : (profileIds[0] ?? null)
  const activeProfile = activeProfileId && data ? data.profiles[activeProfileId] : null

  const pairs = useMemo(() => {
    const radarSymbols = data?.top2_radar?.top_candidates.map((candidate) => candidate.symbol.toUpperCase()) ?? []
    return Array.from(new Set([...BASE_PAIRS, ...radarSymbols, symbol]))
  }, [data, symbol])

  const flatPreview = (activeProfile?.open_positions_count ?? 0) === 0

  return (
    <div className="flex flex-col gap-4" data-testid="live-view">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-medium">Suivi live 4H</h2>
          <p className="text-sm text-muted-foreground">
            Paper trading uniquement. Les chiffres viennent du fichier d'état public, sans reconstitution locale.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void refresh()
          }}
          data-testid="live-refresh"
        >
          <RefreshCwIcon data-icon="inline-start" />
          Actualiser
        </Button>
      </div>

      {status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>Flux live hors ligne</AlertTitle>
          <AlertDescription>
            {error ?? "Impossible de lire l'état paper live."} Aucune donnée de substitution n'est affichée.
          </AlertDescription>
        </Alert>
      ) : null}

      {status === "loading" && !data ? (
        <div className="grid gap-3 md:grid-cols-3">
          <Skeleton className="h-28 rounded-md" />
          <Skeleton className="h-28 rounded-md" />
          <Skeleton className="h-28 rounded-md" />
        </div>
      ) : null}

      {data && activeProfileId && activeProfile ? (
        <LiveReady
          data={data}
          fetchedAt={fetchedAt}
          activeProfileId={activeProfileId}
          flatPreview={flatPreview}
          symbol={symbol}
          interval={interval}
          pairs={pairs}
          trade={trade}
          onSelectProfile={(profileId) => {
            setSelectedProfileId(profileId)
            setTrade(null)
          }}
          onSymbolChange={(next) => {
            setSymbol(next)
            setTrade(null)
          }}
          onIntervalChange={setInterval}
          onSelectTrade={(next) => {
            setTrade(next)
            setSymbol(next.symbol)
            setSelectedProfileId(next.profileId)
            document.getElementById("live-market-anchor")?.scrollIntoView({ behavior: "smooth", block: "start" })
          }}
        />
      ) : null}
    </div>
  )
}

function LiveReady({
  data,
  fetchedAt,
  activeProfileId,
  flatPreview,
  symbol,
  interval,
  pairs,
  trade,
  onSelectProfile,
  onSymbolChange,
  onIntervalChange,
  onSelectTrade,
}: {
  data: PaperLiveState
  fetchedAt: string | null
  activeProfileId: string
  flatPreview: boolean
  symbol: string
  interval: CandleInterval
  pairs: string[]
  trade: LiveTradeFocus | null
  onSelectProfile: (profileId: string) => void
  onSymbolChange: (symbol: string) => void
  onIntervalChange: (interval: CandleInterval) => void
  onSelectTrade: (trade: LiveTradeFocus) => void
}) {
  return (
    <>
      <LiveStamp
        paperOnly={data.paper_only}
        lastBar={data.last_bar_utc}
        updatedAt={data.updated_at_utc}
        fetchedAt={fetchedAt}
      />
      <LiveModelCard radar={data.top2_radar} />
      <LiveProfileGrid profiles={data.profiles} />
      <EngineCapitalPanel
        profiles={data.profiles}
        selectedProfileId={activeProfileId}
        onSelectProfile={onSelectProfile}
      />
      <LiveMarketPanel
        symbol={symbol}
        interval={interval}
        pairs={pairs}
        trade={trade}
        flatPreview={flatPreview}
        onSymbolChange={onSymbolChange}
        onIntervalChange={onIntervalChange}
      />
      <LiveBooks profiles={data.profiles} selectedTradeId={trade?.id ?? null} onSelectTrade={onSelectTrade} />
      <LiveRadar radar={data.top2_radar} selectedSymbol={symbol} onSelectSymbol={onSymbolChange} />
    </>
  )
}

function LiveStamp({
  paperOnly,
  lastBar,
  updatedAt,
  fetchedAt,
}: {
  paperOnly: boolean
  lastBar: string
  updatedAt: string
  fetchedAt: string | null
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="outline" className="rounded-md">
        {paperOnly ? "PAPER_ONLY" : "STATUT INCONNU"}
      </Badge>
      <span className="text-xs text-muted-foreground">
        Dernière barre <span className="num">{formatParis(lastBar)}</span>
      </span>
      <span className="text-xs text-muted-foreground">
        Mis à jour <span className="num">{formatParis(updatedAt)}</span>
      </span>
      {fetchedAt ? (
        <span className="text-xs text-muted-foreground">
          Lecture locale <span className="num">{formatParis(fetchedAt)}</span>
        </span>
      ) : null}
    </div>
  )
}

function LiveModelCard({ radar }: { radar: Top2Radar | null }) {
  if (!radar) {
    return (
      <Alert>
        <AlertTitle>Radar ML absent</AlertTitle>
        <AlertDescription>Le fichier live ne contient pas de bloc top2_radar pour cette lecture.</AlertDescription>
      </Alert>
    )
  }
  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Modèle ML</CardTitle>
        <CardDescription>{radar.engine}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-5">
        <LiveMetric stacked label="model_mode" value={radar.model_mode} />
        <LiveMetric stacked label="is_trained" value={radar.is_trained ? "oui" : "non"} />
        <LiveMetric stacked label="tau_top2" value={formatNumber(radar.tau_top2, 5)} />
        <LiveMetric stacked label="universe_scored" value={String(radar.universe_scored)} />
        <LiveMetric stacked label="triggered_count" value={String(radar.triggered_count)} />
      </CardContent>
    </Card>
  )
}
