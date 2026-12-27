import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { StopLossAudit } from "@/components/StopLossAudit"
import { CHAMPION_LABELS, type ChampionId } from "@/data/profiles"
import { formatEuro, formatNumber, formatPct } from "@/lib/format"
import { championRows } from "@/lib/simulation"

export function ComparatorView() {
  const rows = championRows()

  return (
    <div className="flex flex-col gap-4" data-testid="comparator-view">
      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Comparateur V7</CardTitle>
          <CardDescription>
            Quatre champions vérifiés, chiffres issus de v7_finalists_results.json. Les montants 125 000 € sont les multiples publiés en millions d'euros.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Profil</TableHead>
                <TableHead className="text-right">OOS 246 €</TableHead>
                <TableHead className="text-right">4,5 ans 246 €</TableHead>
                <TableHead className="text-right">OOS 125 k€</TableHead>
                <TableHead className="text-right">4,5 ans 125 k€</TableHead>
                <TableHead className="text-right">Moy. %/mois</TableHead>
                <TableHead className="text-right">Médiane</TableHead>
                <TableHead className="text-right">P25</TableHead>
                <TableHead className="text-right">Mois verts</TableHead>
                <TableHead className="text-right">DD OOS 125 k€</TableHead>
                <TableHead className="text-right">DD 4,5 ans 125 k€</TableHead>
                <TableHead className="text-right">Calmar</TableHead>
                <TableHead className="text-right">2× frais</TableHead>
                <TableHead className="text-right">3× frais</TableHead>
                <TableHead className="text-right">Liq.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const id = row.config as ChampionId
                return (
                  <TableRow key={row.config}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium">{CHAMPION_LABELS[id] ?? row.config}</span>
                        <span className="num text-xs text-muted-foreground">{row.config}</span>
                      </div>
                    </TableCell>
                    <TableCell className="num text-right">{formatEuro(row.oos_246)}</TableCell>
                    <TableCell className="num text-right">{formatEuro(row.f45_246)}</TableCell>
                    <TableCell className="num text-right">{formatNumber(row.oos_125M)} M€</TableCell>
                    <TableCell className="num text-right">{formatNumber(row.f45_125M)} M€</TableCell>
                    <TableCell className="num text-right">{formatPct(row.geo_mo)}</TableCell>
                    <TableCell className="num text-right">{formatPct(row.med_mo)}</TableCell>
                    <TableCell className="num text-right">{formatPct(row.p25_mo)}</TableCell>
                    <TableCell className="num text-right">{row.green}</TableCell>
                    <TableCell className="num text-right text-negative">{formatPct(row.dd_oos)}</TableCell>
                    <TableCell className="num text-right text-negative">{formatPct(row.dd_45)}</TableCell>
                    <TableCell className="num text-right">{formatNumber(row.calmar)}</TableCell>
                    <TableCell className="num text-right">{formatPct(row.geo_2x)}</TableCell>
                    <TableCell className="num text-right">{formatPct(row.geo_3x)}</TableCell>
                    <TableCell className="num text-right">{row.liqs}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <StopLossAudit />
    </div>
  )
}
