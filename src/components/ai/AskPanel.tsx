import { useEffect, useRef, useState } from "react"
import { MessageCircleQuestion, X } from "lucide-react"
import { GlowButton } from "@/components/kit"
import { runAi, useAiStatus, type AiMessage } from "@/lib/ai"
import { TUTOR_SYSTEM, tutorOpening } from "@/lib/aiPrompts"
import { cn } from "@/lib/utils"
import { aiField } from "./fields"

interface Props {
  /** The exercise in plain text (see describeExercise): sent with the first question only. */
  context: string
  /** One-click questions offered before the learner types their own. */
  suggestions: string[]
  className?: string
}

/**
 * "Ask AI" about the exercise on screen, answered by the learner's own provider. Hidden in the browser.
 * The conversation lives only here: it is never saved and never counts towards results or mastery.
 * Give it a `key` per exercise so a new exercise starts a new conversation.
 */
export function AskPanel({ context, suggestions, className }: Props) {
  const { available, status } = useAiStatus()
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<{ asked: string; answer: string; failed?: boolean }[]>([])
  const [history, setHistory] = useState<AiMessage[]>([])
  const [draft, setDraft] = useState("")
  const [cancel, setCancel] = useState<(() => void) | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // A block body: scrollIntoView returns a promise in current Chromium, which must not become the effect's cleanup.
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [turns])
  if (!available || !status) return null

  async function ask(question: string) {
    const q = question.trim()
    if (!q || cancel) return
    setDraft("")
    const messages: AiMessage[] = [...history, { role: "user", content: history.length === 0 ? tutorOpening(context, q) : q }]
    setTurns((t) => [...t, { asked: q, answer: "" }])
    const run = runAi({ task: "ask", system: TUTOR_SYSTEM, messages }, (piece) => setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer: turn.answer + piece } : turn))))
    setCancel(() => run.cancel)
    const result = await run.done
    setCancel(null)
    if (result.ok) {
      setHistory([...messages, { role: "assistant", content: result.text + (result.truncated ? "\n[cut off]" : "") }])
      if (result.truncated) setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer: turn.answer + "\n\n(The reply was cut off.)" } : turn)))
    } else {
      // A failed question is shown but left out of the conversation sent next time.
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer: turn.answer ? `${turn.answer}\n\n${result.message}` : result.message, failed: true } : turn)))
    }
  }

  if (!open) {
    return (
      <GlowButton className={cn("h-9 px-3.5 text-xs", className)} onClick={() => setOpen(true)} onMouseUp={(e) => e.currentTarget.blur()} data-testid="ask-open">
        <MessageCircleQuestion className="size-4" aria-hidden />
        Ask AI
      </GlowButton>
    )
  }

  return (
    <section aria-label="Ask AI" className={cn("rounded-sm border border-[var(--hairline)] bg-[var(--inset)]", className)} data-testid="ask-panel">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--hairline)] px-4 py-2.5">
        <p className="mono-label">Ask AI · {status.model}</p>
        <button
          type="button"
          aria-label="Close"
          onClick={() => {
            cancel?.()
            setOpen(false)
          }}
          className="rounded-sm p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          data-testid="ask-close"
        >
          <X className="size-4" />
        </button>
      </div>

      {!status.ready ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          {status.enabled ? `The AI assistant is not set up yet: ${status.problem}` : "The AI assistant is off."} Set it up in Settings → AI.
        </p>
      ) : (
        <div className="space-y-4 px-4 py-4">
          {turns.length > 0 && (
            <div className="thin-scroll max-h-[28rem] space-y-5 overflow-y-auto pr-1" aria-live="polite" data-testid="ask-transcript">
              {turns.map((t, i) => (
                <div key={i} className="space-y-2">
                  <p className="text-sm font-medium">{t.asked}</p>
                  <p className={cn(" text-[0.9375rem] leading-[1.65] whitespace-pre-wrap", t.failed ? "text-destructive" : "text-foreground/90")} data-testid="ask-answer">
                    {t.answer || (cancel && i === turns.length - 1 ? <span className="text-muted-foreground">Thinking…</span> : "")}
                  </p>
                </div>
              ))}
              <div ref={endRef} />
            </div>
          )}

          {turns.length === 0 && (
            <div className="flex flex-wrap gap-2" data-testid="ask-suggestions">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void ask(s)}
                  className="rounded-sm border border-[var(--hairline)] px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void ask(draft)
            }}
          >
            <textarea
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  void ask(draft)
                }
              }}
              maxLength={4000}
              placeholder={turns.length ? "Ask a follow-up" : "Or type your own question"}
              aria-label="Your question"
              className={cn(aiField, "resize-none")}
              data-testid="ask-input"
            />
            {cancel ? (
              <GlowButton className="h-10 shrink-0 px-4 text-sm" onClick={cancel} data-testid="ask-stop">
                Stop
              </GlowButton>
            ) : (
              <GlowButton type="submit" tone="blue" solid className="h-10 shrink-0 px-4 text-sm" disabled={!draft.trim()} data-testid="ask-send">
                Ask
              </GlowButton>
            )}
          </form>
          <p className="text-xs text-muted-foreground">AI answers can be wrong. Check them against the model answer. This conversation is not saved.</p>
        </div>
      )}
    </section>
  )
}
