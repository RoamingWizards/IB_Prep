import { useMemo, useRef, useState } from "react"
import { GlowButton } from "@/components/kit"
import { useContent } from "@/content/contentContext"
import { exampleText } from "@/content/examples"
import type { ContentPack } from "@/content/types"
import { parsePack } from "@/content/validate"
import { runAi, useAiStatus, type AiMessage } from "@/lib/ai"
import { buildGeneratorSystem, HELP_MODES, type HelpMode } from "@/lib/importHelp"
import { aiField, aiLabel, aiSelect } from "./fields"

const COUNTS = [5, 10, 20] as const
/** Rounds of "here are the validator's errors, fix them" before giving up. */
const REPAIRS = 2
const MAX_ERRORS_SENT = 40

/** Takes the JSON object out of a reply, tolerating code fences or a sentence around it. */
function extractJson(text: string): string {
  const start = text.indexOf("{")
  const end = text.lastIndexOf("}")
  return start >= 0 && end > start ? text.slice(start, end + 1) : text
}

const randomTag = () => Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => (b % 36).toString(36)).join("") + Date.now().toString(36).slice(-2)

interface Props {
  /** Shows a validated pack in the import preview; nothing is stored until the learner confirms there. */
  onPreview: (pack: ContentPack, warnings: string[], label: string) => void
}

/** Settings → Content: describe what to practise, and the learner's AI provider writes a pack for the normal import preview. */
export function AiGenerator({ onPreview }: Props) {
  const content = useContent()
  const { available, status } = useAiStatus()
  const [mode, setMode] = useState<HelpMode>("questions")
  const [count, setCount] = useState<number>(10)
  const [topic, setTopic] = useState("")
  const [state, setState] = useState<{ kind: "idle" } | { kind: "running"; chars: number; round: number } | { kind: "failed"; message: string; errors?: string[] }>({ kind: "idle" })
  const cancelRef = useRef<() => void>(() => {})

  const categories = useMemo(() => {
    const names = new Set<string>()
    for (const kind of ["question", "scenario"] as const) for (const e of content.exercisesFor(kind)) names.add(`${e.category} › ${e.subcategory}`)
    return [...names].sort().slice(0, 150)
  }, [content])

  if (!available || !status) return null

  async function generate() {
    const tag = randomTag()
    const concepts = [...content.conceptsById.values()].map((c) => ({ id: c.id, name: c.name }))
    const system = buildGeneratorSystem(mode, concepts, exampleText(mode), tag, mode === "questions" || mode === "scenarios" ? categories : [])
    const label = HELP_MODES.find((m) => m.id === mode)!.label
    const messages: AiMessage[] = [{ role: "user", content: `Create the pack about: ${topic.trim()}\n\nNumber of items: ${count}.` }]

    for (let round = 0; round <= REPAIRS; round++) {
      setState({ kind: "running", chars: 0, round })
      let chars = 0
      const run = runAi({ task: "generate", system, messages }, (t) => {
        chars += t.length
        setState({ kind: "running", chars, round })
      })
      cancelRef.current = run.cancel
      const result = await run.done
      if (!result.ok) return setState({ kind: "failed", message: result.message })
      if (result.truncated) return setState({ kind: "failed", message: "The reply was cut off before the pack was complete. Ask for fewer items and try again." })

      const parsed = parsePack(extractJson(result.text), content.known)
      if (parsed.ok) {
        const pack = { ...parsed.pack, title: `AI-generated: ${parsed.pack.title ?? label}`, description: `Generated with ${status!.model} from: ${topic.trim()}`.slice(0, 500) }
        setState({ kind: "idle" })
        return onPreview(pack, parsed.warnings, `AI-generated ${label.toLowerCase()} (${status!.model})`)
      }
      if (round === REPAIRS) return setState({ kind: "failed", message: "The provider's pack still did not pass the app's checks after two corrections, so nothing was imported.", errors: parsed.errors })
      messages.push(
        { role: "assistant", content: result.text },
        { role: "user", content: `The app's validator rejected that pack:\n${parsed.errors.slice(0, MAX_ERRORS_SENT).map((e) => `- ${e}`).join("\n")}\n\nReply with the complete corrected JSON only, fixing every error.` },
      )
    }
  }

  const running = state.kind === "running"
  return (
    <section className="mt-6 border-t border-[var(--hairline)] pt-6" data-testid="ai-generator">
      <h3 className="font-display text-base font-bold tracking-tight">Generate with AI</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        Describe what you want to practise. Your AI provider writes a pack in the app's format, the app checks it with the same validator as a file import, and you review it in the
        preview before anything is saved. The validator checks the format, not the finance, so read the items before relying on them.
      </p>

      {!status.ready ? (
        <p className="mt-4 text-sm">
          {status.enabled ? `The AI assistant is not set up yet: ${status.problem}` : "The AI assistant is off."}{" "}
          <a href="#ai-settings" className="text-primary underline underline-offset-4">
            Open Settings → AI
          </a>
        </p>
      ) : (
        <form
          className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_minmax(0,9rem)]"
          onSubmit={(e) => {
            e.preventDefault()
            if (!running && topic.trim()) void generate()
          }}
        >
          <div className="md:col-span-3">
            <label htmlFor="ai-topic" className={aiLabel}>
              What should the pack cover?
            </label>
            <textarea
              id="ai-topic"
              rows={3}
              className={aiField}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={2000}
              placeholder="For example: LBO returns questions for a first-round interview, mixing conceptual and quick numerical ones."
              disabled={running}
              data-testid="ai-topic"
            />
          </div>
          <div>
            <label htmlFor="ai-mode" className={aiLabel}>
              Type
            </label>
            <select id="ai-mode" className={aiSelect} value={mode} onChange={(e) => setMode(e.target.value as HelpMode)} disabled={running} data-testid="ai-mode">
              {HELP_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ai-count" className={aiLabel}>
              How many
            </label>
            <select id="ai-count" className={aiSelect} value={count} onChange={(e) => setCount(Number(e.target.value))} disabled={running} data-testid="ai-count">
              {COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n} items
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            {running ? (
              <GlowButton className="h-10 w-full text-sm" onClick={() => cancelRef.current()} data-testid="ai-stop">
                Stop
              </GlowButton>
            ) : (
              <GlowButton type="submit" tone="blue" solid className="h-10 w-full text-sm" disabled={!topic.trim()} data-testid="ai-generate">
                Generate
              </GlowButton>
            )}
          </div>
        </form>
      )}

      <div aria-live="polite">
        {state.kind === "running" && (
          <p className="mt-4 font-mono text-xs text-muted-foreground" data-testid="ai-progress">
            {state.round > 0 ? `Correcting ${state.round} of ${REPAIRS}` : "Writing"} · {state.chars.toLocaleString("en-GB")} characters
          </p>
        )}
        {state.kind === "failed" && (
          <div className="mt-4 text-sm" data-testid="ai-failed">
            <p className="text-destructive">{state.message}</p>
            {state.errors && (
              <ul className="thin-scroll mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-muted-foreground">
                {state.errors.slice(0, 20).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
