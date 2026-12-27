import type { ThemeId } from "@/lib/preferences"

export type ChartPalette = {
  grid: string
  axis: string
  tick: string
  equity: string
  ink: string
  muted: string
  baseline: string
  positive: string
  negative: string
  cursor: string
  markerStroke: string
  candleBg: string
  crosshair: string
  crosshairLabel: string
  allocation: string[]
}

export const LIGHT_CHART: ChartPalette = {
  grid: "#E2E8F0",
  axis: "#E2E8F0",
  tick: "#475569",
  equity: "#2563EB",
  ink: "#0F172A",
  muted: "#64748B",
  baseline: "#94A3B8",
  positive: "#059669",
  negative: "#DC2626",
  cursor: "#F1F5F9",
  markerStroke: "#FFFFFF",
  candleBg: "#FFFFFF",
  crosshair: "#94A3B8",
  crosshairLabel: "#0F172A",
  allocation: ["#0F172A", "#2563EB", "#475569", "#059669", "#94A3B8"],
}

export const DARK_CHART: ChartPalette = {
  grid: "#242832",
  axis: "#242832",
  tick: "#9AA1B2",
  equity: "#8BA4C7",
  ink: "#F2F4F8",
  muted: "#9AA1B2",
  baseline: "#687082",
  positive: "#22C55E",
  negative: "#EF4444",
  cursor: "#1B1E25",
  markerStroke: "#14161B",
  candleBg: "#14161B",
  crosshair: "#687082",
  crosshairLabel: "#1B1E25",
  allocation: ["#F2F4F8", "#8BA4C7", "#9AA1B2", "#22C55E", "#687082"],
}

export function chartPalette(theme: ThemeId): ChartPalette {
  switch (theme) {
    case "light":
      return LIGHT_CHART
    case "dark":
      return DARK_CHART
    default: {
      const exhaustive: never = theme
      return exhaustive
    }
  }
}
