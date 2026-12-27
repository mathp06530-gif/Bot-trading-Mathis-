import { lazy, Suspense, useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Slider } from "@/components/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { EngineCapitalPanel } from "@/components/EngineCapitalPanel"
import { KpiStrip } from "@/components/KpiStrip"
import { MonthlyBreakdown } from "@/components/MonthlyBreakdown"
import { usePaperLive } from "@/hooks/usePaperLive"
import {
  CAPITAL_PRESETS,
  CHAMPION_LABELS,
  V7_CHAMPION_IDS,
  type ChampionId,
  type FeeStressId,
  type PeriodId,
  type ScaleId,
} from "@/data/profiles"
import { formatEuro, formatPct } from "@/lib/format"
import { simulate } from "@/lib/simulation"

const EquityCurveChart = lazy(() =>
  import("@/components/PerformanceCharts").then((mod) => ({ default: mod.EquityCurveChart })),
)
const DrawdownChart = lazy(() =>
  import("@/components/PerformanceCharts").then((mod) => ({ default: mod.DrawdownChart })),
)

const SLIDER_MAX = 1000

function capitalToSlider(capital: number): number {
  const min = Math.log(100)
  const max = Math.log(125000)
  const clamped = Math.min(125000, Math.max(100, capital))
  return Math.round(((Math.log(clamped) - min) / (max - min)) * SLIDER_MAX)
}

function sliderToCapital(value: number): number {
  const min = Math.log(100)
  const max = Math.log(125000)
  return Math.round(Math.exp(min + (value / SLIDER_MAX) * (max - min)))
}

function parseCapital(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".")
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value)) return null
  return value
}

