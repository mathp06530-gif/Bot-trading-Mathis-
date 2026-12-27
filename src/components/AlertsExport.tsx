import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CHAMPION_LABELS, V7_CHAMPION_IDS } from "@/data/profiles"
import { usePaperLive } from "@/hooks/usePaperLive"
import {
  DEFAULT_ALERTS,
  ensureNotificationPermission,
  loadAlertSettings,
  saveAlertSettings,
  showNotification,
  type AlertSettings,
} from "@/lib/alerts"
import { downloadCsv } from "@/lib/csvExport"
import { isRecord, readNumber } from "@/lib/liveRecords"
import { fetchPerpRows } from "@/lib/perpsMarket"
import { simulate } from "@/lib/simulation"

export function AlertsExport() {
  const live = usePaperLive()
  const [open, setOpen] = useState(false)
  const [settings, setSettings] = useState<AlertSettings>(() =>
    typeof window === "undefined" ? DEFAULT_ALERTS : loadAlertSettings(),
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [exportCapital, setExportCapital] = useState("346")
  const previous = useRef<{ open: number; closed: number; drawdown: number | null; funding: number | null }>({
    open: -1,
    closed: -1,
    drawdown: null,
    funding: null,
  })

  useEffect(() => {
    saveAlertSettings(settings)
  }, [settings])

  useEffect(() => {
    if (!settings.enabled || !live.data) return
    const profiles = Object.values(live.data.profiles)
    const openCount = profiles.reduce((sum, profile) => sum + profile.open_positions_count, 0)
    const closedCount = profiles.reduce((sum, profile) => sum + profile.closed_trades.length, 0)
    const prior = previous.current
    if (prior.open >= 0 && settings.trades && (openCount !== prior.open || closedCount !== prior.closed)) {
      showNotification("Super-Fusion", `Carnet live mis à jour : ${openCount} position(s) ouverte(s), ${closedCount} trade(s) clos.`)
    }
    previous.current = { ...prior, open: openCount, closed: closedCount }

    if (settings.drawdown) {
      const worstRaw = Math.min(...profiles.map((profile) => profile.current_drawdown_pct))
      const worst = worstRaw > 0 ? -worstRaw : worstRaw
      if (worst <= settings.drawdownPct && prior.drawdown !== worst) {
        showNotification("Super-Fusion", `Drawdown live ${worst.toFixed(2)} % sous le seuil ${settings.drawdownPct} %.`)
        previous.current = { ...previous.current, drawdown: worst }
      }
    }
  }, [live.data, settings])

  useEffect(() => {
    if (!settings.enabled || !settings.funding) return
    const controller = new AbortController()
    void fetchPerpRows(["BTCUSDT"], controller.signal)
      .then((rows) => {
        const funding = rows[0]?.fundingRate
        if (funding === null || funding === undefined) return
        if (Math.abs(funding) >= settings.fundingAbs && previous.current.funding !== funding) {
          showNotification("Super-Fusion", `Funding BTC ${(funding * 100).toFixed(4)} % au-delà du seuil.`)
          previous.current = { ...previous.current, funding }
        }
      })
      .catch(() => {
        // The radar view already shows the offline state. Alerts stay silent if the market feed is unavailable.
      })
    return () => controller.abort()
  }, [settings.enabled, settings.funding, settings.fundingAbs])

  function update(patch: Partial<AlertSettings>) {
    setSettings((current) => ({ ...current, ...patch }))
  }

  async function enableNotifications(enabled: boolean) {
    if (!enabled) {
      update({ enabled: false })
      return
    }
    const permission = await ensureNotificationPermission()
    if (permission !== "granted") {
      setNotice("Notification refusée par le navigateur.")
      update({ enabled: false })
      return
    }
    update({ enabled: true })
  }

  async function testNotification() {
    const permission = await ensureNotificationPermission()
    if (permission !== "granted") {
      setNotice("Notification refusée par le navigateur.")
      return
    }
    showNotification("Super-Fusion", "Notification de test. Les alertes live sont prêtes.")
    setNotice("Notification de test envoyée.")
  }

  function exportMonthly() {
    const capital = Number(exportCapital.replace(",", "."))
    const safeCapital = Number.isFinite(capital) && capital >= 100 && capital <= 125000 ? capital : 346
    const rows = [["profil", "libelle", "mois", "rendement_pct", "equity_eur", "drawdown_pct", "capital_depart_eur"]]
    for (const championId of V7_CHAMPION_IDS) {
      const result = simulate({ championId, capital: safeCapital, period: "oos", feeStress: "1x" })
      for (const month of result.months) {
        rows.push([
          championId,
          CHAMPION_LABELS[championId],
          month.month,
          String(month.monthlyPct),
          String(month.equity),
          String(month.drawdownPct),
          String(safeCapital),
        ])
      }
    }
    downloadCsv(`super-fusion-v7-mensuel-${safeCapital}.csv`, rows)
  }

  function exportLiveTrades() {
    const rows = [["profil", "statut", "symbole", "moteur", "pnl_eur", "horodatage"]]
    if (live.data) {
      for (const [id, profile] of Object.entries(live.data.profiles)) {
        const books = [
          ...profile.closed_trades.map((trade) => ({ statut: "clos", trade })),
          ...profile.open_positions.map((trade) => ({ statut: "ouvert", trade })),
        ]
        if (books.length === 0) {
          rows.push([id, "vide", "", "", "0", live.data.last_bar_utc])
          continue
        }
        for (const item of books) {
          if (!isRecord(item.trade)) {
            rows.push([id, item.statut, "", "", "", ""])
            continue
          }
          const symbol = typeof item.trade.sym === "string" ? item.trade.sym : typeof item.trade.symbol === "string" ? item.trade.symbol : ""
          const engine = typeof item.trade.engine === "string" ? item.trade.engine : typeof item.trade.sleeve === "string" ? item.trade.sleeve : ""
          const pnl = readNumber(item.trade, ["net_pnl", "pnl_eur", "unrealized_pnl_eur"])
          const stamp =
            typeof item.trade.t_ms === "number"
              ? new Date(item.trade.t_ms).toISOString()
              : typeof item.trade.bar_close_utc === "string"
                ? item.trade.bar_close_utc
                : ""
          rows.push([id, item.statut, symbol, engine, pnl === null ? "" : String(pnl), stamp])
        }
      }
    }
    downloadCsv("super-fusion-live-trades.csv", rows)
  }

  return (
    <div className="relative print:hidden">
      <Button type="button" variant="outline" data-testid="alerts-export-toggle" onClick={() => setOpen((value) => !value)}>
        Alertes & Export
      </Button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 flex w-80 flex-col gap-3 rounded-md border border-border bg-card p-4" data-testid="alerts-export-panel">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(event) => {
                void enableNotifications(event.target.checked)
              }}
            />
            Activer les notifications
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings.trades} onChange={(event) => update({ trades: event.target.checked })} />
            Ouverture / fermeture de trade
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings.drawdown} onChange={(event) => update({ drawdown: event.target.checked })} />
            Alerte drawdown
          </label>
          <div className="flex flex-col gap-1">
            <Label htmlFor="dd-threshold">Seuil de drawdown (%)</Label>
            <Input
              id="dd-threshold"
              className="num"
              value={String(settings.drawdownPct)}
              onChange={(event) => {
                const value = Number(event.target.value.replace(",", "."))
                if (Number.isFinite(value)) update({ drawdownPct: value })
              }}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={settings.funding} onChange={(event) => update({ funding: event.target.checked })} />
            Alerte funding extrême
          </label>
          <div className="flex flex-col gap-1">
            <Label htmlFor="export-capital">Capital export V7 (€)</Label>
            <Input
              id="export-capital"
              className="num"
              value={exportCapital}
              onChange={(event) => setExportCapital(event.target.value)}
            />
          </div>
          <Button type="button" variant="outline" data-testid="test-notification" onClick={() => void testNotification()}>
            Tester une notification
          </Button>
          <Button type="button" variant="outline" data-testid="export-csv-monthly" onClick={exportMonthly}>
            Exporter CSV mensuel V7
          </Button>
          <Button type="button" variant="outline" data-testid="export-csv-live" onClick={exportLiveTrades}>
            Exporter CSV trades live
          </Button>
          <Button type="button" variant="outline" data-testid="export-pdf" onClick={() => window.print()}>
            Exporter Rapport PDF
          </Button>
          <p className="text-xs text-muted-foreground">
            Le CSV mensuel reprend les séries V7 vérifiées. Le PDF utilise l'impression du navigateur.
          </p>
          {notice ? <p className="text-xs text-muted-foreground">{notice}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
