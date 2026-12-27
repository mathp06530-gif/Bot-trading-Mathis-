import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"
import { PreferencesProvider } from "@/hooks/usePreferences"
import { applyTheme, readTheme } from "@/lib/preferences"

applyTheme(readTheme())

const root = document.getElementById("root")
if (!root) {
  throw new Error("Élément racine introuvable")
}

createRoot(root).render(
  <StrictMode>
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  </StrictMode>,
)
