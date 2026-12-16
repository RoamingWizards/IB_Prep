import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, GraduationCap } from "lucide-react"
import { GlowButton } from "@/components/kit"
import { runAi, useAiStatus, type AiMessage } from "@/lib/ai"
import { TEACH_SYSTEM, teachOpening } from "@/lib/aiPrompts"
import { TeachMeContext, type TeachSubject } from "@/lib/teachMe"
import { cn } from "@/lib/utils"
import { aiField } from "./fields"
import { nudgeAside } from "./nudge"

interface Turn {
  from: "tutor" | "you"
  text: string
  failed?: boolean
}

interface Lesson {
  subject: TeachSubject
  turns: Turn[]
  /** The conversation as sent to the provider: failed replies are left out. */
  history: AiMessage[]
}

/**
 * "Teach me": while an exercise is on screen (registered with useTeachMe) a button in the top right corner opens a
 * full-window Socratic lesson on the ideas behind it. The exercise stays mounted underneath, so "Return to problem"
 * comes back to it exactly as it was. The lesson is kept while the same exercise is on screen and replaced for a new
 * one; it is never saved and never feeds results or mastery. Hidden in the browser, where there is no AI bridge.
 */
export function TeachMeProvider({ children }: { children: ReactNode }) {
  const [subject, setSubject] = useState<TeachSubject | null>(null)
  const api = useMemo(
    () => ({
      register: (s: TeachSubject) => setSubject(s),
      unregister: (s: TeachSubject) => setSubject((current) => (current === s ? null : current)),
    }),
    [],
  )
  return (
    <TeachMeContext.Provider value={api}>
      {children}
      <TeachMe subject={subject} />
    </TeachMeContext.Provider>
  )
}

