import { useEffect, useState } from "react"
import { formatParisClock } from "@/lib/format"

export function ParisClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <time className="num text-xs text-muted-foreground" dateTime={now.toISOString()}>
      {formatParisClock(now)} · Europe/Paris
    </time>
  )
}
