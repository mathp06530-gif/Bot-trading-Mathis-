import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(root, "..")
const jsonPath = "/home/ubuntu/.cursor/projects/agent/uploads/v7_finalists_results_f3e7.json"
const monthlyCsvPath = "/home/ubuntu/.cursor/projects/agent/uploads/v7_2026_monthly_67d3.csv"
const resultsCsvPath = "/home/ubuntu/.cursor/projects/agent/uploads/v7_finalists_results_eedc.csv"

const payload = JSON.parse(fs.readFileSync(jsonPath, "utf8"))
const monthlyCsv = fs.readFileSync(monthlyCsvPath, "utf8")
const resultsCsv = fs.readFileSync(resultsCsvPath, "utf8")

const outDir = path.join(repo, "src/data")
fs.mkdirSync(outDir, { recursive: true })
fs.mkdirSync(path.join(outDir, "source"), { recursive: true })
fs.copyFileSync(jsonPath, path.join(outDir, "source/v7_finalists_results.json"))
fs.copyFileSync(monthlyCsvPath, path.join(outDir, "source/v7_2026_monthly.csv"))
fs.copyFileSync(resultsCsvPath, path.join(outDir, "source/v7_finalists_results.csv"))

const file = `/* eslint-disable */
/**
 * Verified V7 backtest figures.
 * Source files: v7_finalists_results.json, v7_2026_monthly.csv, v7_finalists_results.csv
 * Window: 100% real 4H Binance USD-M data, 2022-07-01 to 2026-12-18.
 * Do not edit these numbers by hand.
 */

export type V7Row = {
  config: string
  family: string
  desc: string
  liqs: number
  oos_246: number
  f45_246: number
  oos_125M: number
  f45_125M: number
  geo_mo: number
  med_mo: number
  p25_mo: number
  green: string
  dd_oos: number
  dd_45: number
  dd_oos_246: number
  dd_45_246: number
  calmar: number
  geo_2x: number
  geo_3x: number
  s26_125_r: number
  s26_125_dd: number
  s26_246_r: number
  s26_246_dd: number
}

export type V7Subperiod = {
  config: string
  IS_22H2_24H1_ret: number
  IS_22H2_24H1_dd: number
  "2024-H2_ret": number
  "2024-H2_dd": number
  "2025-H1_ret": number
  "2025-H1_dd": number
  "2025-H2_ret": number
  "2025-H2_dd": number
  "2026-H1_ret": number
  "2026-H1_dd": number
  "2026-H2_ret": number
  "2026-H2_dd": number
}

export type MonthlySeries = Record<string, number>

export type V7MonthlyBook = Record<string, { m125: MonthlySeries; m246: MonthlySeries }>

export const V7_ROWS: V7Row[] = ${JSON.stringify(payload.rows, null, 2)}

export const V7_SUBPERIODS: V7Subperiod[] = ${JSON.stringify(payload.subperiods, null, 2)}

export const V7_MONTHLY: V7MonthlyBook = ${JSON.stringify(payload.monthly, null, 2)}

export const V7_2026_MONTHLY_CSV = ${JSON.stringify(monthlyCsv)}

export const V7_RESULTS_CSV = ${JSON.stringify(resultsCsv)}

export const V7_META = {
  source: "Binance USD-M 4H",
  rangeStart: "2022-07-01",
  rangeEnd: "2026-12-18",
  monthlyStart: "2024-07",
  monthlyEnd: "2026-12",
  monthlyCount: 30,
  retailBaseEur: 246,
  realLiqBaseEur: 125000,
  feeRoundTripPct: 0.14,
  liquidations: 0,
} as const
`

fs.writeFileSync(path.join(outDir, "v7VerifiedData.ts"), file)
console.log("wrote", path.join(outDir, "v7VerifiedData.ts"))
