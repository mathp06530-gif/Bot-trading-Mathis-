import { lazy, Suspense, useState, type CSSProperties } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { StopLossAudit } from "@/components/StopLossAudit"
import { CHAMPION_LABELS } from "@/data/profiles"
import { usePaperLive } from "@/hooks/usePaperLive"
import { usePreferences } from "@/hooks/preferences-context"
import { championMonthlyCorrelation } from "@/lib/correlation"
import { summarizeExposure } from "@/lib/exposure"
import { formatEuro, formatNumber, formatPctPlain } from "@/lib/format"
import { closedTradeAnalytics } from "@/lib/livePnl"

const SlRateChart = lazy(() =>
  import("@/components/PerformanceCharts").then((module) => ({ default: module.SlRateChart })),
)
const MaeMfeChart = lazy(() =>
  import("@/components/PerformanceCharts").then((module) => ({ default: module.MaeMfeChart })),
)

function correlationHeatStyle(value: number | undefined, theme: "light" | "dark"): CSSProperties {
  if (value === undefined || !Number.isFinite(value)) return {}
  const intensity = Math.max(0, Math.min(1, value))
  if (theme === "dark") {
    return {
      backgroundColor: `rgba(139, 164, 199, ${0.1 + intensity * 0.42})`,
      color: "#F2F4F8",
    }
  }
  return {
    backgroundColor: `rgba(15, 23, 42, ${0.06 + intensity * 0.28})`,
    color: intensity > 0.72 ? "#F8FAFC" : "#0B0F19",
  }
}

const correlation = championMonthlyCorrelation("m246")

export function RiskView() {
  const { theme } = usePreferences()
  const { status, data, error } = usePaperLive()
  const profileIds = data ? Object.keys(data.profiles) : []
  const [profileId, setProfileId] = useState<string | null>(null)
  const activeId = profileId && data?.profiles[profileId] ? profileId : (profileIds[0] ?? null)
  const profile = activeId && data ? data.profiles[activeId] : null

  if (status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>Flux live hors ligne</AlertTitle>
        <AlertDescription>{error ?? "Impossible de lire l'état paper live."}</AlertDescription>
      </Alert>
    )
  }
  if (!profile) return <Skeleton className="h-64 rounded-md" />

  const exposure = summarizeExposure(profile)
  const trades = closedTradeAnalytics(profile)

  return (
    <div className="flex flex-col gap-4" data-testid="risk-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">SL, MAE/MFE & Corrélation</h2>
        <p className="text-sm text-muted-foreground">
          Taux de stop-loss V7 vérifiés à 346 €, exposition live et corrélation des séries mensuelles champions.
        </p>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={activeId ?? ""}
        onValueChange={(value) => {
          if (value) setProfileId(value)
        }}
        className="flex flex-wrap justify-start"
      >
        {profileIds.map((id) => (
          <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
            {id}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5" data-testid="exposure-summary">
        <Metric label="Exposition Long" value={`${formatEuro(exposure.longEur)} · ${formatPctPlain(exposure.longPct)}`} />
        <Metric label="Exposition Short" value={`${formatEuro(exposure.shortEur)} · ${formatPctPlain(exposure.shortPct)}`} />
        <Metric label="Exposition Nette" value={`${formatEuro(exposure.netEur)} · ${formatPctPlain(exposure.netPct)}`} />
        <Metric label="Levier effectif" value={`${formatNumber(exposure.effectiveLeverage, 2)}x`} />
        <Metric
          label="Risque SL simultané"
          value={
            exposure.stopRiskEur === null
              ? "stop non publié"
              : `${formatEuro(exposure.stopRiskEur)} · ${formatPctPlain(exposure.stopRiskPct ?? 0)}`
          }
        />
      </div>

      <StopLossAudit />

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Taux de stop-loss par moteur</CardTitle>
          <CardDescription>Comparaison OOS et 4,5 ans, chiffres vérifiés à 346 €.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Suspense fallback={<Skeleton className="h-72 rounded-md" />}>
            <SlRateChart />
          </Suspense>
        </CardContent>
      </Card>

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>MAE / MFE et multiple R</CardTitle>
          <CardDescription>Calculé uniquement à partir des trades clos publiés par le flux live.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {trades.length === 0 ? (
            <Empty className="rounded-md border border-dashed border-border py-8" data-testid="mae-empty">
              <EmptyHeader>
                <EmptyTitle>Aucun trade clos</EmptyTitle>
                <EmptyDescription>
                  Le compte live est à {formatEuro(profile.current_balance_eur)} sans trade clos. Aucun MAE, MFE ou multiple R n'est reconstitué.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="flex flex-col gap-4">
              <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                <MaeMfeChart rows={trades} />
              </Suspense>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Symbole</TableHead>
                  <TableHead>Moteur</TableHead>
                  <TableHead className="text-right">PnL</TableHead>
                  <TableHead className="text-right">MAE</TableHead>
                  <TableHead className="text-right">MFE</TableHead>
                  <TableHead className="text-right">R</TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trades.map((trade) => (
                  <TableRow key={trade.id}>
                    <TableCell className="num">{trade.symbol}</TableCell>
                    <TableCell>{trade.engine}</TableCell>
                    <TableCell className="num text-right">{trade.pnlEur === null ? "—" : formatEuro(trade.pnlEur)}</TableCell>
                    <TableCell className="num text-right">{trade.mae === null ? "—" : formatNumber(trade.mae, 4)}</TableCell>
                    <TableCell className="num text-right">{trade.mfe === null ? "—" : formatNumber(trade.mfe, 4)}</TableCell>
                    <TableCell className="num text-right">{trade.rMultiple === null ? "—" : formatNumber(trade.rMultiple, 2)}</TableCell>
                    <TableCell className="text-muted-foreground">{trade.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Corrélation des champions V7</CardTitle>
          <CardDescription>
            Matrice calculée sur les séries mensuelles m246 vérifiées ({correlation.months[0]} → {correlation.months[correlation.months.length - 1]}, {correlation.months.length} mois). Ce ne sont pas des séries par moteur live.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4" data-testid="correlation-matrix">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Profil</TableHead>
                {correlation.ids.map((id) => (
                  <TableHead key={id} className="text-right">
                    {CHAMPION_LABELS[id]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {correlation.ids.map((rowId, rowIndex) => (
                <TableRow key={rowId}>
                  <TableCell>{CHAMPION_LABELS[rowId]}</TableCell>
                  {correlation.ids.map((colId, colIndex) => {
                    const value = correlation.values[rowIndex]?.[colIndex]
                    return (
                      <TableCell
                        key={colId}
                        className="num text-right"
                        style={correlationHeatStyle(value, theme)}
                        data-testid={`corr-${rowId}-${colId}`}
                      >
                        {value === undefined || !Number.isFinite(value) ? "—" : formatNumber(value, 3)}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Card className="rounded-md ring-border">
      <CardContent className="flex flex-col gap-1 pt-4">
        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
        <div className="num text-sm">{value}</div>
      </CardContent>
    </Card>
  )
}
