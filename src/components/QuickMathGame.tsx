import { useCallback, useEffect, useRef, useState } from "react"
import { Check, Flame, Timer, X } from "lucide-react"
import { GlowButton } from "@/components/kit"
import type { Difficulty } from "@/content/types"
import { formatAnswer, isCorrect, parseAnswer, unitHint, type SessionQuestion } from "@/lib/quickMath"
import { fireMultiplier, LIVES, nextQuestion, pointsFor, quickMs, TIME_LIMIT_MS, type GameRun } from "@/lib/quickMathGame"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"
import { cn } from "@/lib/utils"

type Question = Omit<SessionQuestion, "key">
type Phase = "answer" | "right" | "missed" | "over"

const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff
/** How long a correct answer's "+points" shows before the next question. */
const RIGHT_PAUSE_MS = 700

interface Props {
  difficulty: Difficulty
  /** Saves the finished run; resolves to its place on the scoreboard, or null if it did not make it. */
  onFinish: (run: GameRun) => Promise<number | null>
  onAgain: () => void
  onExit: () => void
}

/** One game run: endless questions, a clock on each, points for speed, and three misses to end it. */
export function QuickMathGame({ difficulty, onFinish, onAgain, onExit }: Props) {
  const limit = TIME_LIMIT_MS[difficulty]
  // Prompts already asked this run, so it does not repeat itself. Never rendered, only consulted when drawing.
  const [recent] = useState(() => new Set<string>())
  const draw = useCallback(() => {
    const q = nextQuestion(difficulty, recent, seed)
    recent.add(q.prompt)
    return q
  }, [difficulty, recent])

  const [question, setQuestion] = useState<Question>(() => draw())
  const [shownAt, setShownAt] = useState(() => performance.now())
  const [now, setNow] = useState(() => performance.now())
  const [phase, setPhase] = useState<Phase>("answer")
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [missReason, setMissReason] = useState<"wrong" | "time">("wrong")
  const [lastPoints, setLastPoints] = useState(0)
  const [lastBoost, setLastBoost] = useState(1)
  const [stats, setStats] = useState({ score: 0, answered: 0, correct: 0, streak: 0, bestStreak: 0, lives: LIVES, fire: 0, bestFire: 0 })
  const [place, setPlace] = useState<number | null | undefined>(undefined)
  const [startedAt] = useState(() => Date.now())
  const inputRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  const elapsed = now - shownAt
  const left = Math.max(0, limit - elapsed)

  const advance = useCallback(() => {
    setQuestion(draw())
    setText("")
    setError(null)
    const t = performance.now()
    setShownAt(t)
    setNow(t)
    setPhase("answer")
  }, [draw])

  const finish = useCallback(
    (final: typeof stats) => {
      setPhase("over")
      if (final.answered === 0) return setPlace(null)
      const run: GameRun = { score: final.score, answered: final.answered, correct: final.correct, bestStreak: final.bestStreak, at: Date.now(), durationMs: Date.now() - startedAt }
      void onFinish(run).then(setPlace)
    },
    [onFinish, startedAt],
  )

  const miss = useCallback((reason: "wrong" | "time") => {
    setMissReason(reason)
    setStats((s) => ({ ...s, answered: s.answered + 1, streak: 0, fire: 0, lives: s.lives - 1 }))
    setPhase("missed")
  }, [])

  // The clock: redraw every frame while a question is open, and call time when it runs out.
  useEffect(() => {
    if (phase !== "answer") return
    let frame = 0
    const tick = () => {
      const t = performance.now()
      setNow(t)
      if (t - shownAt >= limit) miss("time")
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, shownAt, limit, miss])

  // After a correct answer, move on by itself.
  useEffect(() => {
    if (phase !== "right") return
    const t = window.setTimeout(advance, RIGHT_PAUSE_MS)
    return () => window.clearTimeout(t)
  }, [phase, advance])

  useEffect(() => {
    if (phase === "answer") inputRef.current?.focus()
    if (phase === "missed") nextRef.current?.focus()
  }, [phase, question])

  function submit() {
    if (phase !== "answer") return
    const parsed = parseAnswer(text)
    if (parsed.kind === "blank") return
    if (parsed.kind === "invalid") return setError("Enter a number, for example 12.5 or 1,250.")
    const taken = performance.now() - shownAt
    if (taken >= limit) return miss("time")
    if (!isCorrect(parsed.value, question.answer, question.tolerance)) return miss("wrong")
    // Quick answers (first quarter of the clock) build the fire chain; a slower right answer puts the fire out.
    const fire = taken <= quickMs(limit) ? stats.fire + 1 : 0
    const boost = fireMultiplier(fire)
    const points = Math.round(pointsFor(taken, limit) * boost)
    setLastPoints(points)
    setLastBoost(boost)
    setStats((s) => {
      const streak = s.streak + 1
      return { ...s, score: s.score + points, answered: s.answered + 1, correct: s.correct + 1, streak, bestStreak: Math.max(s.bestStreak, streak), fire, bestFire: Math.max(s.bestFire, fire) }
    })
    setPhase("right")
  }

  const hint = unitHint(question.units)
  const share = left / limit

  const urgent = phase === "answer" && share < 0.25
  const accuracy = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0

  if (phase === "over") {
    return (
      <div className="w-full py-4" data-testid="qm-game-over">
        <p className="mono-label">{DIFFICULTY_LABEL[difficulty]} · Run over</p>
        <p className="mt-4 flex items-baseline gap-3">
          <span className="font-display text-[clamp(5rem,11vw,9rem)] leading-none font-bold tabular-nums" data-testid="qm-game-final">
            {stats.score}
          </span>
          <span className="font-mono text-2xl text-muted-foreground">points</span>
        </p>
        <p className="mt-5 text-xl" data-testid="qm-game-place">
          {place === undefined
            ? "Saving…"
            : place === 1
              ? `New best score on ${DIFFICULTY_LABEL[difficulty]}.`
              : place !== null
                ? `Number ${place} on the ${DIFFICULTY_LABEL[difficulty]} scoreboard.`
                : stats.answered === 0
                  ? "No questions answered, so nothing was recorded."
                  : stats.score === 0
                    ? "No points this run, so it is not on the scoreboard."
                    : `Not in the ${DIFFICULTY_LABEL[difficulty]} top 10 this time.`}
        </p>
        <dl className="mt-10 grid max-w-4xl grid-cols-2 gap-px sm:grid-cols-4 overflow-hidden rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--hairline)]">
          {[
            ["Correct", `${stats.correct}/${stats.answered}`],
            ["Accuracy", `${accuracy}%`],
            ["Best streak", String(stats.bestStreak)],
            ["Best fire", stats.bestFire > 1 ? `×${fireMultiplier(stats.bestFire).toFixed(2)}` : "–"],
          ].map(([k, v]) => (
            <div key={k} className="bg-background px-6 py-5">
              <dt className="mono-label">{k}</dt>
              <dd className="mt-2 font-display text-4xl font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 flex gap-3">
          <GlowButton tone="blue" solid className="h-12 px-8 text-sm" onClick={onAgain} data-testid="qm-game-again">
            Play again
          </GlowButton>
          <GlowButton className="h-12 px-8 text-sm" onClick={onExit} data-testid="qm-game-exit">
            Scoreboard
          </GlowButton>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full py-2" data-testid="qm-game">
      {/* Score line */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[var(--hairline)] pb-5">
        <div className="flex flex-wrap items-start gap-x-12 gap-y-4">
          <div>
            <p className="mono-label">Score</p>
            <p className="mt-1.5 font-display text-6xl leading-none font-bold tabular-nums" data-testid="qm-game-score">
              {stats.score}
            </p>
          </div>
          <div>
            <p className="mono-label">Streak</p>
            <p className="mt-1.5 flex items-center gap-2 font-display text-4xl leading-none font-bold tabular-nums" title="Correct answers in a row">
              {stats.streak}
            </p>
          </div>
          <div data-testid="qm-game-fire" data-fire={stats.fire}>
            <p className="mono-label">Fire</p>
            <p
              className={cn("mt-1.5 flex items-center gap-1.5 font-display text-4xl leading-none font-bold tabular-nums transition-colors", stats.fire > 0 ? "text-primary" : "text-muted-foreground/40")}
              title={`Answer inside the first quarter of the clock (${(quickMs(limit) / 1000).toFixed(1)}s) to light the fire; each quick answer in a row raises the multiplier`}
            >
              <Flame className={cn("size-8", stats.fire > 0 && "fire-lit")} aria-hidden />
              {stats.fire > 0 ? `×${fireMultiplier(stats.fire + 1).toFixed(2)}` : "–"}
              {stats.fire > 0 && <span className="font-mono text-xs font-normal text-muted-foreground">next</span>}
            </p>
          </div>
          <div>
            <p className="mono-label">Lives</p>
            <div className="mt-1.5 flex h-9 items-center gap-2" role="img" aria-label={`${stats.lives} of ${LIVES} lives left`} data-testid="qm-game-lives">
              {Array.from({ length: LIVES }, (_, i) => (
                <span key={i} className={cn("size-5 rounded-[2px] border-2", i < stats.lives ? "border-primary bg-primary" : "border-[var(--hairline)]")} />
              ))}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="status-tag" style={{ "--tag": "var(--accent-rgb)" } as React.CSSProperties}>
            {DIFFICULTY_LABEL[difficulty]}
          </span>
          <GlowButton className="h-10 px-4 text-xs" onClick={() => finish(stats)} data-testid="qm-game-end">
            End run
          </GlowButton>
        </div>
      </div>

      {/* The clock: a large countdown, the points still on offer, and a thick bar that drains and turns red near the end. */}
      <div className="mt-8" data-testid="qm-game-timer">
        <div className="flex items-end justify-between gap-6">
          <p className={cn("flex items-baseline gap-2 font-display text-7xl leading-none font-bold tabular-nums", urgent && "text-grade-again")} role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
            <Timer className="size-9 self-center text-muted-foreground" aria-hidden />
            {(left / 1000).toFixed(1)}
            <span className="font-mono text-2xl font-normal text-muted-foreground">s</span>
          </p>
          <p className="text-right">
            <span className="mono-label block">Worth now</span>
            <span className="mt-1.5 block font-display text-4xl leading-none font-bold text-primary tabular-nums">{phase === "answer" ? pointsFor(elapsed, limit) : "–"}</span>
          </p>
        </div>
        <div className="relative mt-4 h-3 overflow-hidden rounded-[2px] bg-[var(--hairline)]" aria-hidden>
          <div className={cn("h-full", urgent ? "bg-grade-again" : "bg-primary")} style={{ width: `${share * 100}%` }} />
          {/* The fire zone: answering before the bar drains past this line counts as quick. */}
          <div className="absolute inset-y-0 left-3/4 w-0.5 bg-background" />
        </div>
        <p className="mt-2 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
          <Flame className={cn("size-3.5", phase === "answer" && elapsed <= quickMs(limit) && "text-primary")} aria-hidden />
          {phase === "answer" && elapsed <= quickMs(limit) ? `Answer in ${((quickMs(limit) - elapsed) / 1000).toFixed(1)}s for fire` : `Fire zone: first ${(quickMs(limit) / 1000).toFixed(1)}s`}
        </p>
      </div>

      {/* The question */}
      <p className="mono-label mt-12">
        {question.category} · {question.subcategory}
      </p>
      <h2 className="mt-3 font-display text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.05] font-bold" data-testid="qm-game-prompt">
        {question.prompt}
      </h2>
      {question.assumptions && (
        <ul className="mt-4 space-y-1 text-base text-muted-foreground">
          {question.assumptions.map((a) => (
            <li key={a.label}>
              <span className="text-foreground">{a.label}:</span> {a.value}
            </li>
          ))}
        </ul>
      )}
      {question.rounding && <p className="mt-2 text-base text-muted-foreground">{question.rounding}</p>}

      <form
        className="mt-8 flex flex-wrap items-start gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="min-w-0 max-w-xl flex-1">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => (setText(e.target.value), setError(null))}
            disabled={phase !== "answer"}
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            aria-label="Your answer"
            aria-describedby="qm-game-hint"
            className="h-20 w-full rounded-[var(--radius)] border border-[var(--hairline)] bg-[var(--inset)] px-6 font-mono text-4xl tabular-nums outline-none focus-visible:border-primary disabled:opacity-60"
            data-testid="qm-game-input"
          />
          <p id="qm-game-hint" className="mt-2 text-sm text-muted-foreground">
            {error ?? hint ?? "Type the number and press Enter."}
          </p>
        </div>
        <GlowButton type="submit" tone="blue" solid className="h-20 px-10 text-base" disabled={phase !== "answer"} data-testid="qm-game-submit">
          Submit
        </GlowButton>
      </form>

      <div aria-live="polite" className="min-h-[2rem]">
        {phase === "right" && (
          <p className="mt-6 flex items-center gap-2 text-xl font-medium text-grade-easy" data-testid="qm-game-right">
            <Check className="size-6" aria-hidden />
            Correct · +{lastPoints} points
            {stats.fire > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-primary" data-testid="qm-game-fire-note">
                <Flame className="size-5" aria-hidden />
                {stats.fire === 1 ? "On fire" : `×${lastBoost.toFixed(2)}`}
              </span>
            )}
          </p>
        )}
        {phase === "missed" && (
          <div className="mt-6 space-y-4 border-t border-[var(--hairline)] pt-6" data-testid="qm-game-missed">
            <p className="flex items-center gap-2 text-xl font-medium text-grade-again">
              <X className="size-6" aria-hidden />
              {missReason === "time" ? "Time's up." : "Not quite."} The answer is {formatAnswer(question)}.
            </p>
            <p className="text-base text-muted-foreground">{question.explanation}</p>
            <GlowButton ref={nextRef} className="h-12 px-7 text-sm" onClick={() => (stats.lives <= 0 ? finish(stats) : advance())} data-testid="qm-game-next">
              {stats.lives <= 0 ? "See your score" : "Next question"}
            </GlowButton>
          </div>
        )}
      </div>
    </div>
  )
}
