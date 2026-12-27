import { lazy, Suspense, useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { CHAMPION_LABELS, SL_PORTFOLIO, V7_CHAMPION_IDS, type ChampionId } from "@/data/profiles"
import { V7_META, V7_ROWS } from "@/data/v7VerifiedData"
import { usePaperLive } from "@/hooks/usePaperLive"
import { summarizeExposure } from "@/lib/exposure"
import { formatBps, formatEuro, formatPct, formatPctPlain } from "@/lib/format"
import type { LiveProfile } from "@/lib/live"
import { livePnlBreakdown } from "@/lib/livePnl"

const DriftChart = lazy(() =>
  import("@/components/PerformanceCharts").then((module) => ({ default: module.DriftChart })),
)

export function OverviewView() {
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

  return (
    <div className="flex flex-col gap-4" data-testid="overview-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">Live vs Backtest Drift</h2>
        <p className="text-sm text-muted-foreground">
          Suivi live du paper trading face aux références V7 vérifiées. Aucune trajectoire live n'est inventée.
        </p>
      </div>
      <ProfileToggle ids={profileIds} value={activeId ?? ""} onChange={setProfileId} />
      <OverviewReady profile={profile} />
    </div>
  )
}

function OverviewReady({ profile }: { profile: LiveProfile }) {
  const last = profile.equity_curve[profile.equity_curve.length - 1]
  const liveEquity = last?.equity_eur ?? profile.current_balance_eur
  const waiting = profile.equity_curve.length <= 1
  const realizedEur = liveEquity - profile.initial_capital_eur
  const realizedReturnPct = profile.initial_capital_eur !== 0 ? (liveEquity / profile.initial_capital_eur - 1) * 100 : 0
  const driftBps = waiting ? 0 : realizedReturnPct * 100
  const exposure = summarizeExposure(profile)
  const pnl = livePnlBreakdown(profile)
  const points = useMemo(
    () =>
      profile.equity_curve.map((point) => ({
        label: point.bar_close_utc.slice(5, 16).replace("T", " "),
        equity: point.equity_eur,
        baseline: profile.initial_capital_eur,
      })),
    [profile],
  )

  return (
    <>
      <div className="grid gap-3 md:grid-cols-4">
        <Metric label="Equity live" value={formatEuro(liveEquity)} />
        <Metric label="Écart au départ" value={`${formatEuro(waiting ? 0 : realizedEur)} · ${formatBps(driftBps)}`} />
        <Metric label="Levier effectif" value={`${exposure.effectiveLeverage.toFixed(2).replace(".", ",")}x`} />
        <Metric label="PnL net live" value={formatEuro(pnl.netEur)} />
      </div>

      {waiting ? (
        <Alert data-testid="drift-waiting">
          <AlertTitle>En attente de la prochaine clôture 4H</AlertTitle>
          <AlertDescription>
            Seule la barre initiale est publiée : {formatEuro(profile.initial_capital_eur)}, dérive {formatBps(0)}.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Equity live et capital de départ</CardTitle>
          <CardDescription>
            La courbe live vient de equity_curve. La ligne de référence est le capital initial publié, pas une prévision.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
            <DriftChart points={points} />
          </Suspense>
        </CardContent>
      </Card>

      <DriftReferenceTable
        profile={profile}
        liveEquity={liveEquity}
        waiting={waiting}
        realizedEur={realizedEur}
        driftBps={driftBps}
        feesEur={pnl.feesEur}
        fundingEur={pnl.fundingEur}
      />
    </>
  )
}

function DriftReferenceTable({
  profile,
  liveEquity,
  waiting,
  realizedEur,
  driftBps,
  feesEur,
  fundingEur,
}: {
  profile: LiveProfile
  liveEquity: number
  waiting: boolean
  realizedEur: number
  driftBps: number
  feesEur: number | null
  fundingEur: number | null
}) {
  const [championId, setChampionId] = useState<ChampionId>("V7_SF8_SplitH75_25_B")
  const champion = V7_ROWS.find((row) => row.config === championId)
  const sl = SL_PORTFOLIO.find((row) => row.id === championId)
  if (!champion || !sl) return null

  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Réalisé contre référence</CardTitle>
        <CardDescription>
          Le jeu V7 ne publie pas de série mensuelle pour les profils live SF5. La référence ci-dessous est un champion V7 vérifié, affichée à part.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={championId}
          onValueChange={(value) => {
            if (V7_CHAMPION_IDS.includes(value as ChampionId)) setChampionId(value as ChampionId)
          }}
          className="flex flex-wrap justify-start"
        >
          {V7_CHAMPION_IDS.map((id) => (
            <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
              {CHAMPION_LABELS[id]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Métrique</TableHead>
              <TableHead className="text-right">Réalisé live</TableHead>
              <TableHead className="text-right">Référence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Equity</TableCell>
              <TableCell className="num text-right">{formatEuro(liveEquity)}</TableCell>
              <TableCell className="num text-right">{formatEuro(profile.initial_capital_eur)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Dérive</TableCell>
              <TableCell className="num text-right">
                {formatEuro(waiting ? 0 : realizedEur)} · {formatBps(driftBps)}
              </TableCell>
              <TableCell className="num text-right">
                {waiting ? `${formatEuro(0)} · ${formatBps(0)}` : "trajectoire SF5 non publiée"}
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Rendement mensuel attendu</TableCell>
              <TableCell className="num text-right">{formatPct(profile.cumulative_gain_pct)} cumulé live</TableCell>
              <TableCell className="num text-right">{formatPctPlain(champion.geo_mo)} / mois V7</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Taux de stop-loss</TableCell>
              <TableCell className="text-right text-muted-foreground">non publié en live</TableCell>
              <TableCell className="num text-right">
                {formatPctPlain(sl.oos, 1)} OOS · {formatPctPlain(sl.full, 1)} 4,5 ans
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Taux de trades gagnants</TableCell>
              <TableCell className="text-right text-muted-foreground">non publié</TableCell>
              <TableCell className="text-right text-muted-foreground">non publié dans le jeu V7</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Frais</TableCell>
              <TableCell className="num text-right">{feesEur === null ? "non publié" : formatEuro(feesEur)}</TableCell>
              <TableCell className="num text-right">{formatPctPlain(V7_META.feeRoundTripPct)} A/R MoonX</TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Funding live</TableCell>
              <TableCell className="num text-right">{fundingEur === null ? "non publié" : formatEuro(fundingEur)}</TableCell>
              <TableCell className="text-right text-muted-foreground">hypothèse non publiée dans V7</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Badge variant="outline" className="w-fit rounded-md">
          Référence V7 · {champion.config}
        </Badge>
      </CardContent>
    </Card>
  )
}

function ProfileToggle({
  ids,
  value,
  onChange,
}: {
  ids: string[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next)
      }}
      className="flex flex-wrap justify-start"
    >
      {ids.map((id) => (
        <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
          {id}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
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
