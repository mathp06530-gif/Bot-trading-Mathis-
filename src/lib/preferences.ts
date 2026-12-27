export type ThemeId = "light" | "dark"
export type WorkspaceMode = "essentiel" | "expert"

export const THEME_STORAGE_KEY = "sf-theme"
export const WORKSPACE_STORAGE_KEY = "sf-workspace"

export function readTheme(): ThemeId {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light"
  } catch {
    return "light"
  }
}

export function readWorkspaceMode(): WorkspaceMode {
  try {
    return localStorage.getItem(WORKSPACE_STORAGE_KEY) === "expert" ? "expert" : "essentiel"
  } catch {
    return "essentiel"
  }
}

export function applyTheme(theme: ThemeId) {
  const root = document.documentElement
  root.classList.toggle("dark", theme === "dark")
  root.dataset.theme = theme
  root.style.colorScheme = theme
  const themeColor = document.querySelector('meta[name="theme-color"]')
  if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#0D0E11" : "#FFFFFF")
}

export function writeTheme(theme: ThemeId) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Persistence is optional; the in-memory theme still applies.
  }
  applyTheme(theme)
}

export function writeWorkspaceMode(mode: WorkspaceMode) {
  try {
    localStorage.setItem(WORKSPACE_STORAGE_KEY, mode)
  } catch {
    // Persistence is optional; the in-memory mode still applies.
  }
}
