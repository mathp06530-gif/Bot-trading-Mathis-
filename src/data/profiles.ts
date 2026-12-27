export const V7_CHAMPION_IDS = [
  "V7_MaxComp_E1_08_B",
  "V7_HighAlpha_E1_08_All_B",
  "V7_SF8_SplitH75_25_B",
  "V7_HighAlpha_E1_08_B",
] as const

export type ChampionId = (typeof V7_CHAMPION_IDS)[number]

export const CHAMPION_LABELS: Record<ChampionId, string> = {
  V7_MaxComp_E1_08_B: "Gain maximal",
  V7_HighAlpha_E1_08_All_B: "Pareto rendement / risque",
  V7_SF8_SplitH75_25_B: "Calmar, 8 moteurs",
  V7_HighAlpha_E1_08_B: "Champion 4,5 ans à 125 000 €",
}

export const CAPITAL_PRESETS = [100, 246, 346, 1000, 10000, 125000] as const

export type PeriodId = "oos" | "full"
export type FeeStressId = "1x" | "2x" | "3x"
export type ScaleId = "linear" | "log"
export type LiquidityTier = "retail" | "realliq"

export const SL_PORTFOLIO = [
  {
    id: "V7_SF8_SplitH75_25_B",
    oos: 25.2,
    full: 24.1,
  },
  {
    id: "V7_HighAlpha_E1_08_All_B",
    oos: 23.7,
    full: 22.5,
  },
  {
    id: "V7_MaxComp_E1_08_B",
    oos: 23.9,
    full: 22.3,
  },
  {
    id: "V7_HighAlpha_E1_08_B",
    oos: 23.9,
    full: 22.7,
  },
] as const

export const SL_ENGINES = [
  { id: "H75", oos: 46.1, full: 54.7, note: "Stop-loss moteur" },
  { id: "BC", oos: 43.0, full: 38.8, note: "Stop-loss moteur" },
  { id: "V4", oos: 38.1, full: 51.0, note: "Stop-loss moteur" },
  { id: "VRP", oos: 21.5, full: 26.5, note: "Stop-loss moteur" },
  { id: "Casc", oos: 6.3, full: 8.0, note: "Stop-loss moteur" },
  { id: "NL", oos: 0.0, full: 0.0, note: "Sortie signal / temps uniquement" },
  { id: "E4", oos: 0.0, full: 0.0, note: "Sortie signal / temps uniquement" },
  { id: "E1", oos: 0.0, full: 0.0, note: "Sortie signal / temps uniquement" },
] as const
