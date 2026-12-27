import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatEuro, formatNumber, formatPct, pnlClass } from "@/lib/format"
import type { SimulationResult } from "@/lib/simulation"

type KpiStripProps = {
  result: SimulationResult
  feeStress: "1x" | "2x" | "3x"
}

export function KpiStrip({ result, feeStress }: KpiStripProps) {
  const mean = feeStress === "1x" ? result.meanMonthly : result.feeMeanMonthly
  const items = [
    {
      id: "final",
      label: "Capital final",
      value: formatEuro(result.finalCapital),
      tone: "text-foreground",
    },
    {
      id: "mean",
      label: feeStress === "1x" ? "Rendement moyen" : `Rendement moyen ${feeStress}`,
      value: formatPct(mean),
      tone: pnlClass(mean),
    },
    {
      id: "median",
      label: "Médiane",
      value: formatPct(result.medianMonthly),
      tone: pnlClass(result.medianMonthly),
    },
    {
      id: "p25",
      label: "P25",
      value: formatPct(result.p25Monthly),
      tone: pnlClass(result.p25Monthly),
    },
    {
      id: "green",
      label: "Mois verts",
      value: `${result.greenMonths}/${result.monthCount}`,
      tone: "text-foreground",
    },
    {
      id: "dd",
      label: "Max Drawdown",
      value: formatPct(result.maxDrawdown),
      tone: "text-negative",
    },
    {
      id: "calmar",
      label: "Calmar",
      value: formatNumber(result.calmar),
      tone: "text-foreground",
    },
    {
      id: "liqs",
      label: "Liquidations",
      value: String(result.liquidations),
      tone: "text-foreground",
    },
  ]

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-4" data-testid="kpi-strip">
      {items.map((item) => (
        <Card key={item.id} size="sm" className="rounded-md py-3 ring-border">
          <CardContent className="flex flex-col gap-1 px-3">
            <div className="text-xs font-medium tracking-wide whitespace-nowrap text-muted-foreground uppercase">
              {item.label}
            </div>
            <div className={cn("num text-sm font-medium", item.tone)} data-testid={`kpi-${item.id}`}>
              {item.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
