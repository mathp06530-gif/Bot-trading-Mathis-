import { useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { V7_META } from "@/data/v7VerifiedData"
import { usePaperLive } from "@/hooks/usePaperLive"
import { formatEuro, formatMonth, formatPct, formatPctPlain, pnlClass } from "@/lib/format"
import type { LiveProfile } from "@/lib/live"
import { isRecord } from "@/lib/liveRecords"
import { livePnlBreakdown } from "@/lib/livePnl"
import { simulate, type MonthRow, type SimulationResult } from "@/lib/simulation"
import { cn } from "@/lib/utils"

type CalendarMode = "v7" | "live"
type LiveDay = { equity: number; trades: number; pnl: number }

function parseCapital(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".")
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return value
}

function liveDaysFromProfile(profile: LiveProfile): Array<[string, LiveDay]> {
  const byDay = new Map<string, LiveDay>()
  let previous = profile.initial_capital_eur
  for (const point of profile.equity_curve) {
    const day = point.bar_close_utc.slice(0, 10)
    const pnl = point.equity_eur - previous
    const current = byDay.get(day)
    byDay.set(day, {
      equity: point.equity_eur,
      trades: current?.trades ?? 0,
      pnl: (current?.pnl ?? 0) + pnl,
    })
    previous = point.equity_eur
  }
  for (const trade of profile.closed_trades) {
    if (!isRecord(trade)) continue
    const stamp = typeof trade.t_ms === "number" ? new Date(trade.t_ms).toISOString().slice(0, 10) : null
    if (!stamp) continue
    const current = byDay.get(stamp) ?? { equity: profile.current_balance_eur, trades: 0, pnl: 0 }
    byDay.set(stamp, { ...current, trades: current.trades + 1 })
  }
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b))
}

export function PnlCalendarView() {
  const { status, data, error } = usePaperLive()
  const [capital, setCapital] = useState(346)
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

  return (
    <div className="flex flex-col gap-4" data-testid="pnl-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">PnL & Calendrier</h2>
        <p className="text-sm text-muted-foreground">
          Décomposition live uniquement à partir des champs publiés, et calendrier mensuel issu du jeu V7 vérifié.
        </p>
      </div>
      <LivePnlCard profileIds={profileIds} activeId={activeId} profile={profile} onProfileChange={setProfileId} />
      <V7ProfileSummary capital={capital} />
      <CalendarCard capital={capital} profile={profile} onCapitalChange={setCapital} />
    </div>
  )
}

