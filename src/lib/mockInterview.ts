// Mock interview: one timed, mixed round like a superday interview. A technical question, quick mental maths, a deal
// process question and a behavioural question, in that order. Building and scoring are pure functions here; the
// screen is src/views/MockInterviewView.tsx. Results are kept as their own history and never feed concept mastery,
// the review schedule or other modes' statistics.
import type { Bank, ChoiceOption, Difficulty } from "../content/types.ts"
import { formatAnswer } from "./quickMath.ts"
import { nextQuestion } from "./quickMathGame.ts"
import { seededRng } from "./quickMathGen.ts"

export type RoundKind = "technical" | "maths" | "deal" | "behavioural"
/** How the learner judged an answer that cannot be marked automatically. */
export type SelfRating = "strong" | "partial" | "missed"

export const SELF_RATINGS: { id: SelfRating; label: string; hint: string }[] = [
  { id: "strong", label: "Strong", hint: "Clear, correct and well structured" },
  { id: "partial", label: "Partly there", hint: "Right idea, but gaps or hesitation" },
  { id: "missed", label: "Missed it", hint: "Wrong, or could not answer" },
]

export const ROUND_LABEL: Record<RoundKind, string> = { technical: "Technical question", maths: "Mental maths", deal: "Deal process", behavioural: "Behavioural question" }

/** Advisory time for each round. The clock never stops a round; going over is shown, not penalised. */
export const ROUND_TARGET_MS: Record<RoundKind, number> = { technical: 180_000, maths: 90_000, deal: 60_000, behavioural: 180_000 }
export const MATHS_COUNT = 3
export const MAX_RESPONSE = 4000

export interface MockSettings {
  mathsDifficulty: Difficulty
}

interface RoundBase {
  /** Time spent on this round so far, counting only while the app is visible. */
  elapsedMs: number
  done: boolean
}

export interface TechnicalRound extends RoundBase {
  kind: "technical"
  exerciseId: string
  exerciseKind: "question" | "scenario"
  title: string
  topic: string
  prompt: string
  givens?: { label: string; value: string }[]
  modelAnswer: string[]
  response: string
  revealed: boolean
  rating?: SelfRating
}

export interface MathsItem {
  prompt: string
  answer: number
  units?: string
  tolerance: number
  explanation: string
  entered?: string
  correct?: boolean
}

export interface MathsRound extends RoundBase {
  kind: "maths"
  items: MathsItem[]
  current: number
  draft: string
}

export interface DealRound extends RoundBase {
  kind: "deal"
  choiceId: string
  context: string
  prompt: string
  options: ChoiceOption[] // in the order shown
  correctOptionId: string
  explanation: string[]
  selected?: string
  correct?: boolean
}

export interface BehaviouralRound extends RoundBase {
  kind: "behavioural"
  questionId: string
  title: string
  prompt: string
  response: string
  rating?: SelfRating
}

export type MockRound = TechnicalRound | MathsRound | DealRound | BehaviouralRound

