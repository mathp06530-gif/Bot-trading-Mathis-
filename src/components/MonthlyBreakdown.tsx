import { lazy, Suspense, useMemo, useState } from "react"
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
import type { ChampionId } from "@/data/profiles"
import { formatEuro, formatMonth, formatPct, pnlClass } from "@/lib/format"
import type { SimulationResult } from "@/lib/simulation"
import { cn } from "@/lib/utils"

const MonthlyBars = lazy(() =>
  import("@/components/PerformanceCharts").then((mod) => ({ default: mod.MonthlyBars })),
)

export function MonthlyBreakdown({
  result,
  championId,
  showSubperiods,
}: {
  result: SimulationResult
  championId: ChampionId
  showSubperiods: boolean
}) {
  const [sortKey, setSortKey] = useState<"month" | "return">("month")
  const sortedMonths = useMemo(() => {
    const rows = [...result.months]
    if (sortKey === "return") rows.sort((a, b) => b.monthlyPct - a.monthlyPct)
    return rows
  }, [result.months, sortKey])

  return (
    <>
      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-1">
              <CardTitle>Détail mois par mois</CardTitle>
              <CardDescription>
                Rendements mensuels exacts de la série{" "}
                {result.seriesKey === "m125" ? "125 000 € RealLiq" : "retail 246 €"}.
              </CardDescription>
            </div>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={sortKey}
              onValueChange={(value) => {
                if (value === "month" || value === "return") setSortKey(value)
              }}
            >
              <ToggleGroupItem value="month">Chronologique</ToggleGroupItem>
              <ToggleGroupItem value="return">Par rendement</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-4">
          <Suspense fallback={<Skeleton className="h-[220px] rounded-md" />}>
            <MonthlyBars months={result.months} />
          </Suspense>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mois</TableHead>
                <TableHead className="text-right">Rendement</TableHead>
                <TableHead className="text-right">Equity</TableHead>
                <TableHead className="text-right">Drawdown fin de mois</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedMonths.map((row) => (
                <TableRow key={row.month}>
                  <TableCell className="num">{formatMonth(row.month)}</TableCell>
                  <TableCell className={cn("num text-right", pnlClass(row.monthlyPct))}>
                    {formatPct(row.monthlyPct)}
                  </TableCell>
                  <TableCell className="num text-right">{formatEuro(row.equity)}</TableCell>
                  <TableCell className="num text-right text-negative">{formatPct(row.drawdownPct)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {showSubperiods ? <SubperiodTable result={result} championId={championId} /> : null}
    </>
  )
}

function SubperiodTable({
  result,
  championId,
}: {
  result: SimulationResult
  championId: ChampionId
}) {
  const rows = [
    ["IS 2022 H2 – 2024 H1", result.subperiod.IS_22H2_24H1_ret, result.subperiod.IS_22H2_24H1_dd],
    ["2024 H2", result.subperiod["2024-H2_ret"], result.subperiod["2024-H2_dd"]],
    ["2025 H1", result.subperiod["2025-H1_ret"], result.subperiod["2025-H1_dd"]],
    ["2025 H2", result.subperiod["2025-H2_ret"], result.subperiod["2025-H2_dd"]],
    ["2026 H1", result.subperiod["2026-H1_ret"], result.subperiod["2026-H1_dd"]],
    ["2026 H2", result.subperiod["2026-H2_ret"], result.subperiod["2026-H2_dd"]],
  ] as const

  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Sous-périodes vérifiées</CardTitle>
        <CardDescription>
          Rendements et drawdowns publiés pour {championId}. La sous-période IS couvre le second semestre 2022 jusqu'au premier semestre 2024.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fenêtre</TableHead>
              <TableHead className="text-right">Rendement publié</TableHead>
              <TableHead className="text-right">Drawdown publié</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(([label, ret, dd]) => (
              <TableRow key={label}>
                <TableCell>{label}</TableCell>
                <TableCell className={cn("num text-right", pnlClass(ret))}>{formatPct(ret)}</TableCell>
                <TableCell className="num text-right text-negative">{formatPct(dd)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
