import { useCallback, useEffect, useState } from "react"
import { computeRegime, fetchPerpRows, type MarketRegime, type PerpRow } from "@/lib/perpsMarket"

export function usePerpsRadar(symbols: string[]) {
  const [rows, setRows] = useState<PerpRow[]>([])
  const [regime, setRegime] = useState<MarketRegime | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const key = symbols.join(",")

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const controller = signal ? null : new AbortController()
      const active = signal ?? controller?.signal
      if (!active) return
      setStatus((current) => (current === "ready" ? "ready" : "loading"))
      try {
        const next = await fetchPerpRows(key.split(",").filter(Boolean), active)
        if (active.aborted) return
        setRows(next)
        setRegime(computeRegime(next))
        setError(null)
        setStatus("ready")
        setUpdatedAt(new Date().toISOString())
      } catch (cause) {
        if (active.aborted) return
        setError(cause instanceof Error ? cause.message : "Radar perps indisponible")
        setStatus("error")
      }
    },
    [key],
  )

  useEffect(() => {
    const controller = new AbortController()
    void refresh(controller.signal)
    const timer = window.setInterval(() => {
      void refresh(controller.signal)
    }, 30_000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [refresh])

  return { rows, regime, status, error, updatedAt, refresh }
}
