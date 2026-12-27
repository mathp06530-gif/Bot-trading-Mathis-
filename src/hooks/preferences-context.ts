import { createContext, useContext } from "react"
import type { ThemeId, WorkspaceMode } from "@/lib/preferences"

export type PreferencesValue = {
  theme: ThemeId
  mode: WorkspaceMode
  setTheme: (theme: ThemeId) => void
  setMode: (mode: WorkspaceMode) => void
}

export const PreferencesContext = createContext<PreferencesValue | null>(null)

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext)
  if (!value) {
    throw new Error("PreferencesProvider manquant")
  }
  return value
}