export interface BehaviouralPick {
  id: string
  title: string
  prompt: string
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** What a mock needs from the content: at least one of each kind of question. Names what is missing. */
export function missingForMock(bank: Bank, behavioural: readonly BehaviouralPick[]): string[] {
  const missing: string[] = []
  if (bank.questions.length + bank.scenarios.length === 0) missing.push("technical questions")
  if (!bank.processes.some((p) => p.stages.length > 0)) missing.push("Deal Walk questions")
  if (behavioural.length === 0) missing.push("behavioural questions")
  return missing
}

/**
 * Picks the questions for one mock. `avoid` holds item IDs used in recent mocks, which are skipped while there are
 * others to choose from. The same seed and inputs always give the same mock.
 */
export function buildMock(bank: Bank, behavioural: readonly BehaviouralPick[], settings: MockSettings, seed: number, avoid: ReadonlySet<string> = new Set()): MockRound[] {
  const rng = seededRng(seed)
  const fresh = <T>(items: readonly T[], id: (x: T) => string): T => {
    const unused = items.filter((x) => !avoid.has(id(x)))
    const from = unused.length > 0 ? unused : items
    return from[Math.floor(rng() * from.length)]
  }

  // Technical: mostly interview questions, sometimes a scenario.
  const pool = bank.scenarios.length > 0 && (bank.questions.length === 0 || rng() < 0.25) ? bank.scenarios : bank.questions
  const ex = fresh(pool, (e) => e.id)
  const technical: TechnicalRound = {
    kind: "technical",
    exerciseId: ex.id,
    exerciseKind: ex.kind,
    title: ex.title,
    topic: `${ex.category} › ${ex.subcategory}`,
    prompt: ex.prompt,
    ...(ex.givens ? { givens: ex.givens } : {}),
    modelAnswer: ex.answer,
    response: "",
    revealed: false,
    elapsedMs: 0,
    done: false,
  }

  // Mental maths: quick-fire questions from the game's no-calculator templates.
  const seen = new Set<string>()
  const items: MathsItem[] = []
  for (let i = 0; i < MATHS_COUNT; i++) {
    const q = nextQuestion(settings.mathsDifficulty, seen, () => Math.floor(rng() * 0x7fffffff))
    seen.add(q.prompt)
    items.push({ prompt: q.prompt, answer: q.answer, ...(q.units ? { units: q.units } : {}), tolerance: q.tolerance, explanation: q.explanation })
  }
  const maths: MathsRound = { kind: "maths", items, current: 0, draft: "", elapsedMs: 0, done: false }

  // Deal process: one stage of a Deal Walk, with its options shuffled.
  const choices = new Map(bank.multipleChoice.map((c) => [c.id, c]))
  const stages = bank.processes.flatMap((p) => p.stages.map((s, i) => ({ p, s, i }))).filter((x) => choices.has(x.s.choiceId))
  const stage = fresh(stages, (x) => x.s.choiceId)
  const choice = choices.get(stage.s.choiceId)!
  const deal: DealRound = {
    kind: "deal",
    choiceId: choice.id,
    context: `${stage.p.title} · stage ${stage.i + 1}: ${stage.s.title}`,
    prompt: choice.prompt,
    options: shuffle(choice.options, rng),
    correctOptionId: choice.correctOptionId,
    explanation: choice.explanation,
    elapsedMs: 0,
    done: false,
  }

  const b = fresh(behavioural, (x) => x.id)
  const behaviouralRound: BehaviouralRound = { kind: "behavioural", questionId: b.id, title: b.title, prompt: b.prompt, response: "", elapsedMs: 0, done: false }

  return [technical, maths, deal, behaviouralRound]
}

/** The content IDs a mock used, so the next few mocks can avoid repeating them. */
export function usedIds(rounds: readonly MockRound[]): string[] {
  return rounds.flatMap((r) => (r.kind === "technical" ? [r.exerciseId] : r.kind === "deal" ? [r.choiceId] : r.kind === "behavioural" ? [r.questionId] : []))
}

export interface MockSummary {
  /** Marked automatically: the maths questions and the deal question. */
  objective: { correct: number; total: number }
  /** The learner's own judgement of the technical and behavioural answers. */
  self: { kind: RoundKind; rating: SelfRating | undefined }[]
  totalMs: number
  targetMs: number
  /** Rounds that ran over their advisory time. */
  over: RoundKind[]
}

export function summariseMock(rounds: readonly MockRound[]): MockSummary {
  let correct = 0
  let total = 0
  const self: MockSummary["self"] = []
  for (const r of rounds) {
    if (r.kind === "maths") {
      total += r.items.length
      correct += r.items.filter((i) => i.correct).length
    } else if (r.kind === "deal") {
      total += 1
      if (r.correct) correct += 1
    } else self.push({ kind: r.kind, rating: r.rating })
  }
  return {
    objective: { correct, total },
    self,
    totalMs: rounds.reduce((n, r) => n + r.elapsedMs, 0),
    targetMs: rounds.reduce((n, r) => n + ROUND_TARGET_MS[r.kind], 0),
    over: rounds.filter((r) => r.elapsedMs > ROUND_TARGET_MS[r.kind]).map((r) => r.kind),
  }
}

export const mathsAnswerText = (i: MathsItem) => formatAnswer({ answer: i.answer, units: i.units })

/** The interviewer's instructions for an AI follow-up. Plain text out, British English, one question at a time. */
export const INTERVIEWER_SYSTEM = `You are an experienced investment banking interviewer running a mock superday interview inside Superday, a study app. The candidate has just answered one question. The question, the app's model answer and the candidate's own answer are in the first message.

- Write in British English, in plain text with no Markdown.
- When asked for a follow-up, ask exactly one short follow-up question, as you would in a real interview: probe a gap, a vague claim or the next logical step. Do not give feedback or the answer at that point.
- When the candidate has answered your follow-up, give brief, honest feedback in under 120 words: what was good, what was missing or wrong, and one thing to do better. Then stop.
- Do not invent facts about specific firms, deals or market data.`
