// AI marking of a finished mock interview (desktop app, optional AI assistant only). The request is built from the
// saved record; the reply is one JSON object, checked here before anything is shown or saved. A review is advice
// kept with its mock: it never changes the mock's own marks, concept mastery, the schedule or any statistics.
import { mathsAnswerText, ROUND_LABEL, ROUND_TARGET_MS, type MockRound, type RoundKind, type SelfRating } from "./mockInterview.ts"

export type ReviewGrade = "strong" | "solid" | "needs-work" | "weak" | "unclear"

export const REVIEW_GRADES: ReviewGrade[] = ["strong", "solid", "needs-work", "weak", "unclear"]

export const GRADE_LABEL: Record<ReviewGrade, string> = { strong: "Strong", solid: "Solid", "needs-work": "Needs work", weak: "Weak", unclear: "Not enough to judge" }

export interface RoundReview {
  kind: RoundKind
  grade: ReviewGrade
  feedback: string
  improvements: string[]
}

export interface MockReview {
  at: number
  model: string
  overall: { grade: ReviewGrade; summary: string }
  rounds: RoundReview[]
  priorities: string[]
}

export const MOCK_REVIEW_SYSTEM = `You are an experienced investment banking interviewer marking a finished mock superday interview inside Superday, a study app. The first message describes the four rounds: the questions, the app's model answers, what the candidate typed, the app's own marks and the time taken against the usual allowance.

How to mark:
- The candidate answered the technical and behavioural questions out loud. The app only has the notes they typed, which may be brief or empty. Mark what the notes show and say so. If the notes are empty or too thin to judge, use the grade "unclear" and say what to note down next time; never guess at what was said.
- Technical: compare with the model answer. Name the specific points that were missing, wrong or vague.
- Behavioural: judge structure (situation, action, result), specific detail, the candidate's own contribution, relevance to banking and length.
- Mental maths and the deal question were marked by the app. Do not re-mark them: explain what the mistakes suggest and comment on speed against the time allowed.
- Where the candidate's own rating differs clearly from what the notes show, say so briefly.
- Grades: "strong" (interview-ready), "solid" (right, with minor gaps), "needs-work" (key points missing or partly wrong), "weak" (wrong or mostly missing), "unclear" (not enough to judge).
- Be honest and specific, not encouraging for its own sake. Do not invent facts about specific firms, deals or market data.

Write in British English, in plain sentences with no Markdown. Each feedback under 70 words, at most three improvements per round, each under 30 words and something the candidate can act on. The overall summary under 80 words. Priorities: the three most useful things to practise next, naming an Superday mode where it helps (Questions, Scenarios, Deal Walks, Quick Maths, Paper LBO, Behavioural).

Reply with exactly one JSON object and nothing else, no code fences:
{"overall":{"grade":"...","summary":"..."},"rounds":[{"round":1,"grade":"...","feedback":"...","improvements":["..."]},{"round":2,...},{"round":3,...},{"round":4,...}],"priorities":["...","...","..."]}`

const RATING_TEXT: Record<SelfRating, string> = { strong: "Strong", partial: "Partly there", missed: "Missed it" }

const clock = (ms: number) => {
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
}

/** The first message: every round as plain text, in order. */
export function describeMock(rounds: readonly MockRound[]): string {
  const blocks = rounds.map((r, i) => {
    const lines = [`Round ${i + 1}: ${ROUND_LABEL[r.kind]} (time taken ${clock(r.elapsedMs)}, usual allowance ${clock(ROUND_TARGET_MS[r.kind])})`]
    switch (r.kind) {
      case "technical":
        lines.push(`Topic: ${r.topic}`, `Question: ${r.prompt}`)
        if (r.givens?.length) lines.push(`Given: ${r.givens.map((g) => `${g.label}: ${g.value}`).join("; ")}`)
        lines.push(`The app's model answer:\n${r.modelAnswer.join("\n")}`)
        lines.push(`Candidate's typed notes: ${r.response.trim() || "(none)"}`)
        lines.push(`Candidate's own rating: ${r.rating ? RATING_TEXT[r.rating] : "not rated"}`)
        break
      case "maths":
        for (const [j, it] of r.items.entries()) {
          const result = it.correct === undefined ? "not answered" : it.correct ? "correct" : `wrong (entered ${it.entered ?? "nothing"})`
          lines.push(`Question ${j + 1}: ${it.prompt} Answer: ${mathsAnswerText(it)}. Candidate: ${result}. Working: ${it.explanation}`)
        }
        break
      case "deal": {
        const text = (id: string | undefined) => r.options.find((o) => o.id === id)?.text ?? "nothing"
        lines.push(`Stage: ${r.context}`, `Question: ${r.prompt}`, `Options: ${r.options.map((o) => o.text).join(" | ")}`)
        lines.push(`Candidate chose: ${r.selected ? text(r.selected) : "nothing"} (${r.correct ? "correct" : r.correct === false ? "wrong" : "not answered"})`)
        lines.push(`Correct answer: ${text(r.correctOptionId)}`, `The app's explanation: ${r.explanation.join(" ")}`)
        break
      }
      case "behavioural":
        lines.push(`Question: ${r.prompt}`)
        lines.push(`Candidate's typed notes: ${r.response.trim() || "(none)"}`)
        lines.push(`Candidate's own rating: ${r.rating ? RATING_TEXT[r.rating] : "not rated"}`)
        break
    }
    return lines.join("\n")
  })
  return `Here is my finished mock interview.\n\n${blocks.join("\n\n")}\n\nMark it.`
}

const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null)
const grade = (v: unknown): ReviewGrade | null => (typeof v === "string" && (REVIEW_GRADES as string[]).includes(v) ? (v as ReviewGrade) : null)
const list = (v: unknown, n: number, max: number): string[] => (Array.isArray(v) ? v.map((x) => text(x, max)).filter((x): x is string => x !== null).slice(0, n) : [])

/**
 * Reads the marker's reply. Takes the outermost JSON object (some models add a sentence or fences around it) and
 * checks every field; returns null if anything needed is missing, so nothing half-formed is shown or saved.
 */
export function parseReview(reply: string, rounds: readonly MockRound[], model: string, at = Date.now()): MockReview | null {
  const start = reply.indexOf("{")
  const end = reply.lastIndexOf("}")
  if (start < 0 || end <= start) return null
  let data: unknown
  try {
    data = JSON.parse(reply.slice(start, end + 1))
  } catch {
    return null
  }
  if (!data || typeof data !== "object") return null
  const d = data as Record<string, unknown>
  const overall = (d.overall ?? {}) as Record<string, unknown>
  const og = grade(overall.grade)
  const summary = text(overall.summary, 800)
  if (!og || !summary || !Array.isArray(d.rounds)) return null

  const byNumber = new Map<number, Record<string, unknown>>()
  for (const [i, r] of (d.rounds as unknown[]).entries()) {
    if (!r || typeof r !== "object") continue
    const o = r as Record<string, unknown>
    byNumber.set(typeof o.round === "number" ? o.round : i + 1, o)
  }
  const out: RoundReview[] = []
  for (const [i, r] of rounds.entries()) {
    const o = byNumber.get(i + 1)
    const g = grade(o?.grade)
    const feedback = text(o?.feedback, 800)
    if (!o || !g || !feedback) return null
    out.push({ kind: r.kind, grade: g, feedback, improvements: list(o.improvements, 3, 300) })
  }
  return { at, model, overall: { grade: og, summary }, rounds: out, priorities: list(d.priorities, 3, 300) }
}
