import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { GlowButton, Panel } from "@/components/kit"
import { QuickMathGame } from "@/components/QuickMathGame"
import { QuickMathRunner } from "@/components/QuickMathRunner"
import { QuickMathScoreboard } from "@/components/QuickMathScoreboard"
import { QuickMathStats } from "@/components/QuickMathStats"
import { useContent } from "@/content/contentContext"
import type { Difficulty } from "@/content/types"
import {
  abandonQuickMathSession,
  getMeta,
  getQuickMathResults,
  getQuickMathSession,
  getQuickMathSessions,
  setMeta,
  startQuickMathSession,
  type QuickMathResult,
  type QuickMathSession,
} from "@/lib/db"
import {
  buildSession,
  capacity,
  categoriesFor,
  DEFAULT_SELECTION,
  DIFFICULTIES,
  QUICK_MATH_SELECTION_KEY,
  SESSION_LENGTHS,
  type Mode,
  type Selection,
  type SessionLength,
} from "@/lib/quickMath"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"
import { GAME_CATEGORIES, LIVES, MAX_POINTS, MIN_POINTS, readScoreboard, recordRun, SCOREBOARD_KEY, TIME_LIMIT_MS, type GameRun, type Scoreboard } from "@/lib/quickMathGame"
import { cn } from "@/lib/utils"

const CURRENT_KEY = "quickMath:current"

const selectClass =
  "h-10 w-full rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-3 text-sm outline-none transition-colors hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring"

function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff
}

