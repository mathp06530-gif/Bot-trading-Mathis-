import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SL_ENGINES } from "@/data/profiles"
import { useChartTheme } from "@/hooks/useChartTheme"
import { formatEuro, formatMonth, formatPct, formatPctPlain } from "@/lib/format"
import type { EquityPoint, MonthRow } from "@/lib/simulation"
import type { ScaleId } from "@/data/profiles"

const compactNumber = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
})

type ChartPoint = EquityPoint & { monthLabel: string }

function EquityTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload: ChartPoint }>
}) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2 text-xs shadow-none">
      <div className="font-medium text-foreground">{point.month === "start" ? "Départ" : formatMonth(point.month)}</div>
      <div className="mt-1 flex flex-col gap-0.5 text-muted-foreground">
        <div>
          Equity <span className="num text-foreground">{formatEuro(point.equity)}</span>
        </div>
        <div>
          Mois{" "}
          <span className="num text-foreground">
            {point.monthlyPct === null ? "—" : formatPct(point.monthlyPct)}
          </span>
        </div>
        <div>
          Drawdown <span className="num text-foreground">{formatPct(point.drawdownPct)}</span>
        </div>
      </div>
    </div>
  )
}

export function EquityCurveChart({
  curve,
  scale,
}: {
  curve: EquityPoint[]
  scale: ScaleId
}) {
  const palette = useChartTheme()
  const data: ChartPoint[] = curve.map((point) => ({
    ...point,
    monthLabel: point.month === "start" ? "Départ" : formatMonth(point.month),
  }))

  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Courbe d'equity</CardTitle>
        <CardDescription>
          Série mensuelle vérifiée, juillet 2024 – décembre 2026. Échelle {scale === "log" ? "logarithmique" : "linéaire"}.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="h-[280px] w-full" data-testid="equity-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 40, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={palette.grid} vertical={false} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: palette.tick, fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={{ stroke: palette.axis }}
                interval={2}
              />
              <YAxis
                scale={scale === "log" ? "log" : "linear"}
                domain={scale === "log" ? ["auto", "auto"] : [0, "auto"]}
                tick={{ fill: palette.tick, fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(value: number) => compactNumber.format(value)}
              />
              <Tooltip content={<EquityTooltip />} />
              <Line
                type="monotone"
                dataKey="equity"
                stroke={palette.equity}
                strokeWidth={1.75}
                dot={false}
                activeDot={{ r: 3, fill: palette.equity, stroke: palette.markerStroke, strokeWidth: 1 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export function DrawdownChart({ curve }: { curve: EquityPoint[] }) {
  const palette = useChartTheme()
  const data: ChartPoint[] = curve.map((point) => ({
    ...point,
    monthLabel: point.month === "start" ? "Départ" : formatMonth(point.month),
  }))

  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Drawdown de fin de mois</CardTitle>
        <CardDescription>
          Synchronisé avec la courbe d'equity. Le Max Drawdown du bandeau reste le drawdown intra-barre vérifié.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="h-[180px] w-full" data-testid="drawdown-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 40, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={palette.grid} vertical={false} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: palette.tick, fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={{ stroke: palette.axis }}
                interval={2}
              />
              <YAxis
                tick={{ fill: palette.tick, fontSize: 11, fontFamily: "JetBrains Mono" }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(value: number) => `${value.toFixed(0)} %`}
              />
              <Tooltip content={<EquityTooltip />} />
              <Line
                type="monotone"
                dataKey="drawdownPct"
                stroke={palette.negative}
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export function MonthlyBars({ months }: { months: MonthRow[] }) {
  const palette = useChartTheme()
  const data = months.map((row) => ({
    ...row,
    monthLabel: formatMonth(row.month),
  }))

  return (
    <div className="h-[220px] w-full" data-testid="monthly-bars">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={palette.grid} vertical={false} />
          <XAxis
            dataKey="monthLabel"
            tick={{ fill: palette.tick, fontSize: 10, fontFamily: "JetBrains Mono" }}
            tickLine={false}
            axisLine={{ stroke: palette.axis }}
            interval={1}
          />
          <YAxis
            tick={{ fill: palette.tick, fontSize: 11, fontFamily: "JetBrains Mono" }}
            tickLine={false}
            axisLine={false}
            width={56}
            tickFormatter={(value: number) => `${value.toFixed(0)} %`}
          />
          <Tooltip
            cursor={{ fill: palette.cursor }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as (MonthRow & { monthLabel: string }) | undefined
              if (!active || !point) return null
              return (
                <div className="rounded-md border border-border bg-card px-3 py-2 text-xs">
                  <div className="font-medium">{point.monthLabel}</div>
                  <div className="num mt-1">{formatPct(point.monthlyPct)}</div>
                </div>
              )
            }}
          />
          <Bar dataKey="monthlyPct" isAnimationActive={false} radius={[2, 2, 0, 0]}>
            {data.map((row) => (
              <Cell key={row.month} fill={row.monthlyPct >= 0 ? palette.positive : palette.negative} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

const SL_RATE_DATA = SL_ENGINES.map((engine) => ({
  engine: engine.id,
  oos: engine.oos,
  full: engine.full,
}))

function DriftTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ payload?: { equity?: number; baseline?: number } }>
  label?: string
}) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2 text-xs shadow-none">
      <div className="font-medium text-foreground">{label}</div>
      <div className="mt-1 flex flex-col gap-0.5 text-muted-foreground">
        <div>
          Equity live{" "}
          <span className="num text-foreground">
            {typeof point.equity === "number" && Number.isFinite(point.equity) ? formatEuro(point.equity) : "—"}
          </span>
        </div>
        <div>
          Capital de départ{" "}
          <span className="num text-foreground">
            {typeof point.baseline === "number" && Number.isFinite(point.baseline) ? formatEuro(point.baseline) : "—"}
          </span>
        </div>
      </div>
    </div>
  )
}

export function DriftChart({ points }: { points: { label: string; equity: number; baseline: number }[] }) {
  const palette = useChartTheme()
  const values = points.flatMap((point) => [point.equity, point.baseline])
  const min = values.length > 0 ? Math.min(...values) : 0
  const max = values.length > 0 ? Math.max(...values) : 0
  const pad = Math.max(1, (max - min) * 0.08 || Math.abs(min) * 0.02)
  const showDots = points.length <= 2
  const baseline = points[0]?.baseline
  const singlePoint = points.length < 2

  return (
    <div className="h-64 w-full" data-testid="drift-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 16, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid stroke={palette.grid} />
          <XAxis dataKey="label" tick={{ fill: palette.tick, fontSize: 11 }} />
          <YAxis
            domain={[min - pad, max + pad]}
            tick={{ fill: palette.tick, fontSize: 11 }}
            tickFormatter={(value) => formatEuro(Number(value))}
            width={88}
          />
          <Tooltip content={<DriftTooltip />} allowEscapeViewBox={{ x: true, y: true }} />
          <Legend wrapperStyle={{ color: palette.tick }} />
          {singlePoint && typeof baseline === "number" && Number.isFinite(baseline) ? (
            <ReferenceLine
              y={baseline}
              stroke={palette.baseline}
              strokeDasharray="4 4"
              strokeWidth={1.25}
              ifOverflow="extendDomain"
              label={{
                value: "Capital de départ",
                position: "insideTopRight",
                fill: palette.muted,
                fontSize: 11,
              }}
            />
          ) : null}
          <Line
            type="monotone"
            dataKey="equity"
            name="Equity live"
            stroke={palette.ink}
            dot={showDots ? { r: 5, fill: palette.ink, stroke: palette.markerStroke, strokeWidth: 2 } : false}
            activeDot={{ r: 6, fill: palette.ink, stroke: palette.markerStroke, strokeWidth: 2 }}
            strokeWidth={1.75}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="baseline"
            name="Capital de départ"
            stroke={palette.baseline}
            hide={singlePoint}
            dot={showDots ? { r: 3, fill: palette.baseline, stroke: palette.markerStroke, strokeWidth: 1 } : false}
            strokeWidth={1.25}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SlRateChart() {
  const palette = useChartTheme()
  return (
    <div className="h-72 w-full" data-testid="sl-rate-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={SL_RATE_DATA} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid stroke={palette.grid} horizontal={false} />
          <XAxis type="number" tick={{ fill: palette.tick, fontSize: 11 }} tickFormatter={(value) => `${value} %`} />
          <YAxis type="category" dataKey="engine" width={48} tick={{ fill: palette.tick, fontSize: 11 }} />
          <Tooltip
            formatter={(value) => formatPctPlain(Number(value), 1)}
            contentStyle={{
              background: palette.candleBg,
              border: `1px solid ${palette.grid}`,
              color: palette.ink,
              borderRadius: 6,
            }}
            labelStyle={{ color: palette.ink }}
            itemStyle={{ color: palette.tick }}
          />
          <Legend wrapperStyle={{ color: palette.tick }} />
          <Bar dataKey="oos" name="OOS" fill={palette.ink} radius={[0, 2, 2, 0]} />
          <Bar dataKey="full" name="4,5 ans" fill={palette.equity} radius={[0, 2, 2, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MaeMfeChart({
  rows,
}: {
  rows: Array<{ id: string; symbol: string; mae: number | null; mfe: number | null }>
}) {
  const palette = useChartTheme()
  const data = rows.flatMap((row) => {
    if (row.mae === null && row.mfe === null) return []
    return [
      {
        id: row.id,
        symbol: row.symbol,
        mae: row.mae === null ? 0 : Math.abs(row.mae),
        mfe: row.mfe === null ? 0 : Math.abs(row.mfe),
      },
    ]
  })
  if (data.length === 0) return null

  return (
    <div className="h-64 w-full" data-testid="mae-mfe-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={palette.grid} vertical={false} />
          <XAxis dataKey="symbol" tick={{ fill: palette.tick, fontSize: 11 }} />
          <YAxis tick={{ fill: palette.tick, fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              background: palette.candleBg,
              border: `1px solid ${palette.grid}`,
              color: palette.ink,
              borderRadius: 6,
            }}
            labelStyle={{ color: palette.ink }}
            itemStyle={{ color: palette.tick }}
          />
          <Legend wrapperStyle={{ color: palette.tick }} />
          <Bar dataKey="mae" name="MAE" fill={palette.negative} radius={[2, 2, 0, 0]} />
          <Bar dataKey="mfe" name="MFE" fill={palette.positive} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
