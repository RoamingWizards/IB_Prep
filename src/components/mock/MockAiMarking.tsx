import { useEffect, useRef, useState } from "react"
import { Sparkles } from "lucide-react"
import { GlowButton } from "@/components/kit"
import { runAi, useAiStatus } from "@/lib/ai"
import { gbDate } from "@/lib/dates"
import type { MockInterview } from "@/lib/db"
import { describeMock, GRADE_LABEL, MOCK_REVIEW_SYSTEM, parseReview, type MockReview, type ReviewGrade, type RoundReview } from "@/lib/mockReview"
import { cn } from "@/lib/utils"

const REVIEW_DATE = gbDate({ day: "numeric", month: "short", year: "numeric" })

const GRADE_TONE: Record<ReviewGrade, string> = {
  strong: "text-grade-easy border-grade-easy/50",
  solid: "text-grade-good border-grade-good/50",
  "needs-work": "text-grade-hard border-grade-hard/50",
  weak: "text-grade-again border-grade-again/50",
  unclear: "text-muted-foreground border-[var(--hairline)]",
}

export function GradeTag({ grade, className }: { grade: ReviewGrade; className?: string }) {
  return <span className={cn("inline-block rounded-sm border px-1.5 py-0.5 font-mono text-[0.6875rem] tracking-[0.08em] uppercase", GRADE_TONE[grade], className)}>{GRADE_LABEL[grade]}</span>
}

interface Props {
  mock: MockInterview
  review: MockReview | undefined
  /** Called with a checked review; the caller keeps it with the interview. */
  onReviewed: (review: MockReview) => Promise<void>
}

/**
 * Asks the AI assistant to mark the whole finished interview and suggest improvements. Only offered when the assistant
 * is set up (desktop app); a review already kept with the interview is shown either way.
 */
export function MockAiMarking({ mock, review, onReviewed }: Props) {
  const { available, status } = useAiStatus()
  const [running, setRunning] = useState<(() => void) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  useEffect(() => () => cancelRef.current?.(), [])

  const ready = available && status?.ready === true
  if (!review && !ready) return null

  async function mark() {
    if (!status) return
    setError(null)
    const job = runAi({ task: "ask", system: MOCK_REVIEW_SYSTEM, messages: [{ role: "user", content: describeMock(mock.rounds) }] })
    cancelRef.current = job.cancel
    setRunning(() => job.cancel)
    const result = await job.done
    cancelRef.current = null
    setRunning(null)
    if (!result.ok) {
      if (result.code !== "cancelled") setError(result.message)
      return
    }
    const parsed = parseReview(result.text, mock.rounds, status.model)
    if (!parsed) {
      setError("The marker's reply could not be read. Try again, or choose a more capable model in Settings → AI.")
      return
    }
    try {
      await onReviewed(parsed)
    } catch (err) {
      console.error("Could not keep the AI review", err)
      setError("The review is shown here but could not be saved with the interview.")
    }
  }

  const provider = status ? status.providers[status.provider]?.label : null
  return (
    <section aria-label="AI marking" className="panel-inset mt-5 space-y-4 p-5" data-testid="mock-ai-marking">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="flex items-center gap-2 text-[0.9375rem] font-medium">
            <Sparkles className="size-4 text-primary" aria-hidden />
            AI marking
            {review && <GradeTag grade={review.overall.grade} className="ml-1" />}
          </h2>
          <p className="text-sm text-muted-foreground">
            {review
              ? `Marked by ${review.model} on ${REVIEW_DATE.format(review.at)}. Advice only: it does not change your marks or mastery.`
              : `An AI marker grades each round and suggests improvements. It sees the questions, the notes you typed and your results${provider ? `, which are sent to ${provider}` : ""}. Spoken answers are not recorded, so it can only judge what you wrote down.`}
          </p>
        </div>
        {ready &&
          (running ? (
            <GlowButton className="h-9 px-3.5 text-xs" onClick={() => running()} data-testid="mock-ai-stop">
              Stop
            </GlowButton>
          ) : (
            <GlowButton tone={review ? undefined : "blue"} solid={!review} className="h-9 px-3.5 text-xs" onClick={() => void mark()} onMouseUp={(e) => e.currentTarget.blur()} data-testid="mock-ai-mark">
              {review ? "Mark again" : "Mark with AI"}
            </GlowButton>
          ))}
      </div>

      {running && (
        <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="mock-ai-progress">
          Marking your interview…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive" data-testid="mock-ai-error">
          {error}
        </p>
      )}

      {review && !running && (
        <div className="space-y-4 border-t border-[var(--hairline)] pt-4" data-testid="mock-ai-review">
          <p className="text-[0.9375rem] leading-[1.65]">{review.overall.summary}</p>
          {review.priorities.length > 0 && (
            <div className="space-y-2">
              <p className="mono-label">Practise next</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                {review.priorities.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
            </div>
          )}
          <p className="text-xs text-muted-foreground">AI marking can be wrong. Check it against the model answers.</p>
        </div>
      )}
    </section>
  )
}

/** The marker's view of one round, shown under that round in the results. */
export function RoundReviewNote({ review }: { review: RoundReview }) {
  return (
    <div className="mt-2 space-y-2 rounded-sm border border-[var(--hairline)] bg-card px-3.5 py-3" data-testid="mock-ai-round">
      <p className="flex flex-wrap items-center gap-2">
        <span className="mono-label">AI marker</span>
        <GradeTag grade={review.grade} />
      </p>
      <p className="leading-relaxed">{review.feedback}</p>
      {review.improvements.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 leading-relaxed text-muted-foreground">
          {review.improvements.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