export function SimulatorView() {
  const [championId, setChampionId] = useState<ChampionId>("V7_MaxComp_E1_08_B")
  const [capital, setCapital] = useState(346)
  const [capitalInput, setCapitalInput] = useState("346")
  const [period, setPeriod] = useState<PeriodId>("oos")
  const [feeStress, setFeeStress] = useState<FeeStressId>("1x")
  const [scale, setScale] = useState<ScaleId>("linear")
  const [inputError, setInputError] = useState<string | null>(null)

  const result = useMemo(
    () => simulate({ championId, capital, period, feeStress }),
    [championId, capital, period, feeStress],
  )
  const live = usePaperLive()
  const liveProfileIds = live.data ? Object.keys(live.data.profiles) : []
  const [engineProfileId, setEngineProfileId] = useState<string | null>(null)
  const activeEngineProfileId =
    engineProfileId && live.data?.profiles[engineProfileId] ? engineProfileId : (liveProfileIds[0] ?? null)

  function applyCapital(next: number) {
    const clamped = Math.min(125000, Math.max(100, next))
    setCapital(clamped)
    setCapitalInput(String(clamped))
    setInputError(null)
  }

  function commitInput() {
    const parsed = parseCapital(capitalInput)
    if (parsed === null) {
      setInputError("Saisissez un capital en euros.")
      return
    }
    if (parsed < 100 || parsed > 125000) {
      setInputError("Le capital vérifié couvre 100 € à 125 000 €.")
      return
    }
    applyCapital(parsed)
  }

  const tierLabel =
    result.tier === "realliq"
      ? "Série RealLiq ADV plafonnée, vérifiée à 125 000 €"
      : "Série retail / small-cap vérifiée, 100 € – 10 000 €"

  return (
    <div className="flex flex-col gap-4" data-testid="simulator-view">
      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Simulateur de capital</CardTitle>
          <CardDescription>
            Courbes construites uniquement à partir des séries mensuelles V7 vérifiées. Aucun rendement n'est extrapolé hors de ces fichiers.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-4">
          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <Label htmlFor="capital-input">Capital de départ</Label>
                <div className="num text-sm font-medium" data-testid="capital-value">
                  {formatEuro(capital)}
                </div>
              </div>
              <Slider
                min={0}
                max={SLIDER_MAX}
                step={1}
                value={[capitalToSlider(capital)]}
                onValueChange={(value) => {
                  const next = value[0]
                  if (next === undefined) return
                  applyCapital(sliderToCapital(next))
                }}
                aria-label="Capital de départ"
              />
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={1}
                value={CAPITAL_PRESETS.includes(capital as (typeof CAPITAL_PRESETS)[number]) ? String(capital) : ""}
                onValueChange={(value) => {
                  if (!value) return
                  applyCapital(Number(value))
                }}
                className="flex w-full flex-wrap"
              >
                {CAPITAL_PRESETS.map((preset) => (
                  <ToggleGroupItem
                    key={preset}
                    value={String(preset)}
                    data-testid={`preset-${preset}`}
                    className="num"
                  >
                    {formatEuro(preset).replace(",00", "")}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                <Label htmlFor="capital-input" className="sm:w-36">
                  Montant libre
                </Label>
                <div className="flex flex-1 gap-2">
                  <Input
                    id="capital-input"
                    inputMode="decimal"
                    value={capitalInput}
                    onChange={(event) => setCapitalInput(event.target.value)}
                    onBlur={commitInput}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") commitInput()
                    }}
                    className="num rounded-md"
                    aria-invalid={inputError !== null}
                  />
                  <Button type="button" variant="outline" onClick={commitInput}>
                    Appliquer
                  </Button>
                </div>
              </div>
              {inputError ? <p className="text-xs text-destructive">{inputError}</p> : null}
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Profil V7</Label>
                <Select
                  value={championId}
                  onValueChange={(value) => setChampionId(value as ChampionId)}
                >
                  <SelectTrigger className="w-full rounded-md" data-testid="profile-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {V7_CHAMPION_IDS.map((id) => (
                        <SelectItem key={id} value={id}>
                          {CHAMPION_LABELS[id]} · {id}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Période</Label>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  value={period}
                  onValueChange={(value) => {
                    if (value === "oos" || value === "full") setPeriod(value)
                  }}
                  className="w-full"
                >
                  <ToggleGroupItem value="oos" data-testid="period-oos" className="flex-1">
                    OOS 30 mois
                  </ToggleGroupItem>
                  <ToggleGroupItem value="full" data-testid="period-full" className="flex-1">
                    4,5 ans
                  </ToggleGroupItem>
                </ToggleGroup>
                <p className="text-xs text-muted-foreground">
                  {period === "oos"
                    ? "Juillet 2024 – décembre 2026"
                    : "Juillet 2022 – décembre 2026"}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Stress de frais</Label>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={feeStress}
                    onValueChange={(value) => {
                      if (value === "1x" || value === "2x" || value === "3x") setFeeStress(value)
                    }}
                  >
                    <ToggleGroupItem value="1x" data-testid="fee-1x">
                      1× 0,14 %
                    </ToggleGroupItem>
                    <ToggleGroupItem value="2x" data-testid="fee-2x">
                      2×
                    </ToggleGroupItem>
                    <ToggleGroupItem value="3x" data-testid="fee-3x">
                      3×
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Échelle</Label>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={scale}
                    onValueChange={(value) => {
                      if (value === "linear" || value === "log") setScale(value)
                    }}
                  >
                    <ToggleGroupItem value="linear" data-testid="scale-linear">
                      Linéaire
                    </ToggleGroupItem>
                    <ToggleGroupItem value="log" data-testid="scale-log">
                      Log
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </div>
            </div>
          </div>

          <Alert>
            <AlertTitle>Palier de liquidité</AlertTitle>
            <AlertDescription>
              {tierLabel}.{" "}
              {capital > 10000 && capital < 125000
                ? "Entre 10 000 € et 125 000 €, la simulation conserve la série retail vérifiée. La série RealLiq n'est publiée qu'à 125 000 €."
                : "Les pourcentages mensuels appliqués sont ceux de la série vérifiée correspondante."}
            </AlertDescription>
          </Alert>

          {period === "full" ? (
            <Alert>
              <AlertTitle>Fenêtre 4,5 ans</AlertTitle>
              <AlertDescription>
                Le capital final et le Max Drawdown 4,5 ans viennent des agrégats vérifiés. La série mensuelle publiée couvre juillet 2024 – décembre 2026 ; la courbe ci-dessous n'invente pas les mois antérieurs.
              </AlertDescription>
            </Alert>
          ) : null}

          {feeStress !== "1x" ? (
            <Alert>
              <AlertTitle>Stress de frais {feeStress}</AlertTitle>
              <AlertDescription>
                Le rendement moyen affiché est le géométrique mensuel vérifié{" "}
                <span className="num">{feeStress === "2x" ? "geo_2x" : "geo_3x"}</span> du profil
                ({formatPct(result.feeMeanMonthly)}). Les fichiers vérifiés ne publient pas de série mensuelle stressée : la grille mensuelle reste la série 1× MoonX 0,14 %.
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <KpiStrip result={result} feeStress={feeStress} />

      <Suspense fallback={<Skeleton className="h-[340px] rounded-md" />}>
        <EquityCurveChart curve={result.curve} scale={scale} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-[240px] rounded-md" />}>
        <DrawdownChart curve={result.curve} />
      </Suspense>

      <MonthlyBreakdown result={result} championId={championId} showSubperiods={period === "full"} />

      {live.data && activeEngineProfileId ? (
        <EngineCapitalPanel
          profiles={live.data.profiles}
          selectedProfileId={activeEngineProfileId}
          onSelectProfile={setEngineProfileId}
        />
      ) : null}
    </div>
  )
}
