import { usePreferences } from "@/hooks/preferences-context"
import { chartPalette, type ChartPalette } from "@/lib/chartTheme"

export function useChartTheme(): ChartPalette {
  const { theme } = usePreferences()
  return chartPalette(theme)
}
