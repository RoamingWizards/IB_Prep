// Quick Maths game: endless quick-fire questions against a clock per question. Points depend on speed, three misses
// end the run, and the best runs are kept on a scoreboard for each difficulty. Pure functions; no browser APIs.
import type { Difficulty } from "../content/types.ts"
import { generateOne, type SessionQuestion } from "./quickMath.ts"
import { TEMPLATES } from "./quickMathGen.ts"

/** Mental-maths questions only: what is x% of y, multiply, divide, fractions and the like. */
export const GAME_CATEGORIES = ["Arithmetic", "Percentages", "Fractions and decimals"] as const
const GAME_TEMPLATES = TEMPLATES.filter((t) => (GAME_CATEGORIES as readonly string[]).includes(t.category) && t.id !== "compound")

/** Time allowed for each question. */
export const TIME_LIMIT_MS: Record<Difficulty, number> = { easy: 20_000, medium: 30_000, hard: 45_000 }
/** Points for a correct answer: the most for an instant answer, the least for one at the buzzer. */
export const MAX_POINTS = 100
export const MIN_POINTS = 10
/** Wrong answers or timeouts allowed before the run ends. */
export const LIVES = 3

/** A correct answer inside this share of the clock is "quick" and feeds the fire boost (the first quarter). */
export const QUICK_SHARE = 0.25
/** The first step the fire multiplier adds, and how much smaller each later step is (+0.10, +0.08, +0.064, …). */
export const BOOST_STEP = 0.1
export const BOOST_DECAY = 0.8

/** Time limit for an answer to count as quick. */
export const quickMs = (limitMs: number) => limitMs * QUICK_SHARE

/**
 * The multiplier for the `chain`-th quick answer in a row. The first lights the fire at ×1; each one after adds a
 * step that shrinks by BOOST_DECAY, so it creeps up and levels off below ×1.5. A slow answer or a miss puts it out.
 */
export function fireMultiplier(chain: number): number {
  if (chain <= 1) return 1
  const steps = chain - 1
  return 1 + (BOOST_STEP * (1 - BOOST_DECAY ** steps)) / (1 - BOOST_DECAY)
}

/** Points for a correct answer given after `elapsedMs`; 0 once the time is up. */
export function pointsFor(elapsedMs: number, limitMs: number): number {
  if (elapsedMs >= limitMs) return 0
  const left = 1 - Math.max(0, elapsedMs) / limitMs
  return Math.round(MIN_POINTS + (MAX_POINTS - MIN_POINTS) * left)
}

/**
 * The next question: a random template and seed, avoiding any prompt in `recent` so a run does not repeat itself.
 * `random` returns a fresh 31-bit seed each call.
 */
export function nextQuestion(difficulty: Difficulty, recent: ReadonlySet<string>, random: () => number): Omit<SessionQuestion, "key"> {
  let q = generateOne(GAME_TEMPLATES[random() % GAME_TEMPLATES.length], difficulty, random())
  for (let tries = 0; tries < 30 && recent.has(q.prompt); tries++) q = generateOne(GAME_TEMPLATES[random() % GAME_TEMPLATES.length], difficulty, random())
  return q
}

// ---- Scoreboard ----

export interface GameRun {
  score: number
  answered: number
  correct: number
  bestStreak: number
  /** When the run finished. */
  at: number
  durationMs: number
}

export type Scoreboard = Record<Difficulty, { runs: GameRun[]; played: number }>

/** Where the scoreboard is kept (progress meta). It goes with Quick Maths history in backups and deletion. */
export const SCOREBOARD_KEY = "quickMath:scores"
export const SCOREBOARD_SIZE = 10
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"]

export const emptyScoreboard = (): Scoreboard => ({ easy: { runs: [], played: 0 }, medium: { runs: [], played: 0 }, hard: { runs: [], played: 0 } })

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0

/** Reads a saved scoreboard defensively: anything malformed is dropped rather than shown. */
export function readScoreboard(raw: unknown): Scoreboard {
  const out = emptyScoreboard()
  if (typeof raw !== "object" || raw === null) return out
  for (const d of DIFFICULTIES) {
    const entry = (raw as Record<string, unknown>)[d] as { runs?: unknown; played?: unknown } | undefined
    if (!entry || typeof entry !== "object") continue
    const runs = Array.isArray(entry.runs)
      ? entry.runs.filter((r): r is GameRun => typeof r === "object" && r !== null && ["score", "answered", "correct", "bestStreak", "at", "durationMs"].every((k) => isNum((r as Record<string, unknown>)[k])))
      : []
    out[d] = { runs: rank(runs).slice(0, SCOREBOARD_SIZE), played: isNum(entry.played) ? Math.max(entry.played, runs.length) : runs.length }
  }
  return out
}

/** Highest score first; on a tie the earlier run stays ahead. */
const rank = (runs: GameRun[]) => [...runs].sort((a, b) => b.score - a.score || a.at - b.at)

/** Adds a finished run. `place` is its 1-based position if it made the board, otherwise null. A run that scored
 * nothing counts as played but never takes a place. */
export function recordRun(board: Scoreboard, difficulty: Difficulty, run: GameRun): { board: Scoreboard; place: number | null } {
  if (run.score <= 0) return { board: { ...board, [difficulty]: { ...board[difficulty], played: board[difficulty].played + 1 } }, place: null }
  const runs = rank([...board[difficulty].runs, run]).slice(0, SCOREBOARD_SIZE)
  const index = runs.indexOf(run)
  return {
    board: { ...board, [difficulty]: { runs, played: board[difficulty].played + 1 } },
    place: index === -1 ? null : index + 1,
  }
}
