import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, Check, Clock, X } from "lucide-react"
import { GlowButton, Pager, Panel } from "@/components/kit"
import type { Difficulty } from "@/content/types"
import { formatClock } from "@/lib/behavioural"
import { gbDate } from "@/lib/dates"
import { discardPaperLboDrafts, getMeta, getPaperLboAttempts, savePaperLboDraft, setMeta, submitPaperLbo, type PaperLboAttempt } from "@/lib/db"
import { registerFlush } from "@/lib/flush"
import { generateCase, gradeCase, TARGET_MS, type LboStep } from "@/lib/paperLbo"
import { pageOf } from "@/lib/paging"
import { formatNumber } from "@/lib/quickMath"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"
import { useVisibleClock } from "@/lib/useVisibleClock"
import { cn } from "@/lib/utils"
import { useTeachMe } from "@/lib/teachMe"

const DIFFICULTY_KEY = "paperLbo:difficulty"
const PAGE_SIZE = 8
const fmt = gbDate({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
const DIFFICULTY_TEXT: Record<Difficulty, string> = {
  easy: "Exit at the entry multiple, EBITDA grows by a fixed amount, five years",
  medium: "A different exit multiple and cash conversion, four or five years",
  hard: "Transaction fees, percentage growth, half-turn multiples",
}
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff

const showAnswer = (s: LboStep, n: number) => (s.units === "$m" ? `$${formatNumber(Math.round(n * 10) / 10)}m` : `${formatNumber(n)}${s.units}`)

/** The Paper LBO tab of Quick Maths: choose a difficulty, work a case on paper, enter the figures, see the working. */
export function PaperLbo({ onRunning }: { onRunning: (running: boolean) => void }) {
  const [attempts, setAttempts] = useState<PaperLboAttempt[] | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty>("easy")
  const [open, setOpen] = useState<PaperLboAttempt | null>(null)
  const [page, setPage] = useState(0)

  const refresh = useCallback(async () => setAttempts(await getPaperLboAttempts()), [])
  useEffect(() => {
    ;(async () => {
      const d = await getMeta<Difficulty>(DIFFICULTY_KEY)
      if (d === "easy" || d === "medium" || d === "hard") setDifficulty(d)
      await refresh()
    })()
  }, [refresh])
  useEffect(() => onRunning(open !== null), [open, onRunning])

  async function start() {
    await discardPaperLboDrafts()
    const now = Date.now()
    const attempt: PaperLboAttempt = { id: crypto.randomUUID(), startedAt: now, updatedAt: now, case: generateCase(difficulty, randomSeed()), entries: {}, elapsedMs: 0, status: "draft" }
    await savePaperLboDraft(attempt)
    setOpen(attempt)
    void refresh()
  }

  if (!attempts) return null
  if (open) {
    return (
      <LboRunner
        key={open.id}
        initial={open}
        onExit={() => {
          setOpen(null)
          void refresh()
        }}
        onNew={() => void start()}
      />
    )
  }

  const draft = attempts.find((a) => a.status === "draft")
  const done = attempts.filter((a) => a.status === "submitted")

  // Below the title: fits the window, or scrolls in its own pane on short windows.
  return (
    <div className="thin-scroll -mr-3 flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto pr-3">
      {draft && (
        <Panel className="flex flex-wrap items-center justify-between gap-4 p-5" data-testid="lbo-resume">
          <div>
            <h2 className="text-sm font-medium">Case in progress</h2>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {DIFFICULTY_LABEL[draft.case.difficulty]} · {Object.values(draft.entries).filter((v) => v.trim()).length} of {draft.case.steps.length} figures entered · {formatClock(draft.elapsedMs)}
            </p>
          </div>
          <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => setOpen(draft)} data-testid="lbo-resume-button">
            Resume
          </GlowButton>
        </Panel>
      )}

      <section className="space-y-6" data-testid="lbo-setup">
        <div>
          <p id="lbo-difficulty-label" className="mono-label mb-3">
            How hard
          </p>
          <div role="radiogroup" aria-labelledby="lbo-difficulty-label" className="grid gap-2 sm:grid-cols-3" data-testid="lbo-difficulty">
            {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={difficulty === d}
                data-value={d}
                onClick={() => {
                  setDifficulty(d)
                  void setMeta(DIFFICULTY_KEY, d)
                }}
                onMouseUp={(e) => e.currentTarget.blur()}
                className={cn(
                  "rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-5 py-5 text-left transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring",
                  difficulty === d && "border-primary",
                )}
              >
                <span className="block font-display text-2xl font-bold">{DIFFICULTY_LABEL[d]}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{DIFFICULTY_TEXT[d]}</span>
              </button>
            ))}
          </div>
        </div>
        <ul className="space-y-2 text-base text-muted-foreground">
          <li>Each case describes a buyout in a few lines.</li>
          <li>You get the assumptions, then enter eight figures: entry value, equity, exit EBITDA, debt repaid, exit value, exit equity, money multiple and IRR.</li>
          <li>Rounded working is fine: the money multiple is marked correct within 0.1x and the IRR within 2.5 points, so the usual rules of thumb work.</li>
          <li>Every case is new. Attempts are kept here and in History; they do not count towards concept mastery.</li>
        </ul>
        <div className="flex justify-end border-t border-[var(--hairline)] pt-5">
          <GlowButton tone="blue" solid className="h-12 px-8 text-sm" onClick={() => void start()} data-testid="lbo-start">
            {draft ? "Start a new case" : "Start a case"}
          </GlowButton>
        </div>
      </section>

      {/* Past cases take the height that is left and scroll inside their list. */}
      {done.length > 0 && (
        <section className="flex min-h-[8rem] flex-1 flex-col gap-3" data-testid="lbo-past">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="panel-title">Past cases</h2>
            <Pager page={page} pageSize={PAGE_SIZE} total={done.length} onPage={setPage} noun="cases" />
          </div>
          <ul className="thin-scroll min-h-0 divide-y divide-[var(--hairline)] overflow-y-auto rounded-sm border border-[var(--hairline)]">
            {pageOf(done, page, PAGE_SIZE).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="tabular-nums">{fmt.format(a.submittedAt ?? a.startedAt)}</span>
                <span className="text-muted-foreground tabular-nums">
                  {DIFFICULTY_LABEL[a.case.difficulty]} · {a.grade?.correct ?? 0} of {a.grade?.total ?? a.case.steps.length} correct · {formatClock(a.elapsedMs)}
                </span>
                <GlowButton className="h-8 px-3 text-xs" onClick={() => setOpen(a)}>
                  View
                </GlowButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function LboRunner({ initial, onExit, onNew }: { initial: PaperLboAttempt; onExit: () => void; onNew: () => void }) {
  const [attempt, setAttempt] = useState(initial)
  const ref = useRef(attempt)
  const submitted = attempt.status === "submitted"
  const clock = useVisibleClock(attempt.elapsedMs, !submitted)
  const read = clock.read
  const timer = useRef(0)
  const [error, setError] = useState<string | null>(null)
  const busy = useRef(false)
  useTeachMe({
    title: "Paper LBO",
    parts: [
      ["Type", "Paper LBO: a simple leveraged buyout worked by hand, entering eight figures from entry value to IRR"],
      ["Assumptions", attempt.case.assumptions.map((a) => `${a.label}: ${a.value}`).join("\n")],
      ["Figures asked for, with the app's working", attempt.case.steps.map((s) => `- ${s.label}: ${s.working}`).join("\n")],
    ],
  })

  const save = useCallback(async () => {
    window.clearTimeout(timer.current)
    const a = ref.current
    if (a.status === "submitted") return
    try {
      await savePaperLboDraft({ ...a, elapsedMs: Math.round(read()), updatedAt: Date.now() })
    } catch (err) {
      console.error("Could not save the Paper LBO draft", err)
    }
  }, [read])
  useEffect(() => registerFlush(save), [save])
  useEffect(() => () => void save(), [save])

  function enter(stepId: string, text: string) {
    const next = { ...ref.current, entries: { ...ref.current.entries, [stepId]: text.slice(0, 30) } }
    ref.current = next
    setAttempt(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void save(), 500)
  }

  async function submit() {
    if (busy.current || submitted) return
    busy.current = true
    try {
      window.clearTimeout(timer.current)
      const a = { ...ref.current, elapsedMs: Math.round(read()) }
      const stored = await submitPaperLbo(a, gradeCase(a.case, a.entries))
      ref.current = stored
      setAttempt(stored)
      setError(null)
    } catch (err) {
      console.error("Could not submit", err)
      setError("Your answers could not be saved. Try again.")
    } finally {
      busy.current = false
    }
  }

  const c = attempt.case
  const over = clock.ms > TARGET_MS
  const blanks = c.steps.filter((s) => !(attempt.entries[s.id] ?? "").trim()).length

  return (
    <div className="flex h-full min-h-0 flex-col gap-4" data-testid="lbo-runner">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--hairline)] pb-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="size-2 rounded-full bg-primary" aria-hidden />
          Paper LBO<span className="font-normal text-muted-foreground"> · {DIFFICULTY_LABEL[c.difficulty]}</span>
        </p>
        <div className="flex items-center gap-4">
          <p className={cn("flex items-center gap-1.5 font-mono text-sm tabular-nums", over && !submitted ? "text-grade-hard" : "text-muted-foreground")} data-testid="lbo-clock">
            <Clock className="size-4" aria-hidden />
            {formatClock(submitted ? attempt.elapsedMs : clock.ms)} / {formatClock(TARGET_MS)}
          </p>
          <GlowButton className="h-8 gap-1.5 px-3 text-sm" onClick={onExit} onMouseUp={(e) => e.currentTarget.blur()} data-testid="lbo-exit">
            <ArrowLeft className="size-4" aria-hidden />
            All cases
          </GlowButton>
        </div>
      </header>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-6 lg:grid-cols-[minmax(18rem,2fr)_3fr]">
          <Panel className="h-fit p-5" data-testid="lbo-assumptions">
            <h2 className="panel-title">The case</h2>
            <p className="mt-1 text-sm text-muted-foreground">A private equity firm buys the company today and sells it at the end. Figures in $m.</p>
            <dl className="mt-4 space-y-3 text-[0.9375rem]">
              {c.assumptions.map((a) => (
                <div key={a.label}>
                  <dt className="mono-label">{a.label}</dt>
                  <dd className="mt-0.5">{a.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel className="p-5">
            {/* Enter moves to the next figure rather than submitting half a case. */}
            <form onSubmit={(e) => e.preventDefault()}>
              <ol className="divide-y divide-[var(--hairline)]">
                {c.steps.map((s, i) => {
                  const r = attempt.grade?.results[s.id]
                  return (
                    <li key={s.id} className="py-3 first:pt-0" data-testid="lbo-step">
                      <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor={`lbo-${s.id}`} className="min-w-0 flex-1 text-sm">
                          <span className="mr-2 font-mono text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
                          {s.label}
                        </label>
                        <div className="flex items-center gap-2">
                          {s.units === "$m" && <span className="text-sm text-muted-foreground">$</span>}
                          <input
                            id={`lbo-${s.id}`}
                            type="text"
                            autoComplete="off"
                            spellCheck={false}
                            readOnly={submitted}
                            value={attempt.entries[s.id] ?? ""}
                            onChange={(e) => enter(s.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter" || e.nativeEvent.isComposing) return
                              e.preventDefault()
                              const next = c.steps[i + 1]
                              document.getElementById(next ? `lbo-${next.id}` : "lbo-submit-button")?.focus()
                            }}
                            aria-invalid={r && !r.correct ? true : undefined}
                            className={cn(
                              "h-10 w-36 rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-3 text-right font-mono tabular-nums outline-none transition-colors hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring read-only:opacity-90",
                              r && (r.correct ? "border-grade-easy" : "border-grade-again"),
                            )}
                            data-testid={`lbo-input-${s.id}`}
                          />
                          <span className="w-6 text-sm text-muted-foreground">{s.units === "$m" ? "m" : s.units}</span>
                          {r && (r.correct ? <Check className="size-5 text-grade-easy" aria-label="Correct" /> : <X className="size-5 text-grade-again" aria-label="Incorrect" />)}
                        </div>
                      </div>
                      {r && (
                        <div className="mt-2 space-y-1 text-sm" data-testid="lbo-working">
                          {!r.correct && (
                            <p className="tabular-nums">
                              {r.entered === null ? "Left blank or not a number. " : `You entered ${showAnswer(s, r.entered)}. `}
                              Answer <span className="font-medium">{showAnswer(s, s.answer)}</span>
                            </p>
                          )}
                          <p className="text-muted-foreground">{s.working}</p>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>
              {submitted && attempt.grade ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
                  <p className="font-display text-xl font-semibold tabular-nums" data-testid="lbo-score">
                    {attempt.grade.correct} of {attempt.grade.total} correct in {formatClock(attempt.elapsedMs)}
                  </p>
                  <GlowButton tone="blue" solid className="h-11 px-6" onClick={onNew} data-testid="lbo-new">
                    New case
                  </GlowButton>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
                  <p className="text-sm text-muted-foreground" role="alert">
                    {error ?? (blanks > 0 ? `${blanks} ${blanks === 1 ? "figure is" : "figures are"} still blank and will be marked wrong.` : "Check your figures, then submit.")}
                  </p>
                  <GlowButton id="lbo-submit-button" tone="blue" solid className="h-11 px-6" onClick={() => void submit()} data-testid="lbo-submit">
                    Submit
                  </GlowButton>
                </div>
              )}
            </form>
          </Panel>
        </div>
      </div>
    </div>
  )
}
