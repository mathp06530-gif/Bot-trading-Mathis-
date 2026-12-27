const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const euroCompact = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  notation: "compact",
  maximumFractionDigits: 2,
})

const numberFr = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
})

const numberFrFlex = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
})

const parisDateTime = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
})

const parisClock = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
})

const bpsFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
})

const fundingFormat = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
  signDisplay: "exceptZero",
})

const MONTHS_FR = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
] as const

export function formatEuro(value: number): string {
  if (!Number.isFinite(value)) return "—"
  return euro.format(value)
}

export function formatEuroCompact(value: number): string {
  if (!Number.isFinite(value)) return "—"
  if (Math.abs(value) < 10000) return euro.format(value)
  return euroCompact.format(value)
}

export function formatPct(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—"
  const formatted = new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: "exceptZero",
  }).format(value)
  return `${formatted} %`
}

export function formatPctPlain(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—"
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)} %`
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return "—"
  if (digits === 2) return numberFr.format(value)
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatNumberFlex(value: number): string {
  if (!Number.isFinite(value)) return "—"
  return numberFrFlex.format(value)
}

export function formatParis(iso: string | null | undefined): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return parisDateTime.format(date)
}

export function formatParisClock(date: Date): string {
  return parisClock.format(date)
}

export function formatMonth(month: string): string {
  const [year, rawMonth] = month.split("-")
  const index = Number(rawMonth) - 1
  const label = MONTHS_FR[index]
  if (!year || !label) return month
  return `${label} ${year}`
}

export function pnlClass(value: number): string {
  if (value > 0) return "text-positive"
  if (value < 0) return "text-negative"
  return "text-foreground"
}

export function formatBps(value: number): string {
  if (!Number.isFinite(value)) return "—"
  return `${bpsFormat.format(value)} bps`
}

export function formatFundingPct(rate: number): string {
  if (!Number.isFinite(rate)) return "—"
  return `${fundingFormat.format(rate * 100)} %`
}
