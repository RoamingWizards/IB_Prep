import { useEffect, useRef, useState } from "react"
import { MessageSquareReply } from "lucide-react"
import { GlowButton } from "@/components/kit"
import { field } from "@/components/fields"
import { runAi, useAiStatus, type AiMessage } from "@/lib/ai"
import { describeExercise } from "@/lib/aiPrompts"
import { INTERVIEWER_SYSTEM, MAX_RESPONSE } from "@/lib/mockInterview"
import { cn } from "@/lib/utils"

interface Props {
  question: string
  /** The app's model answer, when there is one. */
  modelAnswer?: string
  /** What the candidate answered, as typed. */
  response: string
  className?: string
}

/**
 * With the AI assistant set up (desktop app only), the interviewer asks one follow-up on the candidate's answer, then
 * gives brief feedback on the reply. Like the Ask panel, nothing here is saved or counts towards results.
 */
export function InterviewerFollowUp({ question, modelAnswer, response, className }: Props) {
  const { available, status } = useAiStatus()
  const [followUp, setFollowUp] = useState("")
  const [reply, setReply] = useState("")
  const [feedback, setFeedback] = useState("")
  const [history, setHistory] = useState<AiMessage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [cancel, setCancel] = useState<(() => void) | null>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  useEffect(() => () => cancelRef.current?.(), [])
  if (!available || !status?.ready) return null

  async function run(messages: AiMessage[], onText: (piece: string) => void) {
    setError(null)
    const job = runAi({ task: "ask", system: INTERVIEWER_SYSTEM, messages }, onText)
    cancelRef.current = job.cancel
    setCancel(() => job.cancel)
    const result = await job.done
    cancelRef.current = null
    setCancel(null)
    if (!result.ok) setError(result.message)
    return result
  }

  async function ask() {
    setFollowUp("")
    const first: AiMessage = {
      role: "user",
      content: `${describeExercise([
        ["Interview question", question],
        ["The app's model answer", modelAnswer],
        ["Candidate's answer", response.trim() || "(The candidate wrote nothing down.)"],
      ])}\nAsk me one follow-up question.`,
    }
    const result = await run([first], (piece) => setFollowUp((t) => t + piece))
    if (result.ok) setHistory([first, { role: "assistant", content: result.text }])
  }

  async function send() {
    if (!reply.trim()) return
    setFeedback("")
    const messages: AiMessage[] = [...history, { role: "user", content: `My answer to your follow-up: ${reply.trim()}\n\nNow give me your feedback.` }]
    const result = await run(messages, (piece) => setFeedback((t) => t + piece))
    if (result.ok) setHistory([...messages, { role: "assistant", content: result.text }])
  }

  const busy = cancel !== null
  return (
    <section aria-label="Interviewer follow-up" className={cn("space-y-3", className)} data-testid="mock-followup">
      {!followUp && !busy ? (
        <GlowButton className="h-9 px-3.5 text-xs" onClick={() => void ask()} onMouseUp={(e) => e.currentTarget.blur()} data-testid="mock-followup-ask">
          <MessageSquareReply className="size-4" aria-hidden />
          Interviewer follow-up (AI)
        </GlowButton>
      ) : (
        <div className="space-y-3 rounded-sm border border-[var(--hairline)] bg-[var(--inset)] p-4">
          <p className="mono-label">Interviewer · {status.model}</p>
          <p className="text-[0.9375rem] leading-[1.65] whitespace-pre-wrap" aria-live="polite">
            {followUp || <span className="text-muted-foreground">Thinking…</span>}
          </p>
          {followUp && !busy && !feedback && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={reply}
                maxLength={MAX_RESPONSE}
                onChange={(e) => setReply(e.target.value)}
                aria-label="Your reply to the follow-up"
                placeholder="Your reply"
                className={cn(field, "resize-y")}
              />
              <GlowButton className="h-9 px-3.5 text-xs" disabled={!reply.trim()} onClick={() => void send()}>
                Send reply
              </GlowButton>
            </div>
          )}
          {(feedback || (busy && history.length > 0)) && (
            <div className="space-y-1 border-t border-[var(--hairline)] pt-3">
              <p className="mono-label">You</p>
              <p className="pb-2 text-[0.9375rem] leading-[1.65] whitespace-pre-wrap text-muted-foreground">{reply}</p>
              <p className="mono-label">Feedback</p>
              <p className="text-[0.9375rem] leading-[1.65] whitespace-pre-wrap text-foreground/90" aria-live="polite">
                {feedback || <span className="text-muted-foreground">Thinking…</span>}
              </p>
            </div>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
