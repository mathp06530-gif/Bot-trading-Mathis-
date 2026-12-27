import type { LiveProfile } from "@/lib/live"

export type EngineKey = "V4" | "H75" | "Casc" | "BC" | "VRP" | string

export type EngineSlice = {
  key: EngineKey
  label: string
  weight: number
  allocatedEur: number
  liveEquityEur: number | null
  realizedPnlEur: number
  unrealizedPnlEur: number
  pnlEur: number
  pnlPct: number | null
  openCount: number
  status: "Actif" | "Flat"
  weightSource: "feed" | "label"
}

export type EngineBreakdown = {
  profileId: string
  profileEquityEur: number
  slices: EngineSlice[]
  weightSource: "feed" | "label"
  equityNote: string
}

const ENGINE_LABELS: Record<string, string> = {
  V4: "V4",
  H75: "H75",
  Casc: "Cascade",
  BC: "Basis Carry",
  VRP: "VRP",
}

const ENGINE_ORDER = ["V4", "H75", "Casc", "BC", "VRP"]

const TOKEN_TO_KEY: Record<string, EngineKey> = {
  V4: "V4",
  V4_PAAllW: "V4",
  H75: "H75",
  HedgeBTC75: "H75",
  V4_HedgeBTC75: "H75",
  Casc: "Casc",
  Cascade: "Casc",
  Cascade_PAAllW: "Casc",
  BC: "BC",
  BasisCarry: "BC",
  BasisCarry_7D: "BC",
  VRP: "VRP",
  VRP_AltBeta: "VRP",
  VRP_AltBeta_Short_3x: "VRP",
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

export function engineLabel(key: string): string {
  return ENGINE_LABELS[key] ?? key
}

export function normalizeEngineKey(raw: string): EngineKey | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (TOKEN_TO_KEY[trimmed]) return TOKEN_TO_KEY[trimmed]
  const compact = trimmed.replace(/[\s_-]/g, "")
  for (const [token, key] of Object.entries(TOKEN_TO_KEY)) {
    if (token.replace(/[\s_-]/g, "").toLowerCase() === compact.toLowerCase()) return key
  }
  return trimmed
}

function sortSlices<T extends { key: string }>(slices: T[]): T[] {
  return [...slices].sort((a, b) => {
    const ai = ENGINE_ORDER.indexOf(a.key)
    const bi = ENGINE_ORDER.indexOf(b.key)
    if (ai === -1 && bi === -1) return a.key.localeCompare(b.key)
    if (ai === -1) return 1
    if (bi === -1) return -1
    return ai - bi
  })
}

function weightsFromFeed(profile: LiveProfile): Map<string, number> | null {
  const weights = new Map<string, number>()

  const ingest = (keyRaw: string, weightRaw: unknown) => {
    const key = normalizeEngineKey(keyRaw)
    const weight = finiteNumber(weightRaw)
    if (!key || weight === null) return
    const normalized = weight > 1 ? weight / 100 : weight
    if (normalized < 0) return
    weights.set(key, normalized)
  }

  if (isRecord(profile.allocations)) {
    for (const [key, value] of Object.entries(profile.allocations)) {
      if (isRecord(value)) ingest(key, value.weight ?? value.weight_pct ?? value.allocation)
      else ingest(key, value)
    }
  } else if (Array.isArray(profile.allocations)) {
    for (const item of profile.allocations) {
      if (!isRecord(item)) continue
      const key = String(item.key ?? item.engine ?? item.sleeve ?? item.name ?? "")
      ingest(key, item.weight ?? item.weight_pct ?? item.allocation)
    }
  }

  if (isRecord(profile.engines)) {
    for (const [key, value] of Object.entries(profile.engines)) {
      if (!isRecord(value)) continue
      if (weights.has(normalizeEngineKey(key) ?? key)) continue
      ingest(key, value.weight ?? value.weight_pct ?? value.allocation)
    }
  } else if (Array.isArray(profile.engines)) {
    for (const item of profile.engines) {
      if (!isRecord(item)) continue
      const key = String(item.key ?? item.engine ?? item.sleeve ?? item.name ?? "")
      if (weights.has(normalizeEngineKey(key) ?? key)) continue
      ingest(key, item.weight ?? item.weight_pct ?? item.allocation)
    }
  }

  return weights.size > 0 ? weights : null
}

function weightsFromLabel(label: string): Map<string, number> | null {
  const weights = new Map<string, number>()
  const pattern = /(\d+(?:[.,]\d+)?)\s*%\s*([A-Za-z][A-Za-z0-9_]*)/g
  for (const match of label.matchAll(pattern)) {
    const pct = Number(match[1].replace(",", "."))
    const key = normalizeEngineKey(match[2])
    if (!key || !Number.isFinite(pct)) continue
    weights.set(key, pct / 100)
  }
  if (/zero\s+BasisCarry/i.test(label) && !weights.has("BC")) {
    weights.set("BC", 0)
  }
  return weights.size > 0 ? weights : null
}

