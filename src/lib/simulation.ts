import {
  V7_META,
  V7_MONTHLY,
  V7_ROWS,
  V7_SUBPERIODS,
  type MonthlySeries,
  type V7Row,
  type V7Subperiod,
} from "@/data/v7VerifiedData"
import {
  type ChampionId,
  type FeeStressId,
  type LiquidityTier,
  type PeriodId,
} from "@/data/profiles"

export type EquityPoint = {
  month: string
  label: string
  equity: number
  monthlyPct: number | null
  drawdownPct: number
}

export type MonthRow = {
  month: string
  monthlyPct: number
  equity: number
  drawdownPct: number
}

export type SimulationResult = {
  row: V7Row
  subperiod: V7Subperiod
  tier: LiquidityTier
  seriesKey: "m246" | "m125"
  months: MonthRow[]
  curve: EquityPoint[]
  finalCapital: number
  meanMonthly: number
  medianMonthly: number
  p25Monthly: number
  greenMonths: number
  monthCount: number
  maxDrawdown: number
  monthEndMaxDrawdown: number
  calmar: number
  liquidations: number
  publishedFinal: boolean
  feeMeanMonthly: number
}

function rowFor(id: ChampionId): V7Row {
  const row = V7_ROWS.find((item) => item.config === id)
  if (!row) {
    throw new Error(`Profil vérifié introuvable: ${id}`)
  }
  return row
}

function subperiodFor(id: ChampionId): V7Subperiod {
  const row = V7_SUBPERIODS.find((item) => item.config === id)
  if (!row) {
    throw new Error(`Sous-périodes introuvables: ${id}`)
  }
  return row
}

const RETAIL_CAPITAL_MAX_EUR = 10_000

export function liquidityTier(capital: number): LiquidityTier {
  return capital > RETAIL_CAPITAL_MAX_EUR ? "realliq" : "retail"
}

function seriesFor(id: ChampionId, tier: LiquidityTier): MonthlySeries {
  const book = V7_MONTHLY[id]
  if (!book) {
    throw new Error(`Série mensuelle introuvable: ${id}`)
  }
  return tier === "realliq" ? book.m125 : book.m246
}

function sortedMonths(series: MonthlySeries): Array<[string, number]> {
  return Object.entries(series).sort(([a], [b]) => a.localeCompare(b))
}

function percentileLinear(values: number[], percentile: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  if (sorted.length === 0) return Number.NaN
  const index = (sorted.length - 1) * percentile
  const low = Math.floor(index)
  const high = Math.ceil(index)
  const lowValue = sorted[low]
  const highValue = sorted[high]
  if (lowValue === undefined || highValue === undefined) return Number.NaN
  if (low === high) return lowValue
  const weight = index - low
  return lowValue * (1 - weight) + highValue * weight
}

function median(values: number[]): number {
  return percentileLinear(values, 0.5)
}

function geometricMean(values: number[]): number {
  if (values.length === 0) return Number.NaN
  let product = 1
  for (const value of values) {
    product *= 1 + value / 100
  }
  return (product ** (1 / values.length) - 1) * 100
}

function publishedOosFinal(row: V7Row, capital: number, tier: LiquidityTier): number | null {
  if (tier === "retail" && capital === V7_META.retailBaseEur) return row.oos_246
  if (tier === "realliq" && capital === V7_META.realLiqBaseEur) return row.oos_125M * 1_000_000
  return null
}

function publishedFullFinal(row: V7Row, capital: number, tier: LiquidityTier): number {
  if (tier === "realliq") {
    return row.f45_125M * 1_000_000 * (capital / V7_META.realLiqBaseEur)
  }
  return row.f45_246 * (capital / V7_META.retailBaseEur)
}

export function simulate(options: {
  championId: ChampionId
  capital: number
  period: PeriodId
  feeStress: FeeStressId
}): SimulationResult {
  const row = rowFor(options.championId)
  const subperiod = subperiodFor(options.championId)
  const tier = liquidityTier(options.capital)
  const series = seriesFor(options.championId, tier)
  const entries = sortedMonths(series)
  const returns = entries.map(([, value]) => value)

  let equity = options.capital
  let peak = options.capital
  let monthEndMaxDrawdown = 0
  const curve: EquityPoint[] = [
    {
      month: "start",
      label: "Départ",
      equity,
      monthlyPct: null,
      drawdownPct: 0,
    },
  ]
  const months: MonthRow[] = []

  for (const [month, monthlyPct] of entries) {
    equity *= 1 + monthlyPct / 100
    peak = Math.max(peak, equity)
    const drawdownPct = peak === 0 ? 0 : (equity / peak - 1) * 100
    monthEndMaxDrawdown = Math.min(monthEndMaxDrawdown, drawdownPct)
    curve.push({
      month,
      label: month,
      equity,
      monthlyPct,
      drawdownPct,
    })
    months.push({
      month,
      monthlyPct,
      equity,
      drawdownPct,
    })
  }

  const publishedFinal =
    options.period === "oos"
      ? publishedOosFinal(row, options.capital, tier)
      : options.capital === V7_META.retailBaseEur || options.capital === V7_META.realLiqBaseEur
        ? publishedFullFinal(row, options.capital, tier)
        : null

  const compoundedFinal = curve[curve.length - 1]?.equity ?? options.capital
  const finalCapital =
    options.period === "full"
      ? publishedFullFinal(row, options.capital, tier)
      : (publishedFinal ?? compoundedFinal)

  const usePublishedHeadline = tier === "realliq"
  const meanMonthly = usePublishedHeadline ? row.geo_mo : geometricMean(returns)
  const medianMonthly = usePublishedHeadline ? row.med_mo : median(returns)
  const p25Monthly = usePublishedHeadline ? row.p25_mo : percentileLinear(returns, 0.25)
  const greenFromSeries = returns.filter((value) => value > 0).length
  const greenMonths = usePublishedHeadline
    ? Number(row.green.split("/")[0])
    : greenFromSeries
  const monthCount = usePublishedHeadline
    ? Number(row.green.split("/")[1])
    : returns.length

  const maxDrawdown =
    options.period === "oos"
      ? tier === "realliq"
        ? row.dd_oos
        : row.dd_oos_246
      : tier === "realliq"
        ? row.dd_45
        : row.dd_45_246

  const feeMeanMonthly =
    options.feeStress === "2x" ? row.geo_2x : options.feeStress === "3x" ? row.geo_3x : meanMonthly

  return {
    row,
    subperiod,
    tier,
    seriesKey: tier === "realliq" ? "m125" : "m246",
    months,
    curve,
    finalCapital,
    meanMonthly,
    medianMonthly,
    p25Monthly,
    greenMonths,
    monthCount,
    maxDrawdown,
    monthEndMaxDrawdown,
    calmar: row.calmar,
    liquidations: row.liqs,
    publishedFinal: publishedFinal !== null || options.period === "full",
    feeMeanMonthly,
  }
}

export function championRows(): V7Row[] {
  return V7_ROWS.filter((row) => row.family === "V7_Final")
}
