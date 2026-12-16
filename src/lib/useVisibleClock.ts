import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Time spent on something, counting only while the app is visible and `running` is true. Starts from `initialMs`
 * (time already banked, for example before a restart). `read()` gives the exact figure for saving.
 */
export function useVisibleClock(initialMs: number, running: boolean) {
  const banked = useRef(initialMs)
  const since = useRef<number | null>(null)
  const [shown, setShown] = useState(initialMs)
  const read = useCallback(() => banked.current + (since.current === null ? 0 : performance.now() - since.current), [])

  useEffect(() => {
    const pause = () => {
      if (since.current !== null) {
        banked.current += performance.now() - since.current
        since.current = null
      }
    }
    const resume = () => {
      if (since.current === null && running && document.visibilityState === "visible") since.current = performance.now()
    }
    resume()
    const tick = window.setInterval(() => setShown(read()), 250)
    const onVisibility = () => (document.visibilityState === "hidden" ? pause() : resume())
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      pause()
      setShown(banked.current)
      window.clearInterval(tick)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [running, read])

  return { ms: shown, read }
}
