import { useMemo, useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { usePaperLive } from "@/hooks/usePaperLive"
import { formatEuro, formatNumber } from "@/lib/format"
import type { LiveProfile } from "@/lib/live"
import { parseLiveTrade } from "@/lib/liveTrades"

export function HistoryView() {
  const { status, data, error } = usePaperLive()
  const profileIds = data ? Object.keys(data.profiles) : []
  const [profileId, setProfileId] = useState<string | null>(null)
  const activeId = profileId && data?.profiles[profileId] ? profileId : (profileIds[0] ?? null)
  const profile = activeId && data ? data.profiles[activeId] : null

  if (status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>Flux live hors ligne</AlertTitle>
        <AlertDescription>{error ?? "Impossible de lire l'état paper live."}</AlertDescription>
      </Alert>
    )
  }

  if (!data || !profile || !activeId) {
    return <Skeleton className="h-64 rounded-md" />
  }

  return (
    <HistoryReady
      profile={profile}
      profileId={activeId}
      profileIds={profileIds}
      onSelectProfile={setProfileId}
    />
  )
}

function HistoryReady({
  profile,
  profileId,
  profileIds,
  onSelectProfile,
}: {
  profile: LiveProfile
  profileId: string
  profileIds: string[]
  onSelectProfile: (profileId: string) => void
}) {
  const rows = useMemo(
    () =>
      profile.closed_trades.flatMap((row, index) => {
        const trade = parseLiveTrade(row, "closed", profileId, index)
        return trade ? [trade] : []
      }),
    [profile.closed_trades, profileId],
  )

  return (
    <div className="flex flex-col gap-4" data-testid="history-view">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-medium">Historique / Trades</h2>
        <p className="text-sm text-muted-foreground">
          Trades clos publiés par le flux paper live. Aucune ligne n'est reconstituée.
        </p>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={profileId}
        onValueChange={(value) => {
          if (value) onSelectProfile(value)
        }}
        className="flex flex-wrap justify-start"
      >
        {profileIds.map((id) => (
          <ToggleGroupItem key={id} value={id} className="px-2 text-xs">
            {id}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Card className="rounded-md ring-border">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle>Trades clos</CardTitle>
          <CardDescription>
            {rows.length} trade{rows.length > 1 ? "s" : ""} publié{rows.length > 1 ? "s" : ""} pour ce profil.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4" data-testid="closed-trades">
          {rows.length === 0 ? (
            <Empty className="rounded-md border border-dashed border-border py-8">
              <EmptyHeader>
                <EmptyTitle>Aucun trade clos</EmptyTitle>
                <EmptyDescription>
                  Le flux live ne publie aucun trade clos. Le capital paper reste {formatEuro(profile.current_balance_eur)}.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Symbole</TableHead>
                  <TableHead>Sens</TableHead>
                  <TableHead>Moteur</TableHead>
                  <TableHead className="text-right">Entrée</TableHead>
                  <TableHead className="text-right">Sortie</TableHead>
                  <TableHead className="text-right">PnL publié</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((trade) => (
                  <TableRow key={trade.id}>
                    <TableCell className="num">{trade.symbol}</TableCell>
                    <TableCell>{trade.side ?? "—"}</TableCell>
                    <TableCell>{trade.engineLabel ?? "—"}</TableCell>
                    <TableCell className="num text-right">
                      {trade.entryPrice === null ? "—" : formatNumber(trade.entryPrice, 4)}
                    </TableCell>
                    <TableCell className="num text-right">
                      {trade.exitPrice === null ? "—" : formatNumber(trade.exitPrice, 4)}
                    </TableCell>
                    <TableCell className="num text-right">
                      {trade.publishedPnlEur === null ? "—" : formatEuro(trade.publishedPnlEur)}
                    </TableCell>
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
