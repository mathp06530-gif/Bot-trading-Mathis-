const FAPI_HOST = "https://fapi.binance.com"
const WWW_HOST = "https://www.binance.com"

let fapiUnavailable = false
let probe: Promise<void> | null = null

export function markFapiUnavailable(): void {
  fapiUnavailable = true
}

export function usdmRestHosts(): string[] {
  return fapiUnavailable ? [WWW_HOST] : [FAPI_HOST, WWW_HOST]
}

export async function prepareUsdmHost(signal: AbortSignal): Promise<void> {
  if (fapiUnavailable) return
  if (!probe) {
    probe = (async () => {
      try {
        const response = await fetch(`${FAPI_HOST}/fapi/v1/ping`, { signal, cache: "no-store" })
        if (!response.ok) markFapiUnavailable()
      } catch (cause) {
        if (signal.aborted) throw cause
        markFapiUnavailable()
      }
    })()
  }
  await probe
}
