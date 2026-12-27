import { useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { LiveMarketPanel } from "@/components/LiveMarketPanel"
import { usePaperLive } from "@/hooks/usePaperLive"
import type { CandleInterval } from "@/lib/binanceMarket"
import { formatEuro, formatNumber, formatPct, pnlClass } from "@/lib/format"
import type { LiveProfile, PaperLiveState } from "@/lib/live"
import { parseLiveTrade, type LiveTradeFocus } from "@/lib/liveTrades"

const BASE_PAIRS = ["BTCUSDT", "ETHUSDT", "SOLUSDT"]

export function DirectView() {
  const { status, data, error } = usePaperLive()
  const profileIds = data ? Object.keys(data.profiles) : []
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [symbol, setSymbol] = useState("BTCUSDT")
  const [interval, setInterval] = useState<CandleInterval>("4h")
  const [trade, setTrade] = useState<LiveTradeFocus | null>(null)

  const activeProfileId =
    selectedProfileId && data?.profiles[selectedProfileId] ? selectedProfileId : (profileIds[0] ?? null)
  const activeProfile = activeProfileId && data ? data.profiles[activeProfileId] : null

  if (status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>Flux live hors ligne</AlertTitle>
        <AlertDescription>
          {error ?? "Impossible de lire l'état paper live."} Aucune donnée de substitution n'est affichée.
        </AlertDescription>
      </Alert>
    )
  }

  if (!data || !activeProfileId || !activeProfile) {
    return (
      <div className="flex flex-col gap-4" data-testid="direct-view">
        <Skeleton className="h-24 rounded-md" />
        <Skeleton className="h-40 rounded-md" />
        <Skeleton className="h-[420px] rounded-md" />
      </div>
    )
  }

  return (
    <DirectReady
      data={data}
      profile={activeProfile}
      profileId={activeProfileId}
      profileIds={profileIds}
      symbol={symbol}
      interval={interval}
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
  )
}

function DirectReady({
  data,
  profile,
  profileId,
  profileIds,
  symbol,
  interval,
  trade,
  onSelectProfile,
  onSymbolChange,
  onIntervalChange,
  onSelectTrade,
}: {
  data: PaperLiveState
  profile: LiveProfile
  profileId: string
  profileIds: string[]
  symbol: string
  interval: CandleInterval
  trade: LiveTradeFocus | null
  onSelectProfile: (profileId: string) => void
  onSymbolChange: (symbol: string) => void
  onIntervalChange: (interval: CandleInterval) => void
  onSelectTrade: (trade: LiveTradeFocus) => void
}) {
  const equity = profile.equity_curve[profile.equity_curve.length - 1]?.equity_eur ?? profile.current_balance_eur
  const pnl = equity - profile.initial_capital_eur
  const modelStatus = data.top2_radar
    ? `${data.top2_radar.model_mode} · ${data.top2_radar.is_trained ? "entraîné" : "non entraîné"}`
    : "modèle non publié"
  const openRows = useMemo(() => collectOpenPositions(data.profiles), [data.profiles])
  const pairs = useMemo(() => {
    const positionSymbols = openRows.map((row) => row.trade.symbol)
    return Array.from(new Set([...BASE_PAIRS, ...positionSymbols, symbol]))
  }, [openRows, symbol])

  return (
    <div className="flex flex-col gap-5" data-testid="direct-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">Direct</h2>
        <p className="text-sm text-muted-foreground">
          Capital paper live, positions publiées et graphique Binance USD-M. Aucun trade n'est reconstitué.
        </p>
      </div>

      {profileIds.length > 1 ? (
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={profileId}
          onValueChange={(value) => {
            if (value) onSelectProfile(value)
          }}
          className="flex flex-wrap justify-start"
        >
          {profileIds.map((id) => (
            <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
              {id}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="direct-kpi">
        <Kpi label="Capital live" value={formatEuro(profile.current_balance_eur)} testId="direct-capital" />
        <Kpi label="Equity live" value={formatEuro(equity)} />
        <Kpi label="PnL live" value={formatEuro(pnl)} className={pnlClass(pnl)} />
        <Kpi label="Modèle actif" value={modelStatus} />
      </div>

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Positions ouvertes</CardTitle>
          <CardDescription>
            Un clic charge la paire sur le graphique. Les champs absents du flux restent vides.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4" data-testid="open-positions">
          {openRows.length === 0 ? (
            <Empty className="rounded-md border border-dashed border-border py-8">
              <EmptyHeader>
                <EmptyTitle>Aucune position ouverte</EmptyTitle>
                <EmptyDescription>
                  Le compte paper est à {formatEuro(profile.current_balance_eur)} sans position ouverte publiée.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Profil</TableHead>
                  <TableHead>Symbole</TableHead>
                  <TableHead>Sens</TableHead>
                  <TableHead>Moteur</TableHead>
                  <TableHead className="text-right">Entrée</TableHead>
                  <TableHead className="text-right">Levier</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {openRows.map(({ trade: row }) => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer"
                    data-testid={`open-position-${row.id}`}
                    data-state={trade?.id === row.id ? "selected" : undefined}
                    onClick={() => onSelectTrade(row)}
                  >
                    <TableCell className="num text-xs">{row.profileId}</TableCell>
                    <TableCell className="num">{row.symbol}</TableCell>
                    <TableCell>{row.side ?? "—"}</TableCell>
                    <TableCell>{row.engineLabel ?? "—"}</TableCell>
                    <TableCell className="num text-right">
                      {row.entryPrice === null ? "—" : formatNumber(row.entryPrice, 4)}
                    </TableCell>
                    <TableCell className="num text-right">
                      {row.leverage === null ? "—" : `${formatNumber(row.leverage, 2)}x`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <LiveMarketPanel
        symbol={symbol}
        interval={interval}
        pairs={pairs}
        trade={trade}
        flatPreview={openRows.length === 0}
        onSymbolChange={onSymbolChange}
        onIntervalChange={onIntervalChange}
      />

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline" className="rounded-md">
          {data.paper_only ? "PAPER_ONLY" : "STATUT INCONNU"}
        </Badge>
        <span>
          Gain cumulé <span className={`num ${pnlClass(profile.cumulative_gain_pct)}`}>{formatPct(profile.cumulative_gain_pct)}</span>
        </span>
      </div>
    </div>
  )
}

function collectOpenPositions(profiles: Record<string, LiveProfile>) {
  return Object.entries(profiles).flatMap(([profileId, profile]) =>
    profile.open_positions.flatMap((row, index) => {
      const trade = parseLiveTrade(row, "open", profileId, index)
      return trade ? [{ trade }] : []
    }),
  )
}

function Kpi({
  label,
  value,
  className,
  testId,
}: {
  label: string
  value: string
  className?: string
  testId?: string
}) {
  return (
    <Card className="rounded-md ring-border">
      <CardContent className="flex flex-col gap-1 pt-4">
        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
        <div className={`num text-sm ${className ?? ""}`} data-testid={testId}>
          {value}
        </div>
      </CardContent>
    </Card>
  )
}
