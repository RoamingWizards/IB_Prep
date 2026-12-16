// Talks to the learner's own LLM provider. No Electron imports, so it runs under plain Node for tests.
// Anthropic goes through the official SDK; OpenAI, other OpenAI-compatible services and Ollama share one
// chat-completions path. The key arrives as an argument and is never logged or returned.
import Anthropic from "@anthropic-ai/sdk"

export const PROVIDERS = {
  anthropic: { label: "Anthropic (Claude)", needsKey: true, baseURL: "https://api.anthropic.com", models: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] },
  openai: { label: "OpenAI", needsKey: true, baseURL: "https://api.openai.com/v1", models: [] },
  compatible: { label: "Another OpenAI-compatible service", needsKey: true, baseURL: "", models: [] },
  ollama: { label: "Ollama (models on this Mac)", needsKey: false, baseURL: "http://localhost:11434/v1", models: [] },
}
export const DEFAULT_MODEL = { anthropic: "claude-opus-5-5" }

/** Per task: how long a reply may be and how hard the model should think. */
export const TASKS = {
  test: { maxTokens: 2048, effort: "low" },
  ask: { maxTokens: 16000, effort: "medium" },
  generate: { maxTokens: 64000, effort: "high" },
}

// Models that accept the server-side refusal fallback, and the effort setting.
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-1", "claude-fable-5-2"])
const EFFORT_MODEL = /^claude-(?:(?:opus|sonnet|haiku|fable|mythos)-5|opus-4-[5-8]|sonnet-4-6)/

export class AiError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

/** Accepts https anywhere, and plain http only for this Mac (Ollama and other local servers). */
export function checkBaseURL(raw) {
  let u
  try {
    u = new URL(raw)
  } catch {
    throw new AiError("config", "The service address is not a valid URL.")
  }
  const local = u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "::1" || u.hostname === "[::1]"
  if (u.protocol !== "https:" && !(u.protocol === "http:" && local)) throw new AiError("config", "The service address must start with https:// (plain http:// is allowed only for this Mac).")
  if (u.username || u.password) throw new AiError("config", "Put the key in the key field, not in the address.")
  return u.toString().replace(/\/$/, "")
}

/**
 * Runs one request and streams text through onText. Resolves to { text, truncated }.
 * messages: [{ role: "user" | "assistant", content: string }], starting and ending with "user".
 */
export async function runChat({ provider, model, baseURL, apiKey, system, messages, task = "ask", signal, onText = () => {} }) {
  const spec = PROVIDERS[provider]
  if (!spec) throw new AiError("config", "Choose an AI provider in Settings.")
  if (!model) throw new AiError("config", "Choose a model in Settings → AI.")
  if (spec.needsKey && !apiKey && provider !== "compatible") throw new AiError("config", `Add your ${spec.label} API key in Settings → AI.`)
  const limits = TASKS[task] ?? TASKS.ask
  if (provider === "anthropic") return runAnthropic({ model, baseURL, apiKey, system, messages, limits, signal, onText })
  return runCompatible({ model, baseURL: checkBaseURL(baseURL || spec.baseURL), apiKey, system, messages, signal, onText, label: spec.label })
}

async function runAnthropic({ model, baseURL, apiKey, system, messages, limits, signal, onText }) {
  const client = new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}) })
  const params = {
    model,
    max_tokens: limits.maxTokens,
    // The system prompt is the same on every request of a kind, so it is cached.
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages,
    ...(EFFORT_MODEL.test(model) ? { output_config: { effort: limits.effort } } : {}),
    // If a safety check declines a request, the API retries it on a suitable model instead of stopping.
    ...(FALLBACK_MODELS.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
  }
  try {
    const stream = client.beta.messages.stream(params, { signal })
    let text = ""
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        text += event.delta.text
        onText(event.delta.text)
      }
    }
    const final = await stream.finalMessage()
    if (final.stop_reason === "refusal") throw new AiError("refused", "The model declined to answer this request.")
    return { text, truncated: final.stop_reason === "max_tokens" }
  } catch (err) {
    throw anthropicError(err, model, signal)
  }
}

