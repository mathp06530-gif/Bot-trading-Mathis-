import { useEffect, useMemo, useState, type ReactNode } from "react"
import { PreferencesContext, type PreferencesValue } from "@/hooks/preferences-context"
import {
  applyTheme,
  readTheme,
  readWorkspaceMode,
  writeTheme,
  writeWorkspaceMode,
  type ThemeId,
  type WorkspaceMode,
} from "@/lib/preferences"

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readTheme())
  const [mode, setModeState] = useState<WorkspaceMode>(() => readWorkspaceMode())

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const value = useMemo<PreferencesValue>(
    () => ({
      theme,
      mode,
      setTheme: (next) => {
        writeTheme(next)
        setThemeState(next)
      },
      setMode: (next) => {
        writeWorkspaceMode(next)
        setModeState(next)
      },
    }),
    [theme, mode],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}