function LivePnlCard({
  profileIds,
  activeId,
  profile,
  onProfileChange,
}: {
  profileIds: string[]
  activeId: string | null
  profile: LiveProfile | null
  onProfileChange: (id: string) => void
}) {
  const pnl = profile ? livePnlBreakdown(profile) : null
  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Décomposition PnL live</CardTitle>
        <CardDescription>
          Frais de référence {V7_META.feeRoundTripPct.toString().replace(".", ",")} % aller-retour MoonX. Les montants de frais et de funding ne sont affichés que s'ils sont publiés.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={activeId ?? ""}
          onValueChange={(value) => {
            if (value) onProfileChange(value)
          }}
          className="flex flex-wrap justify-start"
        >
          {profileIds.map((id) => (
            <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
              {id}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {!pnl ? (
          <Skeleton className="h-20 rounded-md" />
        ) : (
          <div className="grid gap-3 md:grid-cols-4" data-testid="pnl-breakdown">
            <Metric label="PnL brut" value={pnl.grossEur === null ? "non publié" : formatEuro(pnl.grossEur)} />
            <Metric label="Frais" value={pnl.feesEur === null ? "non publié" : formatEuro(pnl.feesEur)} />
            <Metric label="Funding" value={pnl.fundingEur === null ? "non publié" : formatEuro(pnl.fundingEur)} />
            <Metric label="PnL net" value={formatEuro(pnl.netEur)} className={pnlClass(pnl.netEur)} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function V7ProfileSummary({ capital }: { capital: number }) {
  const profileSummaries = useMemo(
    () =>
      V7_CHAMPION_IDS.map((id) => {
        const result = simulate({ championId: id, capital, period: "oos", feeStress: "1x" })
        const sl = SL_PORTFOLIO.find((row) => row.id === id)
        return {
          id,
          meanMonthly: result.meanMonthly,
          finalCapital: result.finalCapital,
          slOos: sl?.oos ?? null,
          slFull: sl?.full ?? null,
        }
      }),
    [capital],
  )

  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Synthèse V7 par profil</CardTitle>
        <CardDescription>
          Chiffres recalculés depuis les séries mensuelles vérifiées pour le capital sélectionné. Frais de référence {formatPctPlain(V7_META.feeRoundTripPct)} aller-retour.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4" data-testid="v7-profile-summary">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Profil</TableHead>
              <TableHead className="text-right">Rendement mensuel</TableHead>
              <TableHead className="text-right">Capital final OOS</TableHead>
              <TableHead className="text-right">SL OOS</TableHead>
              <TableHead className="text-right">SL 4,5 ans</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profileSummaries.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <div className="flex flex-col gap-0.5">
                    <span>{CHAMPION_LABELS[row.id]}</span>
                    <span className="num text-xs text-muted-foreground">{row.id}</span>
                  </div>
                </TableCell>
                <TableCell className="num text-right">{formatPctPlain(row.meanMonthly)}</TableCell>
                <TableCell className="num text-right">{formatEuro(row.finalCapital)}</TableCell>
                <TableCell className="num text-right">{row.slOos === null ? "—" : formatPctPlain(row.slOos, 1)}</TableCell>
                <TableCell className="num text-right">{row.slFull === null ? "—" : formatPctPlain(row.slFull, 1)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function CalendarCard({
  capital,
  profile,
  onCapitalChange,
}: {
  capital: number
  profile: LiveProfile | null
  onCapitalChange: (capital: number) => void
}) {
  const [mode, setMode] = useState<CalendarMode>("v7")
  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Calendrier</CardTitle>
        <CardDescription>Historique mensuel V7 ou journalier live, sans mois reconstitué hors série vérifiée.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={mode}
          onValueChange={(value) => {
            if (value === "v7" || value === "live") setMode(value)
          }}
        >
          <ToggleGroupItem value="v7" data-testid="calendar-mode-v7">
            Historique Mensuel V7
          </ToggleGroupItem>
          <ToggleGroupItem value="live" data-testid="calendar-mode-live">
            Journalier Live Paper
          </ToggleGroupItem>
        </ToggleGroup>
        {mode === "v7" ? (
          <V7MonthCalendar capital={capital} onCapitalChange={onCapitalChange} />
        ) : (
          <LiveDayCalendar profile={profile} />
        )}
      </CardContent>
    </Card>
  )
}

function V7MonthCalendar({
  capital,
  onCapitalChange,
}: {
  capital: number
  onCapitalChange: (capital: number) => void
}) {
  const [championId, setChampionId] = useState<ChampionId>("V7_MaxComp_E1_08_B")
  const [capitalDraft, setCapitalDraft] = useState(String(capital))
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const simulation = useMemo(
    () => simulate({ championId, capital, period: "oos", feeStress: "1x" }),
    [championId, capital],
  )

  function applyCapital(raw: string) {
    const next = parseCapital(raw)
    if (next === null || next < 100 || next > 125000) {
      setCapitalDraft(String(capital))
      return
    }
    onCapitalChange(next)
    setCapitalDraft(String(next))
  }

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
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
        <div className="flex flex-col gap-1">
          <Label htmlFor="calendar-capital">Capital</Label>
          <Input
            id="calendar-capital"
            className="num w-36"
            value={capitalDraft}
            onChange={(event) => setCapitalDraft(event.target.value)}
            onBlur={() => applyCapital(capitalDraft)}
            onKeyDown={(event) => {
              if (event.key === "Enter") applyCapital(capitalDraft)
            }}
          />
        </div>
      </div>
      <MonthGrid simulation={simulation} capital={capital} selectedMonth={selectedMonth} onSelect={setSelectedMonth} />
    </>
  )
}

function MonthGrid({
  simulation,
  capital,
  selectedMonth,
  onSelect,
}: {
  simulation: SimulationResult
  capital: number
  selectedMonth: string | null
  onSelect: (month: string) => void
}) {
  const selectedIndex = simulation.months.findIndex((month) => month.month === selectedMonth)
  const selected = selectedIndex >= 0 ? simulation.months[selectedIndex] : (simulation.months[0] ?? null)
  const previousEquity = selectedIndex > 0 ? (simulation.months[selectedIndex - 1]?.equity ?? capital) : capital
  const selectedPnlEur = selected ? selected.equity - previousEquity : 0

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="v7-month-grid">
        {simulation.months.map((month, index) => (
          <MonthCell
            key={month.month}
            month={month}
            startEquity={index === 0 ? capital : (simulation.months[index - 1]?.equity ?? capital)}
            selected={selected?.month === month.month}
            onSelect={onSelect}
          />
        ))}
      </div>
      {selected ? <MonthDetail month={selected} pnlEur={selectedPnlEur} /> : null}
    </>
  )
}

function MonthCell({
  month,
  startEquity,
  selected,
  onSelect,
}: {
  month: MonthRow
  startEquity: number
  selected: boolean
  onSelect: (month: string) => void
}) {
  const monthPnl = month.equity - startEquity
  return (
    <button
      type="button"
      data-testid={`month-${month.month}`}
      onClick={() => onSelect(month.month)}
      className={cn("rounded-md border border-border p-3 text-left", selected ? "bg-muted" : "bg-card")}
    >
      <div className="text-xs text-muted-foreground">{formatMonth(month.month)}</div>
      <div className={cn("num text-sm", pnlClass(month.monthlyPct))}>{formatPct(month.monthlyPct)}</div>
      <div className={cn("num text-xs", pnlClass(monthPnl))}>{formatEuro(monthPnl)}</div>
    </button>
  )
}

function MonthDetail({ month, pnlEur }: { month: MonthRow; pnlEur: number }) {
  return (
    <div className="rounded-md border border-border p-4" data-testid="month-detail">
      <div className="text-sm font-medium">{formatMonth(month.month)}</div>
      <div className="mt-2 grid gap-2 sm:grid-cols-4">
        <Metric label="Rendement" value={formatPct(month.monthlyPct)} className={pnlClass(month.monthlyPct)} />
        <Metric label="PnL du mois" value={formatEuro(pnlEur)} className={pnlClass(pnlEur)} />
        <Metric label="Equity de fin de mois" value={formatEuro(month.equity)} />
        <Metric label="Drawdown fin de mois" value={formatPct(month.drawdownPct)} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        La série mensuelle V7 publie le rendement net du mois. Elle ne sépare pas brut, frais et funding.
      </p>
    </div>
  )
}

function LiveDayCalendar({ profile }: { profile: LiveProfile | null }) {
  const liveDays = useMemo(() => (profile ? liveDaysFromProfile(profile) : []), [profile])
  if (liveDays.length === 0) {
    return (
      <Empty className="rounded-md border border-dashed border-border py-8">
        <EmptyHeader>
          <EmptyTitle>Aucun jour live</EmptyTitle>
          <EmptyDescription>Le flux ne publie encore aucune barre d'equity.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="live-day-grid">
      {liveDays.map(([day, item]) => (
        <div key={day} className="rounded-md border border-border p-3">
          <div className="num text-xs text-muted-foreground">{day}</div>
          <div className={cn("num text-sm", pnlClass(item.pnl))}>{formatEuro(item.pnl)}</div>
          <div className="num text-xs">{formatEuro(item.equity)}</div>
          <div className="text-xs text-muted-foreground">
            {item.trades} trade{item.trades > 1 ? "s" : ""} clos
          </div>
        </div>
      ))}
    </div>
  )
}

function Metric({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className={cn("num text-sm", className)}>{value}</div>
    </div>
  )
}