/** A row of mutually exclusive buttons, used for session length and mode. */
function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  testId: string
}) {
  return (
    <div>
      <p id={`${testId}-label`} className="mb-1.5 text-sm text-muted-foreground">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby={`${testId}-label`} className="flex gap-2" data-testid={testId}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            data-value={String(o.value)}
            onClick={() => onChange(o.value)}
            onMouseUp={(e) => e.currentTarget.blur()}
            className={cn(
              "h-10 flex-1 rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-3 text-sm text-muted-foreground transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              value === o.value &&
                "border-primary bg-[var(--inset)] font-medium text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** `presetCategory` comes from a link in another screen: used for this visit and never saved. */
export function QuickMathView({ presetCategory }: { presetCategory?: string }) {
  const { bank } = useContent()
  const [open, setOpen] = useState<QuickMathSession | null>(null)
  const [active, setActive] = useState<QuickMathSession | null>(null)
  const [results, setResults] = useState<QuickMathResult[]>([])
  const [selection, setSelection] = useState<Selection>(DEFAULT_SELECTION)
  const [loaded, setLoaded] = useState(false)
  const [starting, setStarting] = useState(false)
  const presetRef = useRef(presetCategory)
  const [tab, setTab] = useState<"practice" | "game">("practice")
  const [gameDifficulty, setGameDifficulty] = useState<Difficulty>("easy")
  const [playing, setPlaying] = useState(false)
  const [runKey, setRunKey] = useState(0)
  const [board, setBoard] = useState<Scoreboard>(() => readScoreboard(null))

  // Saves a finished run against the stored board (read fresh, so nothing is lost) and reports its place.
  const finishRun = useCallback(
    async (run: GameRun) => {
      const { board: next, place } = recordRun(readScoreboard(await getMeta(SCOREBOARD_KEY)), gameDifficulty, run)
      await setMeta(SCOREBOARD_KEY, next)
      setBoard(next)
      return place
    },
    [gameDifficulty],
  )

  const refresh = useCallback(async () => {
    const [sessions, all] = await Promise.all([getQuickMathSessions(), getQuickMathResults()])
    setActive(sessions.find((s) => s.status === "active") ?? null)
    setResults(all)
  }, [])

  // On opening, return to the session that was open when the app last closed, if it is unfinished.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [saved, currentId, scores] = await Promise.all([getMeta<Selection>(QUICK_MATH_SELECTION_KEY), getMeta<string | null>(CURRENT_KEY), getMeta(SCOREBOARD_KEY)])
      const current = typeof currentId === "string" && currentId ? await getQuickMathSession(currentId) : undefined
      await refresh()
      if (cancelled) return
      setBoard(readScoreboard(scores))
      const base = { ...DEFAULT_SELECTION, ...(saved && typeof saved === "object" ? saved : {}) }
      setSelection(presetRef.current ? { ...base, category: presetRef.current, difficulty: null } : base)
      if (current && current.status === "active") setOpen(current)
      setLoaded(true)
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const show = useCallback((session: QuickMathSession | null) => {
    setOpen(session)
    void setMeta(CURRENT_KEY, session ? session.id : null)
  }, [])

  const categories = useMemo(() => categoriesFor(bank.quickMathQuestions), [bank.quickMathQuestions])
  // A saved category may no longer exist; fall back to all.
  const category = selection.category && categories.includes(selection.category) ? selection.category : null
  const cap = capacity(bank.quickMathQuestions, { category, difficulty: selection.difficulty })
  const count = Math.min(selection.length, cap)

  const update = (patch: Partial<Selection>) => {
    const next = { ...selection, ...patch }
    setSelection(next)
    void setMeta(QUICK_MATH_SELECTION_KEY, next)
  }

  const begin = useCallback(
    async (sel: Selection) => {
      const questions = buildSession(bank.quickMathQuestions, sel, randomSeed())
      if (questions.length === 0) return
      const now = Date.now()
      const session: QuickMathSession = {
        id: crypto.randomUUID(),
        startedAt: now,
        updatedAt: now,
        mode: sel.mode,
        selection: sel,
        requested: sel.length,
        questions,
        index: 0,
        draft: "",
        elapsedMs: 0,
        answers: {},
        status: "active",
      }
      setStarting(true)
      try {
        await startQuickMathSession(session)
        show(session)
        await refresh()
      } finally {
        setStarting(false)
      }
    },
    [bank.quickMathQuestions, show, refresh],
  )

  const exit = useCallback(async () => {
    show(null)
    await refresh()
  }, [show, refresh])

  if (!loaded) return null

  if (open) {
    return (
      <QuickMathRunner
        key={open.id}
        initialSession={open}
        onExit={() => void exit()}
        onAgain={() => void begin(open.selection)}
      />
    )
  }

  if (tab === "game" && playing) {
    return (
      <QuickMathGame
        key={runKey}
        difficulty={gameDifficulty}
        onFinish={finishRun}
        onAgain={() => setRunKey((k) => k + 1)}
        onExit={() => setPlaying(false)}
      />
    )
  }

  const answeredInActive = active ? Object.keys(active.answers).length : 0

  return (
    <div className="w-full space-y-8" data-testid="qm-selector">
      <div>
        <h1 className="page-title">Quick Maths</h1>
        <p className="mt-1 text-sm text-muted-foreground">Quick numerical questions of the kind asked in interviews: arithmetic, percentages, multiples and enterprise value bridges. New questions are generated every time, so you never run out.</p>
      </div>

      <nav aria-label="Quick Maths mode" className="flex gap-x-6 border-b border-[var(--hairline)] text-sm" data-testid="qm-tabs">
        {(
          [
            ["practice", "Practice"],
            ["game", "Game"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
            onMouseUp={(e) => e.currentTarget.blur()}
            className={cn(
              "-mb-px border-b-2 py-2.5 transition-colors outline-none focus-visible:text-foreground",
              tab === id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
            data-testid={`qm-tab-${id}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "game" ? (
        <>
          <section className="space-y-6" data-testid="qm-game-setup">
            <div>
              <p id="qm-game-difficulty-label" className="mono-label mb-3">
                How hard
              </p>
              <div role="radiogroup" aria-labelledby="qm-game-difficulty-label" className="grid gap-2 sm:grid-cols-3" data-testid="qm-game-difficulty">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={gameDifficulty === d}
                    data-value={d}
                    onClick={() => setGameDifficulty(d)}
                    onMouseUp={(e) => e.currentTarget.blur()}
                    className={cn(
                      "rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-5 py-5 text-left transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring",
                      gameDifficulty === d && "border-primary",
                    )}
                  >
                    <span className="block font-display text-2xl font-bold">{DIFFICULTY_LABEL[d]}</span>
                    <span className="mt-1 block font-mono text-sm text-muted-foreground">{TIME_LIMIT_MS[d] / 1000}s per question · {d === "easy" ? "round percentages, divide by tens" : d === "medium" ? "any whole percentage" : "halves, bigger divisors"}</span>
                  </button>
                ))}
              </div>
            </div>
            <ul className="space-y-2 text-base text-muted-foreground">
              <li>Questions keep coming: {GAME_CATEGORIES.join(", ").toLowerCase()}, such as “What is 35% of 240?”.</li>
              <li>
                Answer before the clock runs out. A right answer scores up to {MAX_POINTS} points: the faster, the more, and never less than {MIN_POINTS}.
              </li>
              <li>
                Answer inside the first quarter of the clock to light the fire. Each quick answer in a row then adds a little more to your points (×1.10, ×1.18, ×1.24…, never above ×1.5). A
                slower answer or a miss puts it out.
              </li>
              <li>A wrong answer or running out of time costs a life. The run ends after {LIVES}.</li>
              <li>Game runs are kept on their own scoreboard and do not count towards your practice statistics or concept mastery.</li>
            </ul>
            <div className="flex justify-end border-t border-[var(--hairline)] pt-5">
              <GlowButton
                tone="blue"
                solid
                className="h-12 px-8 text-sm"
                onClick={() => {
                  setRunKey((k) => k + 1)
                  setPlaying(true)
                }}
                data-testid="qm-game-start"
              >
                Start game
              </GlowButton>
            </div>
          </section>
          <QuickMathScoreboard board={board} difficulty={gameDifficulty} onDifficulty={setGameDifficulty} />
        </>
      ) : (
        <>

      {active && (
        <Panel className="flex flex-wrap items-center justify-between gap-4 p-5" data-testid="qm-resume">
          <div>
            <h2 className="text-sm font-medium">Session in progress</h2>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {answeredInActive} of {active.questions.length} answered · {active.mode === "timed" ? "Timed" : "Untimed"} ·{" "}
              {active.selection.category ?? "All categories"}
            </p>
          </div>
          <div className="flex gap-3">
            <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => show(active)} data-testid="qm-resume-button">
              Resume
            </GlowButton>
            <GlowButton
              className="h-10 px-4 text-sm"
              onClick={() => void abandonQuickMathSession(active.id).then(refresh)}
              data-testid="qm-discard"
            >
              Discard
            </GlowButton>
          </div>
        </Panel>
      )}

      <section className="space-y-6" data-testid="qm-setup">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="qm-category" className="mb-1.5 block text-sm text-muted-foreground">
              Category
            </label>
            <select id="qm-category" data-testid="qm-category" className={selectClass} value={category ?? ""} onChange={(e) => update({ category: e.target.value || null })}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="qm-difficulty" className="mb-1.5 block text-sm text-muted-foreground">
              Difficulty
            </label>
            <select
              id="qm-difficulty"
              data-testid="qm-difficulty"
              className={selectClass}
              value={selection.difficulty ?? ""}
              onChange={(e) => update({ difficulty: (e.target.value || null) as Difficulty | null })}
            >
              <option value="">All difficulties</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Segmented
          label="Session length"
          testId="qm-length"
          value={selection.length}
          options={SESSION_LENGTHS.map((n) => ({ value: n, label: `${n} questions` }))}
          onChange={(v: SessionLength) => update({ length: v })}
        />

        <div>
          <Segmented
            label="Mode"
            testId="qm-mode"
            value={selection.mode}
            options={[
              { value: "untimed", label: "Untimed practice" },
              { value: "timed", label: "Timed practice" },
            ]}
            onChange={(v: Mode) => update({ mode: v })}
          />
          <p className="mt-2 text-sm text-muted-foreground">
            {selection.mode === "timed"
              ? "Timed practice records how long each answer takes, from the question appearing to Submit. There is no countdown."
              : "Untimed practice records accuracy only."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-5">
          <p className="text-sm text-muted-foreground tabular-nums" data-testid="qm-available">
            {count === 0
              ? "No questions match these choices."
              : count < selection.length
                ? `Only ${count} ${count === 1 ? "question matches" : "questions match"} these choices, so the session will have ${count}.`
                : `${count} questions in this session.`}
          </p>
          <GlowButton
            tone="blue"
            solid
            className="h-10 px-5 text-sm"
            disabled={count === 0 || starting}
            onClick={() => void begin({ ...selection, category })}
            data-testid="qm-start"
          >
            Start session
          </GlowButton>
        </div>
      </section>

      <QuickMathStats results={results} />
        </>
      )}
    </div>
  )
}
