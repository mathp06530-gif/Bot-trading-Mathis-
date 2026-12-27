import { useCallback, useEffect, useState } from "react"
import { fetchPaperLiveState, type PaperLiveState } from "@/lib/live"

type LiveStatus = "loading" | "ready" | "error"

export function usePaperLive() {
  const [status, setStatus] = useState<LiveStatus>("loading")
  const [data, setData] = useState<PaperLiveState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fetchedAt, setFetchedAt] = useState<string | null>(null)

  const refresh = useCallback(async (signal?: AbortSignal) => {
    setStatus((current) => (current === "ready" ? "ready" : "loading"))
    try {
      const next = await fetchPaperLiveState(signal)
      if (signal?.aborted) return
      setData(next)
      setError(null)
      setStatus("ready")
      setFetchedAt(new Date().toISOString())
    } catch (cause) {
      if (signal?.aborted) return
      const message = cause instanceof Error ? cause.message : "Flux live indisponible"
      setError(message)
      setStatus("error")
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void refresh(controller.signal)
    const timer = window.setInterval(() => {
      void refresh()
    }, 60_000)
    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [refresh])

  return { status, data, error, fetchedAt, refresh }
}