function anthropicError(err, model, signal) {
  if (err instanceof AiError) return err
  if (signal?.aborted || err instanceof Anthropic.APIUserAbortError) return new AiError("cancelled", "Stopped.")
  if (err instanceof Anthropic.AuthenticationError) return new AiError("auth", "Anthropic rejected the API key. Check it in Settings → AI.")
  if (err instanceof Anthropic.PermissionDeniedError) return new AiError("auth", `This API key cannot use ${model}.`)
  if (err instanceof Anthropic.NotFoundError) return new AiError("model", `Anthropic does not recognise the model "${model}". Pick another in Settings → AI.`)
  if (err instanceof Anthropic.RateLimitError) return new AiError("rate", "Anthropic is rate limiting this key. Wait a minute and try again.")
  if (err instanceof Anthropic.BadRequestError) {
    const msg = err.error?.error?.message ?? err.message
    if (/credit balance/i.test(msg)) return new AiError("credit", "Your Anthropic account has no credit left. Add some under Billing in the Claude Console.")
    return new AiError("request", `Anthropic refused the request: ${msg}`)
  }
  if (err instanceof Anthropic.APIConnectionError) return new AiError("network", "Could not reach Anthropic. Check your internet connection.")
  if (err instanceof Anthropic.APIError) return new AiError("provider", `Anthropic returned an error (${err.status ?? "unknown"}). Try again shortly.`)
  return new AiError("provider", err instanceof Error ? err.message : String(err))
}

async function runCompatible({ model, baseURL, apiKey, system, messages, signal, onText, label }) {
  let res
  try {
    res = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, stream: true, messages: [{ role: "system", content: system }, ...messages] }),
    })
  } catch {
    if (signal?.aborted) throw new AiError("cancelled", "Stopped.")
    throw new AiError("network", `Could not reach ${label} at ${baseURL}.${/^http:\/\//.test(baseURL) ? " Is it running?" : " Check your internet connection."}`)
  }
  if (!res.ok) {
    let detail = ""
    try {
      const body = await res.json()
      detail = body?.error?.message ?? body?.message ?? ""
    } catch {
      /* no JSON body */
    }
    if (res.status === 401 || res.status === 403) throw new AiError("auth", `${label} rejected the API key. Check it in Settings → AI.`)
    if (res.status === 404) throw new AiError("model", `${label} does not recognise the model "${model}"${detail ? `: ${detail}` : "."}`)
    if (res.status === 429) throw new AiError("rate", `${label} is rate limiting this key, or its quota is used up.${detail ? ` ${detail}` : ""}`)
    throw new AiError("provider", `${label} returned an error (${res.status})${detail ? `: ${detail}` : "."}`)
  }

  let text = ""
  let truncated = false
  let buffer = ""
  const decoder = new TextDecoder()
  try {
    for await (const chunk of res.body) {
      buffer += decoder.decode(chunk, { stream: true })
      let nl
      while ((nl = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, nl).trim()
        buffer = buffer.slice(nl + 1)
        if (!line.startsWith("data:")) continue
        const data = line.slice(5).trim()
        if (data === "[DONE]") continue
        let event
        try {
          event = JSON.parse(data)
        } catch {
          continue
        }
        if (event.error) throw new AiError("provider", `${label}: ${event.error.message ?? "error while answering"}`)
        const choice = event.choices?.[0]
        const piece = choice?.delta?.content
        if (typeof piece === "string" && piece) {
          text += piece
          onText(piece)
        }
        if (choice?.finish_reason === "length") truncated = true
      }
    }
  } catch (err) {
    if (err instanceof AiError) throw err
    if (signal?.aborted) throw new AiError("cancelled", "Stopped.")
    throw new AiError("network", `The connection to ${label} dropped while it was answering.`)
  }
  return { text, truncated }
}