function publishedEngineEquity(profile: LiveProfile, key: string): number | null {
  const read = (value: unknown): number | null => {
    if (!isRecord(value)) return null
    return finiteNumber(value.equity_eur ?? value.equity ?? value.live_equity_eur ?? value.balance_eur)
  }

  if (isRecord(profile.engines)) {
    for (const [engineKey, value] of Object.entries(profile.engines)) {
      if (normalizeEngineKey(engineKey) === key) {
        const equity = read(value)
        if (equity !== null) return equity
      }
    }
  }
  if (Array.isArray(profile.engines)) {
    for (const item of profile.engines) {
      if (!isRecord(item)) continue
      const engineKey = normalizeEngineKey(String(item.key ?? item.engine ?? item.sleeve ?? item.name ?? ""))
      if (engineKey === key) {
        const equity = read(item)
        if (equity !== null) return equity
      }
    }
  }
  return null
}

function tradeEngineKey(row: unknown): EngineKey | null {
  if (!isRecord(row)) return null
  const raw = row.sleeve ?? row.engine ?? row.key
  if (typeof raw !== "string") return null
  return normalizeEngineKey(raw)
}

function tradeRealized(row: unknown): number {
  if (!isRecord(row)) return 0
  return finiteNumber(row.net_pnl ?? row.pnl_eur ?? row.realized_pnl_eur) ?? 0
}

function tradeUnrealized(row: unknown): number {
  if (!isRecord(row)) return 0
  return finiteNumber(row.unrealized_pnl_eur ?? row.pnl_eur) ?? 0
}

export function profileEquityEur(profile: LiveProfile): number {
  const last = profile.equity_curve[profile.equity_curve.length - 1]?.equity_eur
  if (Number.isFinite(profile.current_balance_eur)) return profile.current_balance_eur
  if (typeof last === "number" && Number.isFinite(last)) return last
  return profile.initial_capital_eur
}

export function buildEngineBreakdown(profileId: string, profile: LiveProfile): EngineBreakdown | null {
  const feedWeights = weightsFromFeed(profile)
  const labelWeights = weightsFromLabel(profile.label)
  const weights = feedWeights ?? labelWeights
  if (!weights) return null

  const weightSource = feedWeights ? "feed" : "label"
  const equity = profileEquityEur(profile)
  const bookEmpty = profile.open_positions.length === 0 && profile.closed_trades.length === 0
  const slices: EngineSlice[] = []

  for (const [key, weight] of weights) {
    const allocatedEur = equity * weight
    const realizedPnlEur = profile.closed_trades
      .filter((row) => tradeEngineKey(row) === key)
      .reduce<number>((sum, row) => sum + tradeRealized(row), 0)
    const unrealizedPnlEur = profile.open_positions
      .filter((row) => tradeEngineKey(row) === key)
      .reduce<number>((sum, row) => sum + tradeUnrealized(row), 0)
    const openCount = profile.open_positions.filter((row) => tradeEngineKey(row) === key).length
    const publishedEquity = publishedEngineEquity(profile, key)
    let liveEquityEur: number | null = publishedEquity
    if (liveEquityEur === null && bookEmpty) {
      liveEquityEur = allocatedEur
    }
    const pnlEur = realizedPnlEur + unrealizedPnlEur
    slices.push({
      key,
      label: engineLabel(key),
      weight,
      allocatedEur,
      liveEquityEur,
      realizedPnlEur,
      unrealizedPnlEur,
      pnlEur,
      pnlPct: allocatedEur !== 0 ? (pnlEur / allocatedEur) * 100 : null,
      openCount,
      status: openCount > 0 ? "Actif" : "Flat",
      weightSource,
    })
  }

  const missingEquity = slices.some((slice) => slice.liveEquityEur === null)
  return {
    profileId,
    profileEquityEur: equity,
    slices: sortSlices(slices),
    weightSource,
    equityNote: missingEquity
      ? "L'equity live par moteur n'est affichée que si le flux la publie. Le capital alloué reste le poids multiplié par l'equity actuelle du profil."
      : bookEmpty
        ? "Aucune position ni trade clos : l'equity live de chaque moteur est égale à son capital alloué, calculé à partir de l'equity réelle du profil."
        : "Equity live lue dans le flux, ou reconstituée uniquement lorsque le carnet du profil est vide.",
  }
}
