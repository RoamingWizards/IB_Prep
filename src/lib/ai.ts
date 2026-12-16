// The page's side of the optional AI features. The desktop app exposes `window.ibprepAI` (electron/preload.cjs);
// in a plain browser there is no bridge, so AI features stay hidden. Keys never reach this side.
import { useEffect, useState } from "react"

export type AiProvider = "anthropic" | "openai" | "compatible" | "ollama"
export type AiTask = "ask" | "generate" | "test"

export interface AiMessage {
  role: "user" | "assistant"
  content: string
}

export interface AiProviderInfo {
  label: string
  needsKey: boolean
  baseURL: string
  models: string[]
}

export interface AiStatus {
  enabled: boolean
  /** Turned on and fully set up. */
  ready: boolean
  /** What is still missing, if anything. */
  problem: string | null
  provider: AiProvider
  model: string
  baseURL: string
  models: Partial<Record<AiProvider, string>>
  baseURLs: Partial<Record<AiProvider, string>>
  hasKey: Record<AiProvider, boolean>
  /** Whether the Keychain is available to store keys. */
  encryption: boolean
  providers: Record<AiProvider, AiProviderInfo>
}

export type AiResult = { ok: true; text: string; truncated: boolean } | { ok: false; code: string; message: string }
type Change = { ok: true; status: AiStatus } | { ok: false; code: string; message: string }

interface Bridge {
  status: () => Promise<AiStatus | null>
  configure: (patch: Partial<{ enabled: boolean; provider: AiProvider; model: string; baseURL: string }>) => Promise<Change>
  setKey: (provider: AiProvider, key: string) => Promise<Change>
  clearKey: (provider: AiProvider) => Promise<Change>
  run: (id: string, request: { system: string; messages: AiMessage[]; task: AiTask }, onText: (text: string) => void) => Promise<AiResult>
  cancel: (id: string) => Promise<void>
}

declare global {
  interface Window {
    ibprepAI?: Bridge
  }
}

export const aiBridge = (): Bridge | undefined => window.ibprepAI

const CHANGED = "ibprep-ai-changed"

async function change(call: Promise<Change>): Promise<Change> {
  const result = await call
  if (result.ok) window.dispatchEvent(new Event(CHANGED))
  return result
}
export const configureAi = (patch: Parameters<Bridge["configure"]>[0]) => change(aiBridge()!.configure(patch))
export const setAiKey = (provider: AiProvider, key: string) => change(aiBridge()!.setKey(provider, key))
export const clearAiKey = (provider: AiProvider) => change(aiBridge()!.clearKey(provider))

/** Current AI status; null in a browser (no desktop bridge) or while loading. Refreshes when Settings change it. */
export function useAiStatus(): { available: boolean; status: AiStatus | null } {
  const bridge = aiBridge()
  const [status, setStatus] = useState<AiStatus | null>(null)
  useEffect(() => {
    if (!bridge) return
    let live = true
    const load = () => void bridge.status().then((s) => live && setStatus(s))
    load()
    window.addEventListener(CHANGED, load)
    return () => {
      live = false
      window.removeEventListener(CHANGED, load)
    }
  }, [bridge])
  return { available: Boolean(bridge), status }
}

/** Starts a request. `onText` receives the reply as it streams; `cancel` stops it. */
export function runAi(request: { system: string; messages: AiMessage[]; task: AiTask }, onText: (text: string) => void = () => {}): { cancel: () => void; done: Promise<AiResult> } {
  const bridge = aiBridge()
  if (!bridge) return { cancel: () => {}, done: Promise.resolve({ ok: false, code: "config", message: "AI features work in the desktop app only." }) }
  const id = crypto.randomUUID()
  return { cancel: () => void bridge.cancel(id), done: bridge.run(id, request, onText) }
}
