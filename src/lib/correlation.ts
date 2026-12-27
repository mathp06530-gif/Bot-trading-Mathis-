import { V7_CHAMPION_IDS, type ChampionId } from "@/data/profiles"
import { V7_MONTHLY } from "@/data/v7VerifiedData"

export type CorrelationMatrix = {
  ids: ChampionId[]
  months: string[]
  values: number[][]
}

function pearson(a: number[], b: number[]): number | null {
  if (a.length !== b.length || a.length < 2) return null
  const n = a.length
  const meanA = a.reduce((sum, value) => sum + value, 0) / n
  const meanB = b.reduce((sum, value) => sum + value, 0) / n
  let num = 0
  let denA = 0
  let denB = 0
  for (let i = 0; i < n; i += 1) {
    const da = (a[i] ?? 0) - meanA
    const db = (b[i] ?? 0) - meanB
    num += da * db
    denA += da * da
    denB += db * db
  }
  const den = Math.sqrt(denA * denB)
  if (den === 0) return null
  return num / den
}

export function championMonthlyCorrelation(seriesKey: "m246" | "m125" = "m246"): CorrelationMatrix {
  const ids = [...V7_CHAMPION_IDS]
  const monthSets = ids.map((id) => Object.keys(V7_MONTHLY[id]?.[seriesKey] ?? {}))
  const months = (monthSets[0] ?? [])
    .filter((month) => monthSets.every((set) => set.includes(month)))
    .sort((a, b) => a.localeCompare(b))

  const series = ids.map((id) => months.map((month) => V7_MONTHLY[id]?.[seriesKey]?.[month] ?? Number.NaN))
  const values = series.map((left) =>
    series.map((right) => {
      const corr = pearson(left, right)
      return corr ?? Number.NaN
    }),
  )
  return { ids, months, values }
}
