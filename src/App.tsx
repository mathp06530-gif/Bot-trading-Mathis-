import { lazy, Suspense, useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { AlertsExport } from "@/components/AlertsExport"
import { ComparatorView } from "@/components/ComparatorView"
import { ParisClock } from "@/components/ParisClock"
import { LogoMark } from "@/components/LogoMark"
import { SimulatorView } from "@/components/SimulatorView"
import { usePreferences } from "@/hooks/preferences-context"
import { usePaperLive } from "@/hooks/usePaperLive"
import { cn } from "@/lib/utils"

const DirectView = lazy(() => import("@/components/DirectView").then((module) => ({ default: module.DirectView })))
const HistoryView = lazy(() => import("@/components/HistoryView").then((module) => ({ default: module.HistoryView })))
const LiveView = lazy(() => import("@/components/LiveView").then((module) => ({ default: module.LiveView })))
const OverviewView = lazy(() => import("@/components/OverviewView").then((module) => ({ default: module.OverviewView })))
const RiskView = lazy(() => import("@/components/RiskView").then((module) => ({ default: module.RiskView })))
const PnlCalendarView = lazy(() =>
  import("@/components/PnlCalendarView").then((module) => ({ default: module.PnlCalendarView })),
)
const RadarView = lazy(() => import("@/components/RadarView").then((module) => ({ default: module.RadarView })))

const ESSENTIAL_TABS = ["direct", "simulateur", "historique"] as const
const EXPERT_TABS = [
  "direct",
  "simulateur",
  "historique",
  "overview",
  "live",
  "comparateur",
  "risk",
  "pnl",
  "radar",
] as const

type AppTab = (typeof EXPERT_TABS)[number]

function isAppTab(value: string): value is AppTab {
  return (EXPERT_TABS as readonly string[]).includes(value)
}

function isEssentialTab(value: AppTab): boolean {
  return (ESSENTIAL_TABS as readonly string[]).includes(value)
}

function tabLabel(tab: AppTab): string {
  switch (tab) {
    case "direct":
      return "Direct"
    case "simulateur":
      return "Simulateur"
    case "historique":
      return "Historique / Trades"
    case "overview":
      return "Live vs Backtest Drift"
    case "live":
      return "Live 4H"
    case "comparateur":
      return "Comparateur"
    case "risk":
      return "SL, MAE/MFE & Corrélation"
    case "pnl":
      return "PnL & Calendrier"
    case "radar":
      return "Radar Perps"
    default: {
      const exhaustive: never = tab
      return exhaustive
    }
  }
}

function tabTestId(tab: AppTab): string {
  switch (tab) {
    case "direct":
      return "tab-direct"
    case "simulateur":
      return "tab-simulateur"
    case "historique":
      return "tab-historique"
    case "overview":
      return "tab-overview"
    case "live":
      return "tab-live"
    case "comparateur":
      return "tab-comparateur"
    case "risk":
      return "tab-risk"
    case "pnl":
      return "tab-pnl"
    case "radar":
      return "tab-radar"
    default: {
      const exhaustive: never = tab
      return exhaustive
    }
  }
}

export default function App() {
  const { theme, mode, setTheme, setMode } = usePreferences()
  const { data } = usePaperLive()
  const [tab, setTab] = useState<AppTab>("direct")
  const visibleTabs = mode === "expert" ? EXPERT_TABS : ESSENTIAL_TABS
  const activeTab: AppTab = mode === "essentiel" && !isEssentialTab(tab) ? "direct" : tab

  return (
    <TooltipProvider>
      <div className="flex min-h-svh bg-background text-foreground">
        <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
          <div className="border-b border-border px-4 py-3 text-xs text-muted-foreground">
            {mode === "expert" ? "Espace Expert" : "Espace Essentiel"}
          </div>
          <nav className="flex flex-col gap-1 p-3" aria-label="Navigation principale">
            {visibleTabs.map((item) => (
              <Button
                key={item}
                type="button"
                variant="ghost"
                data-testid={tabTestId(item)}
                aria-current={activeTab === item ? "page" : undefined}
                className={cn("justify-start", activeTab === item && "bg-muted")}
                onClick={() => setTab(item)}
              >
                {tabLabel(item)}
              </Button>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-2 border-t border-border p-4 text-xs text-muted-foreground">
            <p>Backtest 4H Binance USD-M</p>
            <p className="num">2022-07-01 → 2026-12-18</p>
            <p>Frais MoonX 0,14 % aller-retour</p>
            <p>Liquidations vérifiées : 0</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border bg-sidebar px-3 py-3 sm:px-4">
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
              <LogoMark />
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">Super-Fusion</span>
                <span className="text-xs text-muted-foreground">Desktop V3</span>
              </div>
              <Badge variant="outline" className="rounded-md" data-testid="paper-only-badge">
                {data?.paper_only === false ? "STATUT INCONNU" : "PAPER_ONLY"}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={mode}
                onValueChange={(value) => {
                  if (value === "essentiel" || value === "expert") setMode(value)
                }}
                data-testid="mode-toggle"
              >
                <ToggleGroupItem value="essentiel" className="px-2 text-xs" data-testid="mode-essentiel">
                  Essentiel
                </ToggleGroupItem>
                <ToggleGroupItem value="expert" className="px-2 text-xs" data-testid="mode-expert">
                  Expert
                </ToggleGroupItem>
              </ToggleGroup>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={theme}
                onValueChange={(value) => {
                  if (value === "light" || value === "dark") setTheme(value)
                }}
                data-testid="theme-toggle"
              >
                <ToggleGroupItem value="light" className="px-2 text-xs" data-testid="theme-clair">
                  Clair
                </ToggleGroupItem>
                <ToggleGroupItem value="dark" className="px-2 text-xs" data-testid="theme-sombre">
                  Sombre
                </ToggleGroupItem>
              </ToggleGroup>
              {mode === "expert" ? <AlertsExport /> : null}
              <ParisClock />
            </div>
          </header>

          <div className="print-only border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <LogoMark className="size-6 text-[var(--logo)]" />
              Super-Fusion Desktop V3 · rapport institutionnel
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Paper live et jeu V7 vérifié · frais MoonX 0,14 % aller-retour</span>
              <ParisClock />
            </div>
          </div>

          <main className="flex-1 overflow-auto p-3 sm:p-4">
            <Tabs
              value={activeTab}
              onValueChange={(value) => {
                if (isAppTab(value)) setTab(value)
              }}
              className="gap-4"
            >
              <TabsList
                variant="line"
                className="no-print w-full justify-start overflow-x-auto rounded-none border-b border-border bg-transparent p-0 md:hidden"
              >
                {visibleTabs.map((item) => (
                  <TabsTrigger
                    key={item}
                    value={item}
                    data-testid={`${tabTestId(item)}-mobile`}
                    className="rounded-none px-3"
                  >
                    {tabLabel(item)}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="direct">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <DirectView />
                </Suspense>
              </TabsContent>
              <TabsContent value="simulateur">
                <SimulatorView />
              </TabsContent>
              <TabsContent value="historique">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <HistoryView />
                </Suspense>
              </TabsContent>
              <TabsContent value="overview">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <OverviewView />
                </Suspense>
              </TabsContent>
              <TabsContent value="live">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <LiveView />
                </Suspense>
              </TabsContent>
              <TabsContent value="comparateur">
                <ComparatorView />
              </TabsContent>
              <TabsContent value="risk">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <RiskView />
                </Suspense>
              </TabsContent>
              <TabsContent value="pnl">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <PnlCalendarView />
                </Suspense>
              </TabsContent>
              <TabsContent value="radar">
                <Suspense fallback={<Skeleton className="h-64 rounded-md" />}>
                  <RadarView />
                </Suspense>
              </TabsContent>
            </Tabs>
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}
