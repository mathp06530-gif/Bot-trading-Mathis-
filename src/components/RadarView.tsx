import { useEffect, useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { RADAR_EXTRA_SYMBOLS, UNIVERSE_40 } from "@/data/universe"
import { usePaperLive } from "@/hooks/usePaperLive"
import { usePerpsRadar } from "@/hooks/usePerpsRadar"
import { formatFundingPct, formatNumber, formatParis, formatPct, pnlClass } from "@/lib/format"
import type { PerpRow } from "@/lib/perpsMarket"

type SortKey = "symbol" | "lastPrice" | "changePct" | "quoteVolume" | "fundingRate" | "openInterest"

export function RadarView() {
  const live = usePaperLive()
  const symbols = useMemo(() => {
    const radar = live.data?.top2_radar?.top_candidates.map((item) => item.symbol.toUpperCase()) ?? []
    return Array.from(new Set([...UNIVERSE_40, ...RADAR_EXTRA_SYMBOLS, ...radar]))
  }, [live.data])
  const radar = usePerpsRadar(symbols)
  const [query, setQuery] = useState("")
  const [sortKey, setSortKey] = useState<SortKey>("quoteVolume")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const rows = useMemo(() => {
    const filtered = radar.rows.filter((row) => row.symbol.includes(query.trim().toUpperCase()))
    return [...filtered].sort((a, b) => compareRows(a, b, sortKey, sortDir))
  }, [radar.rows, query, sortKey, sortDir])

  function toggleSort(next: SortKey) {
    if (sortKey === next) setSortDir((current) => (current === "asc" ? "desc" : "asc"))
    else {
      setSortKey(next)
      setSortDir(next === "symbol" ? "asc" : "desc")
    }
  }

  return (
    <div className="flex flex-col gap-4" data-testid="radar-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">Radar Perps</h2>
        <p className="text-sm text-muted-foreground">
          Marché Binance USD-M en temps réel pour l'univers suivi et les paires du radar Top-2 live.
        </p>
      </div>

      {radar.status === "error" ? (
        <Alert variant="destructive">
          <AlertTitle>Radar hors ligne</AlertTitle>
          <AlertDescription className="flex flex-col gap-3">
            <span>{radar.error ?? "Impossible de lire le marché Binance."} Aucun prix de substitution n'est affiché.</span>
            <Button type="button" variant="outline" onClick={() => void radar.refresh()}>
              Réessayer
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {radar.regime ? (
        <Card className="rounded-md ring-border" data-testid="market-regime">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle>Régime de marché</CardTitle>
            <CardDescription>
              Badge calculé à partir du BTC 24 h, de la largeur et du funding moyen. Funding extrême si la moyenne absolue atteint 0,05 %.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-4">
            <Badge variant="outline" className="w-fit rounded-md" data-testid="regime-badge">
              {radar.regime.label}
            </Badge>
            <div className="grid gap-3 md:grid-cols-3">
              <Metric label="BTC 24 h" value={radar.regime.btcChangePct === null ? "—" : formatPct(radar.regime.btcChangePct)} />
              <Metric
                label="Largeur"
                value={
                  radar.regime.breadthPct === null
                    ? "—"
                    : `${formatNumber(radar.regime.breadthPct, 1)} % · ${radar.regime.greenCount}/${radar.regime.scoredCount}`
                }
              />
              <Metric
                label="Funding moyen 8 h"
                value={radar.regime.avgFunding === null ? "—" : formatFundingPct(radar.regime.avgFunding)}
              />
            </div>
            {radar.updatedAt ? (
              <p className="text-xs text-muted-foreground">
                Lecture <span className="num">{formatParis(radar.updatedAt)}</span>
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : radar.status === "loading" ? (
        <Skeleton className="h-28 rounded-md" />
      ) : null}

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Screener USD-M</CardTitle>
          <CardDescription>{symbols.length} paires suivies. Le funding annualisé vaut le taux 8 h × 3 × 365.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-4">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrer un symbole"
            data-testid="radar-search"
            className="max-w-xs"
          />
          {radar.rows.length === 0 && radar.status === "loading" ? (
            <Skeleton className="h-64 rounded-md" />
          ) : (
            <Table data-testid="radar-table">
              <TableHeader>
                <TableRow>
                  <SortHead label="Symbole" align="left" onClick={() => toggleSort("symbol")} />
                  <SortHead label="Dernier" onClick={() => toggleSort("lastPrice")} />
                  <SortHead label="24 h" onClick={() => toggleSort("changePct")} />
                  <SortHead label="Volume 24 h" onClick={() => toggleSort("quoteVolume")} />
                  <SortHead label="Funding 8 h" onClick={() => toggleSort("fundingRate")} />
                  <TableHead className="text-right">Funding annualisé</TableHead>
                  <TableHead>Prochain funding</TableHead>
                  <SortHead label="Open interest" onClick={() => toggleSort("openInterest")} />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.symbol} data-testid={`radar-row-${row.symbol}`}>
                    <TableCell className="num">{row.symbol}</TableCell>
                    <TableCell className="num text-right">{row.lastPrice === null ? "—" : formatNumber(row.lastPrice, 4)}</TableCell>
                    <TableCell className={`num text-right ${row.changePct === null ? "" : pnlClass(row.changePct)}`}>
                      {row.changePct === null ? "—" : formatPct(row.changePct)}
                    </TableCell>
                    <TableCell className="num text-right">{row.quoteVolume === null ? "—" : formatNumber(row.quoteVolume, 0)}</TableCell>
                    <TableCell className="num text-right">{row.fundingRate === null ? "—" : formatFundingPct(row.fundingRate)}</TableCell>
                    <TableCell className="num text-right">
                      {row.fundingRate === null ? "—" : formatPct(row.fundingRate * 3 * 365 * 100)}
                    </TableCell>
                    <TableCell className="num">{countdown(row.nextFundingTime, now)}</TableCell>
                    <TableCell className="num text-right">{row.openInterest === null ? "—" : formatNumber(row.openInterest, 2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function compareRows(a: PerpRow, b: PerpRow, key: SortKey, dir: "asc" | "desc"): number {
  const factor = dir === "asc" ? 1 : -1
  if (key === "symbol") return a.symbol.localeCompare(b.symbol) * factor
  const left = a[key]
  const right = b[key]
  if (left === null && right === null) return 0
  if (left === null) return 1
  if (right === null) return -1
  return (left - right) * factor
}

function countdown(timestamp: number | null, now: number): string {
  if (timestamp === null) return "—"
  const delta = timestamp - now
  if (delta <= 0) return "imminent"
  const hours = Math.floor(delta / 3_600_000)
  const minutes = Math.floor((delta % 3_600_000) / 60_000)
  return `${hours} h ${minutes} min`
}

function SortHead({
  label,
  onClick,
  align = "right",
}: {
  label: string
  onClick: () => void
  align?: "left" | "right"
}) {
  return (
    <TableHead className={align === "left" ? "text-left" : "text-right"}>
      <button type="button" className={align === "left" ? "text-left" : "text-right"} onClick={onClick}>
        {label}
      </button>
    </TableHead>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className="num text-sm">{value}</div>
    </div>
  )
}