function TeachMe({ subject }: { subject: TeachSubject | null }) {
  const { available, status } = useAiStatus()
  const [open, setOpen] = useState(false)
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [draft, setDraft] = useState("")
  const [running, setRunning] = useState<{ cancel: () => void } | null>(null)
  const runRef = useRef<{ cancel: () => void; lesson: number } | null>(null)
  const lessonNo = useRef(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" })
  }, [lesson?.turns])

  const ask = useCallback(async (history: AiMessage[], no: number) => {
    const patchTutor = (f: (t: Turn) => Turn) =>
      setLesson((l) => (l && lessonNo.current === no ? { ...l, turns: l.turns.map((t, i) => (i === l.turns.length - 1 ? f(t) : t)) } : l))
    setLesson((l) => (l ? { ...l, turns: [...l.turns, { from: "tutor", text: "" }] } : l))
    const run = runAi({ task: "ask", system: TEACH_SYSTEM, messages: history }, (piece) => patchTutor((t) => ({ ...t, text: t.text + piece })))
    runRef.current = { cancel: run.cancel, lesson: no }
    setRunning({ cancel: run.cancel })
    const result = await run.done
    if (lessonNo.current !== no) return
    runRef.current = null
    setRunning(null)
    if (result.ok) {
      setLesson((l) => (l ? { ...l, history: [...history, { role: "assistant", content: result.text }] } : l))
      if (result.truncated) patchTutor((t) => ({ ...t, text: `${t.text}\n\n(The reply was cut off.)` }))
      inputRef.current?.focus()
    } else {
      patchTutor((t) => ({ ...t, text: t.text ? `${t.text}\n\n${result.message}` : result.message, failed: true }))
    }
  }, [])

  if (!available || !status || !subject) return null
  const ready = status.ready

  function openLesson() {
    if (!subject) return
    setOpen(true)
    if (lesson && lesson.subject.context === subject.context) return
    // A new exercise: stop any lesson still answering and start again.
    runRef.current?.cancel()
    runRef.current = null
    setRunning(null)
    const no = ++lessonNo.current
    const history: AiMessage[] = [{ role: "user", content: teachOpening(subject.context) }]
    setLesson({ subject, turns: [], history })
    setDraft("")
    if (ready) void ask(history, no)
  }

  function send() {
    const text = draft.trim()
    if (!text || !lesson || running) return
    setDraft("")
    const history: AiMessage[] = [...lesson.history, { role: "user", content: text }]
    setLesson({ ...lesson, turns: [...lesson.turns, { from: "you", text }], history: lesson.history })
    void ask(history, lessonNo.current)
  }

  function retry() {
    if (!lesson || running) return
    // Drop the failed reply and send the same conversation again (with the learner's last message, if any).
    const last = lesson.turns.at(-2)
    const history: AiMessage[] = last?.from === "you" ? [...lesson.history, { role: "user", content: last.text }] : lesson.history
    setLesson({ ...lesson, turns: lesson.turns.slice(0, -1) })
    void ask(history, lessonNo.current)
  }

  /** The button is about to widen to the left: knock aside whatever is in the way on the page. */
  function widen(button: HTMLButtonElement) {
    const main = document.querySelector("main")
    const label = button.querySelector<HTMLElement>(".teach-label")
    if (!main || !label) return
    const r = button.getBoundingClientRect()
    const wide = r.height + label.scrollWidth + 8 // square when narrow
    nudgeAside(main, { left: r.right - wide - 4, right: r.right, top: r.top, bottom: r.bottom })
  }

  const turns = lesson?.turns ?? []
  const lastFailed = turns.at(-1)?.failed

  return (
    <>
      <button
        type="button"
        onClick={openLesson}
        onMouseEnter={(e) => widen(e.currentTarget)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && widen(e.currentTarget)}
        onMouseUp={(e) => e.currentTarget.blur()}
        aria-label="Teach me: a tutor explains the ideas behind this exercise"
        aria-haspopup="dialog"
        data-testid="teach-open"
        className="teach-open fixed top-4 right-3.5 z-[60] flex h-10 items-center justify-end rounded-sm border border-primary bg-primary px-[9px] text-primary-foreground outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Hidden until hover or keyboard focus, when the button widens to the left to show it. */}
        <span className="teach-label text-xs font-semibold tracking-[0.12em] whitespace-nowrap uppercase" aria-hidden>
          Teach me
        </span>
        <GraduationCap className="size-5 shrink-0" aria-hidden />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Teach me"
        onCancel={(e) => {
          e.preventDefault()
          setOpen(false)
        }}
        className="teach-dialog m-0 border-0 h-full max-h-none w-full max-w-none bg-background p-0 text-foreground backdrop:bg-transparent"
        data-testid="teach-chat"
      >
        {open && lesson && (
          <div className="flex h-full flex-col">
            <header className="flex shrink-0 items-start justify-between gap-6 border-b border-[var(--hairline)] px-8 py-5">
              <div className="min-w-0">
                <p className="mono-label">Teach me · {status.model}</p>
                <h2 className="mt-1 truncate font-display text-2xl font-semibold" data-testid="teach-title">
                  {lesson.subject.title}
                </h2>
              </div>
              <GlowButton className="h-10 shrink-0 px-4 text-sm" onClick={() => setOpen(false)} data-testid="teach-return">
                <ArrowLeft className="size-4" aria-hidden />
                Return to problem
              </GlowButton>
            </header>

            {!ready ? (
              <p className="px-8 py-6 text-sm text-muted-foreground">
                {status.enabled ? `The AI assistant is not set up yet: ${status.problem}` : "The AI assistant is off."} Set it up in Settings → AI.
              </p>
            ) : (
              <>
                <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-8 py-6" aria-live="polite" data-testid="teach-transcript">
                  <div className="space-y-6">
                    {turns.map((t, i) => (
                      <div key={i} className={cn(t.from === "you" && "rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-4 py-3")} data-testid={t.from === "you" ? "teach-you" : "teach-tutor"}>
                        <p className="mono-label">{t.from === "you" ? "You" : "Tutor"}</p>
                        <p className={cn("mt-1.5 text-[0.9375rem] leading-[1.7] whitespace-pre-wrap", t.failed ? "text-destructive" : "text-foreground/90")}>
                          {t.text || (running && i === turns.length - 1 ? <span className="text-muted-foreground">Thinking…</span> : "")}
                        </p>
                      </div>
                    ))}
                    {lastFailed && !running && (
                      <GlowButton className="h-9 px-4 text-xs" onClick={retry} data-testid="teach-retry">
                        Try again
                      </GlowButton>
                    )}
                    <div ref={endRef} />
                  </div>
                </div>

                <form
                  className="flex shrink-0 items-end gap-3 border-t border-[var(--hairline)] px-8 py-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    send()
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <textarea
                      ref={inputRef}
                      rows={2}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault()
                          send()
                        }
                      }}
                      maxLength={4000}
                      placeholder="Answer the tutor, or ask your own question"
                      aria-label="Your reply"
                      className={cn(aiField, "resize-none")}
                      data-testid="teach-input"
                    />
                    <p className="mt-2 text-xs text-muted-foreground">AI answers can be wrong. Check them against the model answer. This lesson is not saved, and it is kept only until you move to another exercise.</p>
                  </div>
                  {running ? (
                    <GlowButton className="h-10 shrink-0 px-4 text-sm" onClick={running.cancel} data-testid="teach-stop">
                      Stop
                    </GlowButton>
                  ) : (
                    <GlowButton type="submit" tone="blue" solid className="h-10 shrink-0 px-4 text-sm" disabled={!draft.trim()} data-testid="teach-send">
                      Send
                    </GlowButton>
                  )}
                </form>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}
