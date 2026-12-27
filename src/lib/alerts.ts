export type AlertSettings = {
  enabled: boolean
  trades: boolean
  drawdown: boolean
  funding: boolean
  drawdownPct: number
  fundingAbs: number
}

const KEY = "super-fusion-alerts-v3"

export const DEFAULT_ALERTS: AlertSettings = {
  enabled: false,
  trades: true,
  drawdown: true,
  funding: true,
  drawdownPct: -5,
  fundingAbs: 0.0005,
}

export function loadAlertSettings(): AlertSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_ALERTS
    const parsed = JSON.parse(raw) as Partial<AlertSettings>
    return {
      enabled: Boolean(parsed.enabled),
      trades: parsed.trades !== false,
      drawdown: parsed.drawdown !== false,
      funding: parsed.funding !== false,
      drawdownPct: typeof parsed.drawdownPct === "number" ? parsed.drawdownPct : DEFAULT_ALERTS.drawdownPct,
      fundingAbs: typeof parsed.fundingAbs === "number" ? parsed.fundingAbs : DEFAULT_ALERTS.fundingAbs,
    }
  } catch {
    return DEFAULT_ALERTS
  }
}

export function saveAlertSettings(settings: AlertSettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings))
}

export async function ensureNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) return "denied"
  if (Notification.permission === "granted") return "granted"
  return Notification.requestPermission()
}

export function showNotification(title: string, body: string): void {
  if (!("Notification" in window) || Notification.permission !== "granted") return
  new Notification(title, { body })
}
