import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatEuro, formatNumber, formatParis, formatPct, pnlClass } from "@/lib/format"
import type { LiveProfile, Top2Radar } from "@/lib/live"
import { parseLiveTrade, type LiveTradeFocus } from "@/lib/liveTrades"
import { cn } from "@/lib/utils"

export function LiveMetric({
  label,
  value,
  className,
  stacked = false,
}: {
  label: string
  value: string
  className?: string
  stacked?: boolean
}) {
  return (
    <div className={stacked ? "flex flex-col gap-1" : "flex items-baseline justify-between gap-3"}>
      <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</div>
      <div className={cn("num text-sm", className)}>{value}</div>
    </div>
  )
}

export function LiveProfileGrid({ profiles }: { profiles: Record<string, LiveProfile> }) {
  return (
    <div className="grid gap-3 xl:grid-cols-3">
      {Object.entries(profiles).map(([id, profile]) => {
        const equity =
          profile.equity_curve[profile.equity_curve.length - 1]?.equity_eur ?? profile.current_balance_eur
        return (
          <Card key={id} className="rounded-md ring-border">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-sm">{id}</CardTitle>
              <CardDescription>{profile.label}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 pt-4">
              <LiveMetric label="Capital de base" value={formatEuro(profile.initial_capital_eur)} />
              <LiveMetric label="Equity" value={formatEuro(equity)} />
              <LiveMetric label="Balance" value={formatEuro(profile.current_balance_eur)} />
              <LiveMetric
                label="Gain cumulé"
                value={formatPct(profile.cumulative_gain_pct)}
                className={pnlClass(profile.cumulative_gain_pct)}
              />
              <LiveMetric label="Positions ouvertes" value={String(profile.open_positions_count)} />
              <LiveMetric label="Trades clos" value={String(profile.closed_trades.length)} />
              <LiveMetric label="Liquidations" value={String(profile.liquidations)} />
              <LiveMetric label="Max DD" value={formatPct(profile.max_drawdown_pct)} className="text-negative" />
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

export function LiveBooks({
  profiles,
  selectedTradeId,
  onSelectTrade,
}: {
  profiles: Record<string, LiveProfile>
  selectedTradeId: string | null
  onSelectTrade: (trade: LiveTradeFocus) => void
}) {
  return (
    <>
      {Object.entries(profiles).map(([id, profile]) => (
        <Card key={`${id}-books`} className="rounded-md ring-border">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-sm">Carnet · {id}</CardTitle>
            <CardDescription>
              Positions ouvertes et trades clos publiés par le flux live. Un clic ouvre le graphique du symbole.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pt-4">
            <BookSection
              rows={profile.open_positions}
              kind="open"
              profileId={id}
              selectedTradeId={selectedTradeId}
              onSelectTrade={onSelectTrade}
              emptyTitle="Aucune position ouverte"
              emptyDescription="Le flux live ne publie aucune position ouverte pour ce profil."
            />
            <BookSection
              rows={profile.closed_trades}
              kind="closed"
              profileId={id}
              selectedTradeId={selectedTradeId}
              onSelectTrade={onSelectTrade}
              emptyTitle="Aucun trade clos"
              emptyDescription="Le flux live ne publie aucun trade clos pour ce profil."
            />
          </CardContent>
        </Card>
      ))}
    </>
  )
}

export function LiveRadar({
  radar,
  selectedSymbol,
  onSelectSymbol,
}: {
  radar: Top2Radar | null
  selectedSymbol: string
  onSelectSymbol: (symbol: string) => void
}) {
  return (
    <Card className="rounded-md ring-border">
      <CardHeader className="border-b border-border pb-3">
        <CardTitle>Radar Top-2 ML</CardTitle>
        <CardDescription>
          Candidats publiés pour la barre <span className="num">{formatParis(radar?.bar_close_utc)}</span>.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        {!radar || radar.top_candidates.length === 0 ? (
          <Empty className="rounded-md border border-dashed border-border py-8">
            <EmptyHeader>
              <EmptyTitle>Radar vide</EmptyTitle>
              <EmptyDescription>Aucun candidat Top-2 n'est publié pour cette barre.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rang</TableHead>
                <TableHead>Symbole</TableHead>
                <TableHead>Sens</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead className="text-right">Écart au tau</TableHead>
                <TableHead className="text-right">Percentile 180 j</TableHead>
                <TableHead className="text-right">Prix</TableHead>
                <TableHead>Déclenché</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {radar.top_candidates.map((candidate) => (
                <TableRow
                  key={`${candidate.rank}-${candidate.symbol}`}
                  className="cursor-pointer"
                  data-state={selectedSymbol === candidate.symbol ? "selected" : undefined}
                  onClick={() => {
                    onSelectSymbol(candidate.symbol.toUpperCase())
                  }}
                >
                  <TableCell className="num">{candidate.rank}</TableCell>
                  <TableCell className="num">{candidate.symbol}</TableCell>
                  <TableCell>{candidate.side}</TableCell>
                  <TableCell className="num text-right">{formatNumber(candidate.score, 6)}</TableCell>
                  <TableCell className="num text-right">{formatNumber(candidate.gap_to_tau, 6)}</TableCell>
                  <TableCell className="num text-right">{formatNumber(candidate.percentile_180d)}</TableCell>
                  <TableCell className="num text-right">{formatNumber(candidate.price, 5)}</TableCell>
                  <TableCell>{candidate.triggered ? "oui" : "non"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function BookSection({
  rows,
  kind,
  profileId,
  selectedTradeId,
  onSelectTrade,
  emptyTitle,
  emptyDescription,
}: {
  rows: unknown[]
  kind: "open" | "closed"
  profileId: string
  selectedTradeId: string | null
  onSelectTrade: (trade: LiveTradeFocus) => void
  emptyTitle: string
  emptyDescription: string
}) {
  if (rows.length === 0) {
    return (
      <Empty className="rounded-md border border-dashed border-border py-8">
        <EmptyHeader>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <LiveRecords
      rows={rows}
      kind={kind}
      profileId={profileId}
      selectedTradeId={selectedTradeId}
      onSelectTrade={onSelectTrade}
    />
  )
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null) return value as Record<string, unknown>
  return null
}

function LiveRecords({
  rows,
  kind,
  profileId,
  selectedTradeId,
  onSelectTrade,
}: {
  rows: unknown[]
  kind: "open" | "closed"
  profileId: string
  selectedTradeId: string | null
  onSelectTrade: (trade: LiveTradeFocus) => void
}) {
  const records = rows.flatMap((row, index) => {
    const record = asRecord(row)
    if (!record) return []
    return [{ record, trade: parseLiveTrade(row, kind, profileId, index) }]
  })
  const columns = Array.from(new Set(records.flatMap((row) => Object.keys(row.record))))

  if (records.length === 0) {
    return (
      <Empty className="rounded-md border border-dashed border-border py-8">
        <EmptyHeader>
          <EmptyTitle>Enregistrements illisibles</EmptyTitle>
          <EmptyDescription>Le flux a renvoyé des lignes sans champs exploitables.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {records.map(({ record, trade }) => (
          <TableRow
            key={trade?.id ?? recordKey(record, columns)}
            className={trade ? "cursor-pointer" : undefined}
            data-state={trade && trade.id === selectedTradeId ? "selected" : undefined}
            onClick={() => {
              if (trade) onSelectTrade(trade)
            }}
          >
            {columns.map((column) => (
              <TableCell key={column} className="num">
                {formatLiveValue(record[column])}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function recordKey(row: Record<string, unknown>, columns: string[]): string {
  return columns.map((column) => formatLiveValue(row[column])).join("|")
}

function formatLiveValue(value: unknown): string {
  if (value === null || value === undefined) return "—"
  if (typeof value === "number") return formatNumber(value, Number.isInteger(value) ? 0 : 4)
  if (typeof value === "boolean") return value ? "oui" : "non"
  if (typeof value === "string") return value
  return JSON.stringify(value)
}
