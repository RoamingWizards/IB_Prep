// Unsaved typing must survive closing the app. Every editor with a delayed autosave registers a "save now" function
// here. The desktop app asks the page to run them all before its window closes (electron/main.mjs waits for the
// answer), and the browser runs them on pagehide as a best effort.

type Flusher = () => unknown

const flushers = new Set<Flusher>()

/** Registers a function that writes any pending draft immediately. Returns the matching unregister function. */
export function registerFlush(fn: Flusher): () => void {
  flushers.add(fn)
  return () => {
    flushers.delete(fn)
  }
}

/** Runs every registered save and resolves once all of them have finished (or failed). */
export async function flushAll(): Promise<void> {
  await Promise.allSettled([...flushers].map((fn) => Promise.resolve().then(fn)))
}

declare global {
  interface Window {
    ibprepApp?: { onFlushRequest: (fn: () => Promise<void>) => void }
  }
}

let installed = false

/** Called once at start-up. */
export function installFlushHandlers() {
  if (installed || typeof window === "undefined") return
  installed = true
  window.ibprepApp?.onFlushRequest(flushAll)
  window.addEventListener("pagehide", () => void flushAll())
}
