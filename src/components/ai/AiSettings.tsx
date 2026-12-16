import { useState } from "react"
import { GlowButton, Panel } from "@/components/kit"
import { clearAiKey, configureAi, runAi, setAiKey, useAiStatus, type AiProvider, type AiStatus } from "@/lib/ai"
import { aiField, aiLabel, aiSelect } from "./fields"

const ORDER: AiProvider[] = ["anthropic", "openai", "compatible", "ollama"]
const MODEL_HINT: Partial<Record<AiProvider, string>> = {
  anthropic: "Claude Opus 5.5 gives the strongest answers. Sonnet 5.5 and Haiku 5.5 cost less per question.",
  openai: "Enter the exact model name from your OpenAI account.",
  compatible: "Enter the model name your service expects.",
  ollama: "The name of a model you have pulled in Ollama, for example the one shown by “ollama list”.",
}

/** Settings → AI: choose a provider, store its key in the Keychain, and test the connection. */
export function AiSettings() {
  const { available, status } = useAiStatus()

  if (!available) {
    return (
      <Panel className="p-6" id="ai-settings">
        <h2 className="font-display text-lg font-bold tracking-tight">AI assistant</h2>
        <p className="mt-2 text-sm text-muted-foreground">AI features are available in the Superday desktop app. In the browser the app stays fully offline.</p>
      </Panel>
    )
  }
  if (!status) return null
  return <AiSettingsForm status={status} />
}

function AiSettingsForm({ status }: { status: AiStatus }) {
  const [provider, setProvider] = useState<AiProvider>(status.provider)
  const info = status.providers[provider]
  const [model, setModel] = useState(status.models[provider] ?? "")
  const [baseURL, setBaseURL] = useState(status.baseURLs[provider] ?? "")
  const [key, setKey] = useState("")
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // Switching provider shows that provider's saved model and address.
  function pick(next: AiProvider) {
    setProvider(next)
    setModel(status.models[next] ?? "")
    setBaseURL(status.baseURLs[next] ?? "")
    setKey("")
  }

  async function save() {
    setBusy(true)
    setMessage(null)
    const result = await configureAi({ provider, model, ...(provider === "compatible" || provider === "ollama" ? { baseURL } : {}) })
    if (result.ok && key.trim()) {
      const saved = await setAiKey(provider, key)
      if (!saved.ok) setMessage({ tone: "error", text: saved.message })
      else setKey("")
    }
    if (!result.ok) setMessage({ tone: "error", text: result.message })
    else setMessage((m) => m ?? { tone: "ok", text: "Saved." })
    setBusy(false)
  }

  async function toggle() {
    setMessage(null)
    const result = await configureAi({ enabled: !status.enabled })
    if (!result.ok) setMessage({ tone: "error", text: result.message })
  }

  async function test() {
    setBusy(true)
    setMessage({ tone: "ok", text: "Testing…" })
    const { done } = runAi({ task: "test", system: "You are a connection test. Reply with the single word OK.", messages: [{ role: "user", content: "Connection test." }] })
    const result = await done
    setMessage(result.ok ? { tone: "ok", text: `Connected. ${status.model} replied.` } : { tone: "error", text: result.message })
    setBusy(false)
  }

  const dirty = provider !== status.provider || model !== (status.models[provider] ?? "") || baseURL !== (status.baseURLs[provider] ?? "") || key.trim() !== ""
  const showAddress = provider === "compatible" || provider === "ollama"

  return (
    <Panel className="p-6" id="ai-settings" data-testid="ai-settings">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight">AI assistant</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Optional. Connect your own AI provider account to generate content packs (Settings → Content) and to ask about an exercise while you study. Nothing is sent until you
            use one of those features, and then only to the provider you choose here: the exercise you are looking at and what you type. You pay the provider for what you use.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="status-tag" style={{ "--tag": status.ready ? "var(--easy-rgb)" : "var(--text-rgb)" } as React.CSSProperties} data-testid="ai-state">
            {status.ready ? "On" : status.enabled ? "Needs setup" : "Off"}
          </span>
          <GlowButton className="h-10 px-4 text-sm" onClick={() => void toggle()} data-testid="ai-toggle">
            {status.enabled ? "Turn off" : "Turn on"}
          </GlowButton>
        </div>
      </div>

      <form
        className="mt-6 grid gap-5 border-t border-[var(--hairline)] pt-6 lg:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div>
          <label htmlFor="ai-provider" className={aiLabel}>
            Provider
          </label>
          <select id="ai-provider" className={aiSelect} value={provider} onChange={(e) => pick(e.target.value as AiProvider)} data-testid="ai-provider">
            {ORDER.map((p) => (
              <option key={p} value={p}>
                {status.providers[p].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ai-model" className={aiLabel}>
            Model
          </label>
          <input id="ai-model" className={aiField} value={model} onChange={(e) => setModel(e.target.value)} list="ai-model-options" autoComplete="off" spellCheck={false} data-testid="ai-model" />
          <datalist id="ai-model-options">
            {info.models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <p className="mt-1.5 text-xs text-muted-foreground">{MODEL_HINT[provider]}</p>
        </div>

        {showAddress && (
          <div>
            <label htmlFor="ai-url" className={aiLabel}>
              Service address
            </label>
            <input
              id="ai-url"
              className={aiField}
              value={baseURL}
              onChange={(e) => setBaseURL(e.target.value)}
              placeholder={info.baseURL || "https://api.example.com/v1"}
              autoComplete="off"
              spellCheck={false}
              data-testid="ai-url"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {provider === "ollama" ? `Leave empty for ${info.baseURL}.` : "The address of its OpenAI-compatible API, ending in /v1. Must start with https://."}
            </p>
          </div>
        )}

        {info.needsKey && (
          <div>
            <label htmlFor="ai-key" className={aiLabel}>
              API key {status.hasKey[provider] && <span className="text-foreground">· saved in the Keychain</span>}
            </label>
            <div className="flex gap-2">
              <input
                id="ai-key"
                type="password"
                className={aiField}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={status.hasKey[provider] ? "Enter a new key to replace it" : "Paste your key"}
                autoComplete="off"
                spellCheck={false}
                disabled={!status.encryption}
                data-testid="ai-key"
              />
              {status.hasKey[provider] && (
                <GlowButton
                  className="h-10 shrink-0 px-4 text-sm"
                  onClick={() => void clearAiKey(provider).then((r) => setMessage(r.ok ? { tone: "ok", text: "Key removed." } : { tone: "error", text: r.message }))}
                  data-testid="ai-key-remove"
                >
                  Remove
                </GlowButton>
              )}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {status.encryption
                ? "Encrypted with this Mac's Keychain. It is never shown again, never included in backups and never sent anywhere except the provider."
                : "This Mac's Keychain is unavailable, so a key cannot be stored safely."}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--hairline)] pt-5 lg:col-span-2">
          <GlowButton type="submit" tone="blue" solid className="h-10 px-5 text-sm" disabled={busy || !dirty} data-testid="ai-save">
            Save
          </GlowButton>
          <GlowButton className="h-10 px-5 text-sm" disabled={busy || dirty || !status.ready} onClick={() => void test()} data-testid="ai-test">
            Test connection
          </GlowButton>
          <p role="status" className={message?.tone === "error" ? "text-sm text-destructive" : "text-sm text-muted-foreground"} data-testid="ai-message">
            {message?.text ?? (status.enabled && status.problem ? `Still needed: ${status.problem}` : !status.enabled ? "Turn the assistant on to use it." : "")}
          </p>
        </div>
      </form>
    </Panel>
  )
}
