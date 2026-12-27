import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useChartTheme } from "@/hooks/useChartTheme"
import { buildEngineBreakdown } from "@/lib/engineCapital"
import { formatEuro, formatPct, formatPctPlain, pnlClass } from "@/lib/format"
import type { LiveProfile } from "@/lib/live"

function profileShortLabel(id: string): string {
  if (id.includes("Asym")) return "Asymétrique V4 / Cascade / VRP"
  if (id.includes("45V4")) return "45 % V4 · 25 % Cascade · 15 % BC · 15 % VRP"
  if (id.includes("45H75")) return "45 % H75 · 25 % Cascade · 15 % BC · 15 % VRP"
  return id
}

type EngineCapitalPanelProps = {
  profiles: Record<string, LiveProfile>
  selectedProfileId: string
  onSelectProfile: (profileId: string) => void
}

export function EngineCapitalPanel({ profiles, selectedProfileId, onSelectProfile }: EngineCapitalPanelProps) {
  const palette = useChartTheme()
  const barColors = palette.allocation
  const profile = profiles[selectedProfileId]
  const breakdown = profile ? buildEngineBreakdown(selectedProfileId, profile) : null
  const allocatedSum = breakdown?.slices.reduce((sum, slice) => sum + slice.allocatedEur, 0) ?? 0

  return (
    <Card className="rounded-md ring-border" data-testid="engine-capital">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Capital par Moteur</CardTitle>
        <CardDescription>
          Répartition calculée à partir de l'equity réelle du profil live et des poids publiés. Aucun trade n'est reconstitué.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 pt-4">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={selectedProfileId}
          onValueChange={(value) => {
            if (value) onSelectProfile(value)
          }}
          className="flex w-full flex-wrap justify-start"
          data-testid="engine-profile-select"
        >
          {Object.entries(profiles).map(([id, item]) => (
            <ToggleGroupItem
              key={id}
              value={id}
              title={id}
              className="h-auto max-w-full flex-col items-start gap-0 px-3 py-2 text-xs"
              data-testid={`engine-profile-${id}`}
            >
              <span className="num">{formatEuro(item.current_balance_eur)}</span>
              <span>{profileShortLabel(id)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        {!breakdown ? (
          <p className="text-sm text-muted-foreground">
            Le flux live ne publie ni poids de moteurs ni libellé exploitable pour ce profil.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Allocation</span>
                <span className="num text-xs text-muted-foreground">
                  {formatEuro(allocatedSum)} / {formatEuro(breakdown.profileEquityEur)}
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-sm bg-muted" data-testid="engine-allocation-bar">
                {breakdown.slices
                  .filter((slice) => slice.weight > 0)
                  .map((slice, index) => (
                    <div
                      key={slice.key}
                      title={`${slice.label} ${formatPctPlain(slice.weight * 100)}`}
                      style={{
                        width: `${slice.weight * 100}%`,
                        background: barColors[index % barColors.length],
                      }}
                    />
                  ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {breakdown.slices.map((slice, index) => (
                  <span key={slice.key} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span
                      className="inline-block size-2 rounded-sm"
                      style={{ background: barColors[index % barColors.length] }}
                    />
                    {slice.label} <span className="num">{formatPctPlain(slice.weight * 100)}</span>
                  </span>
                ))}
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Moteur</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Poids</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Capital alloué</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Equity live</TableHead>
                  <TableHead className="whitespace-nowrap text-right">PnL réalisé</TableHead>
                  <TableHead className="whitespace-nowrap text-right">PnL latent</TableHead>
                  <TableHead className="whitespace-nowrap text-right">PnL total</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Positions</TableHead>
                  <TableHead className="whitespace-nowrap">Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {breakdown.slices.map((slice) => (
                  <TableRow key={slice.key} data-testid={`engine-row-${slice.key}`}>
                    <TableCell>{slice.label}</TableCell>
                    <TableCell className="num text-right">{formatPctPlain(slice.weight * 100)}</TableCell>
                    <TableCell className="num text-right">{formatEuro(slice.allocatedEur)}</TableCell>
                    <TableCell className="num text-right">
                      {slice.liveEquityEur === null ? "—" : formatEuro(slice.liveEquityEur)}
                    </TableCell>
                    <TableCell className={`num text-right ${pnlClass(slice.realizedPnlEur)}`}>
                      {formatEuro(slice.realizedPnlEur)}
                    </TableCell>
                    <TableCell className={`num text-right ${pnlClass(slice.unrealizedPnlEur)}`}>
                      {formatEuro(slice.unrealizedPnlEur)}
                    </TableCell>
                    <TableCell className={`num text-right ${pnlClass(slice.pnlEur)}`}>
                      {formatEuro(slice.pnlEur)}
                      {` · ${formatPct(slice.pnlPct ?? 0)}`}
                    </TableCell>
                    <TableCell className="num text-right">{slice.openCount}</TableCell>
                    <TableCell>
                      <Badge variant={slice.status === "Actif" ? "default" : "outline"} className="rounded-md">
                        {slice.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">
              {breakdown.weightSource === "feed"
                ? "Poids lus dans les blocs engines ou allocations du flux live."
                : "Poids lus dans le libellé publié du profil, faute de blocs engines ou allocations dans le flux."}{" "}
              {breakdown.equityNote}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
