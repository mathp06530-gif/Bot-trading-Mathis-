import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CHAMPION_LABELS, SL_ENGINES, SL_PORTFOLIO } from "@/data/profiles"
import { formatPctPlain } from "@/lib/format"

export function StopLossAudit() {
  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Audit stop-loss · 346 €</CardTitle>
        <CardDescription>
          Taux de stop-loss vérifiés OOS et 4,5 ans. Liquidations : 0 sur tous les profils.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6 pt-4">
        <PortfolioStopTable />
        <EngineStopTable />
      </CardContent>
    </Card>
  )
}

function PortfolioStopTable() {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Portefeuille</TableHead>
          <TableHead className="text-right">SL OOS</TableHead>
          <TableHead className="text-right">SL 4,5 ans</TableHead>
          <TableHead className="text-right">Liquidations</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {SL_PORTFOLIO.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <div className="flex flex-col gap-0.5">
                <span>{CHAMPION_LABELS[row.id]}</span>
                <span className="num text-xs text-muted-foreground">{row.id}</span>
              </div>
            </TableCell>
            <TableCell className="num text-right">{formatPctPlain(row.oos, 1)}</TableCell>
            <TableCell className="num text-right">{formatPctPlain(row.full, 1)}</TableCell>
            <TableCell className="num text-right">0</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function EngineStopTable() {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Moteur</TableHead>
          <TableHead className="text-right">SL OOS</TableHead>
          <TableHead className="text-right">SL 4,5 ans</TableHead>
          <TableHead>Sortie</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {SL_ENGINES.map((engine) => (
          <TableRow key={engine.id}>
            <TableCell className="num">{engine.id}</TableCell>
            <TableCell className="num text-right">{formatPctPlain(engine.oos, 1)}</TableCell>
            <TableCell className="num text-right">{formatPctPlain(engine.full, 1)}</TableCell>
            <TableCell className="text-muted-foreground">{engine.note}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
