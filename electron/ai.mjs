// Optional AI features: the learner's own provider and API key. Everything here runs in the main process, so
// the page never sees the key and the page's own network block stays absolute; only runChat talks to the
// provider, and only to the provider the learner chose. Off until a provider is set up in Settings → AI.
import { app, ipcMain, safeStorage } from "electron"
import fs from "node:fs"
import path from "node:path"
import { AiError, checkBaseURL, DEFAULT_MODEL, PROVIDERS, runChat } from "./ai-core.mjs"

const settingsFile = () => path.join(app.getPath("userData"), "ai-settings.json")
// Keys are encrypted with the macOS Keychain (Electron safeStorage) and never written in plain text.
const keysFile = () => path.join(app.getPath("userData"), "ai-keys.bin")

const MAX_SYSTEM = 400_000
const MAX_MESSAGE = 200_000
const MAX_MESSAGES = 40

const DEFAULTS = { enabled: false, provider: "anthropic", models: { ...DEFAULT_MODEL }, baseURLs: {} }

function readSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFile(), "utf8"))
    return { ...DEFAULTS, ...s, models: { ...DEFAULTS.models, ...s.models }, baseURLs: { ...s.baseURLs } }
  } catch {
    return { ...DEFAULTS, models: { ...DEFAULTS.models } }
  }
}
const writeSettings = (s) => fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2))

function readKeys() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return {}
    return JSON.parse(safeStorage.decryptString(fs.readFileSync(keysFile())))
  } catch {
    return {}
  }
}
function writeKeys(keys) {
  if (!safeStorage.isEncryptionAvailable()) throw new AiError("storage", "This Mac's Keychain is not available, so the key cannot be stored safely.")
  if (Object.keys(keys).length === 0) return fs.rmSync(keysFile(), { force: true })
  fs.writeFileSync(keysFile(), safeStorage.encryptString(JSON.stringify(keys)), { mode: 0o600 })
}

function status() {
  const s = readSettings()
  const keys = readKeys()
  const hasKey = Object.fromEntries(Object.keys(PROVIDERS).map((p) => [p, Boolean(keys[p])]))
  const spec = PROVIDERS[s.provider]
  const model = s.models[s.provider] ?? ""
  const baseURL = s.baseURLs[s.provider] ?? spec?.baseURL ?? ""
  let problem = null
  if (!spec) problem = "Choose a provider."
  else if (!model) problem = "Choose a model."
  else if (spec.needsKey && !hasKey[s.provider] && s.provider !== "compatible") problem = "Add an API key."
  else if (s.provider === "compatible" && !baseURL) problem = "Add the service address."
  return {
    enabled: s.enabled,
    ready: s.enabled && !problem,
    problem,
    provider: s.provider,
    model,
    baseURL,
    models: s.models,
    baseURLs: s.baseURLs,
    hasKey,
    encryption: safeStorage.isEncryptionAvailable(),
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, { label: p.label, needsKey: p.needsKey, baseURL: p.baseURL, models: p.models }])),
  }
}

const fail = (err) => ({ ok: false, code: err instanceof AiError ? err.code : "provider", message: err instanceof Error ? err.message : String(err) })
const str = (v, max) => typeof v === "string" && v.length <= max

export function registerAi({ origin }) {
  // Only the app's own page may use these channels.
  const trusted = (e) => typeof e.senderFrame?.url === "string" && e.senderFrame.url.startsWith(origin + "/")
  const running = new Map()
  // Development only: point Anthropic requests at a local test server.
  const anthropicTestURL = !app.isPackaged ? process.env.IB_PREP_AI_TEST_ANTHROPIC_URL : undefined

  ipcMain.handle("ai:status", (e) => (trusted(e) ? status() : null))

  ipcMain.handle("ai:configure", (e, patch) => {
    if (!trusted(e) || typeof patch !== "object" || !patch) return fail(new AiError("request", "Bad request."))
    try {
      const s = readSettings()
      if ("enabled" in patch) s.enabled = patch.enabled === true
      if ("provider" in patch) {
        if (!PROVIDERS[patch.provider]) throw new AiError("config", "Unknown provider.")
        s.provider = patch.provider
      }
      if ("model" in patch) {
        if (!str(patch.model, 200)) throw new AiError("config", "Model names are at most 200 characters.")
        s.models[s.provider] = patch.model.trim()
      }
      if ("baseURL" in patch) {
        if (!str(patch.baseURL, 500)) throw new AiError("config", "Bad address.")
        if (patch.baseURL.trim() === "") delete s.baseURLs[s.provider]
        else s.baseURLs[s.provider] = checkBaseURL(patch.baseURL.trim())
      }
      writeSettings(s)
      return { ok: true, status: status() }
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle("ai:set-key", (e, req) => {
    if (!trusted(e) || !PROVIDERS[req?.provider] || !str(req?.key, 1000) || !req.key.trim()) return fail(new AiError("request", "Enter a key."))
    try {
      writeKeys({ ...readKeys(), [req.provider]: req.key.trim() })
      return { ok: true, status: status() }
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle("ai:clear-key", (e, provider) => {
    if (!trusted(e) || !PROVIDERS[provider]) return fail(new AiError("request", "Bad request."))
    try {
      const keys = readKeys()
      delete keys[provider]
      writeKeys(keys)
      return { ok: true, status: status() }
    } catch (err) {
      return fail(err)
    }
  })

  ipcMain.handle("ai:run", async (e, req) => {
    if (!trusted(e)) return fail(new AiError("request", "Bad request."))
    const { id, system, messages, task } = req ?? {}
    const valid =
      str(id, 100) &&
      str(system, MAX_SYSTEM) &&
      ["ask", "generate", "test"].includes(task) &&
      Array.isArray(messages) &&
      messages.length > 0 &&
      messages.length <= MAX_MESSAGES &&
      messages.every((m, i) => m && (m.role === (i % 2 === 0 ? "user" : "assistant")) && str(m.content, MAX_MESSAGE) && m.content.trim()) &&
      messages.length % 2 === 1
    if (!valid) return fail(new AiError("request", "The request was not in the expected form."))
    const s = status()
    if (!s.enabled) return fail(new AiError("config", "AI is turned off. Turn it on in Settings → AI."))
    if (s.problem) return fail(new AiError("config", `AI is not set up yet: ${s.problem} (Settings → AI)`))

    const controller = new AbortController()
    running.set(id, controller)
    const sender = e.sender
    try {
      const out = await runChat({
        provider: s.provider,
        model: s.model,
        baseURL: s.provider === "anthropic" ? anthropicTestURL : s.baseURL,
        apiKey: readKeys()[s.provider],
        system,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        task,
        signal: controller.signal,
        onText: (text) => {
          if (!sender.isDestroyed()) sender.send("ai:text", { id, text })
        },
      })
      return { ok: true, text: out.text, truncated: out.truncated }
    } catch (err) {
      return fail(err)
    } finally {
      running.delete(id)
    }
  })

  ipcMain.handle("ai:cancel", (e, id) => {
    if (trusted(e)) running.get(id)?.abort()
  })
}
