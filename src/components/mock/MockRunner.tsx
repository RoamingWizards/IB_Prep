import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, Check, Clock, X } from "lucide-react"
import { GlowButton, Panel, ProgressBar } from "@/components/kit"
import { field } from "@/components/fields"
import { FlagButton, NoteEditor } from "@/components/MarkControls"
import { MultipleChoice } from "@/components/MultipleChoice"
import { InterviewerFollowUp } from "@/components/mock/InterviewerFollowUp"
import { saveMockInterview, type MockInterview } from "@/lib/db"
import { registerFlush } from "@/lib/flush"
import { formatClock } from "@/lib/behavioural"
import { useKeybinds, useShortcutHandlers } from "@/lib/keybindsContext"
import { updateMark, useMarks } from "@/lib/marks"
import {
  mathsAnswerText,
  MAX_RESPONSE,
  ROUND_LABEL,
  ROUND_TARGET_MS,
  SELF_RATINGS,
  summariseMock,
  type BehaviouralRound,
  type DealRound,
  type MathsRound,
  type MockRound,
  type SelfRating,
  type TechnicalRound,
} from "@/lib/mockInterview"
import { formatNumber, isCorrect, parseAnswer, unitHint } from "@/lib/quickMath"
import { useVisibleClock } from "@/lib/useVisibleClock"
import { cn } from "@/lib/utils"
import { useTeachMe } from "@/lib/teachMe"

interface Props {
  initial: MockInterview
  /** Back to the setup screen; an unfinished interview stays there to resume. */
  onExit: () => void
  /** Start a fresh mock with the same settings. */
  onAgain: () => void
}

/** Runs one mock interview, round by round, saving as it goes so it resumes after a restart. */
export function MockRunner({ initial, onExit, onAgain }: Props) {
  const [mock, setMock] = useState(initial)
  const mockRef = useRef(mock)
  const readElapsed = useRef<() => number>(() => mock.rounds[mock.index]?.elapsedMs ?? 0)
  const saveTimer = useRef(0)
  const setReader = useCallback((read: () => number) => {
    readElapsed.current = read
  }, [])
  const [error, setError] = useState<string | null>(null)

  /** Writes the interview now, with the current round's time read from the clock. */
  const save = useCallback(async () => {
    window.clearTimeout(saveTimer.current)
    const m = mockRef.current
    const r = m.rounds[m.index]
    const next = m.status === "active" && r && !r.done ? { ...m, rounds: m.rounds.map((x, i) => (i === m.index ? { ...x, elapsedMs: Math.round(readElapsed.current()) } : x)) } : m
    try {
      await saveMockInterview({ ...next, updatedAt: Date.now() })
      setError(null)
    } catch (err) {
      console.error("Could not save the mock interview", err)
      setError("Your progress could not be saved. Keep this window open and try again.")
    }
  }, [])
  useEffect(() => registerFlush(save), [save])
  useEffect(() => () => void save(), [save])

  const commit = useCallback(
    (next: MockInterview, now = false) => {
      mockRef.current = next
      setMock(next)
      window.clearTimeout(saveTimer.current)
      if (now) void save()
      else saveTimer.current = window.setTimeout(() => void save(), 500)
    },
    [save],
  )

  /** Changes the current round. */
  const patch = useCallback(
    (fn: (r: MockRound) => MockRound, now = false) => {
      const m = mockRef.current
      commit({ ...m, rounds: m.rounds.map((r, i) => (i === m.index ? fn(r) : r)) }, now)
    },
    [commit],
  )

  /** Closes the current round with its time and moves on, or finishes the interview after the last. */
  const finishRound = useCallback(() => {
    const m = mockRef.current
    const at = Date.now()
    const rounds = m.rounds.map((r, i) => (i === m.index ? { ...r, done: true, elapsedMs: Math.round(readElapsed.current()) } : r))
    const last = m.index + 1 >= m.rounds.length
    commit({ ...m, rounds, index: last ? m.index : m.index + 1, updatedAt: at, ...(last ? { status: "complete" as const, completedAt: at } : {}) }, true)
  }, [commit])

  if (mock.status !== "active") return <MockResults mock={mock} onExit={onExit} onAgain={onAgain} />

  const round = mock.rounds[mock.index]
  return (
    <RoundScreen key={mock.index} mock={mock} round={round} onReader={setReader} onExit={onExit} error={error}>
      {round.kind === "technical" && <TechnicalStage round={round} patch={patch} onDone={finishRound} />}
      {round.kind === "maths" && <MathsStage round={round} patch={patch} onDone={finishRound} />}
      {round.kind === "deal" && <DealStage round={round} patch={patch} onDone={finishRound} last={mock.index + 1 >= mock.rounds.length} />}
      {round.kind === "behavioural" && <BehaviouralStage round={round} patch={patch} onDone={finishRound} last={mock.index + 1 >= mock.rounds.length} />}
    </RoundScreen>
  )
}

type Patch = (fn: (r: MockRound) => MockRound, now?: boolean) => void

/** The header with the round's clock, and the round itself. Remounted for each round so its clock starts fresh. */
function RoundScreen({ mock, round, onReader, onExit, error, children }: { mock: MockInterview; round: MockRound; onReader: (read: () => number) => void; onExit: () => void; error: string | null; children: ReactNode }) {
  const clock = useVisibleClock(round.elapsedMs, !round.done)
  useTeachMe(teachSubject(round))
  useEffect(() => onReader(clock.read), [clock.read, onReader])
  const target = ROUND_TARGET_MS[round.kind]
  const over = clock.ms > target
  return (
    <div className="flex h-full min-h-0 flex-col gap-4" data-testid="mock-runner">
      <header className="shrink-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
            <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
            <span className="truncate">
              {ROUND_LABEL[round.kind]}
              <span className="font-normal text-muted-foreground"> · Mock interview</span>
            </span>
          </p>
          <div className="flex items-center gap-4">
            <p className={cn("flex items-center gap-1.5 font-mono text-sm tabular-nums", over ? "text-grade-hard" : "text-muted-foreground")} data-testid="mock-clock" title="Time on this round, against the time an interviewer would usually allow">
              <Clock className="size-4" aria-hidden />
              {formatClock(clock.ms)} / {formatClock(target)}
              {over && <span className="font-sans">· over time</span>}
            </p>
            <p className="text-sm text-muted-foreground tabular-nums" data-testid="mock-progress">
              Round {mock.index + 1} of {mock.rounds.length}
            </p>
            <GlowButton className="h-8 gap-1.5 px-3 text-sm" onClick={onExit} onMouseUp={(e) => e.currentTarget.blur()} data-testid="mock-exit">
              <ArrowLeft className="size-4" aria-hidden />
              Pause
            </GlowButton>
          </div>
        </div>
        <ProgressBar value={mock.index} max={mock.rounds.length} label="Mock interview progress" />
      </header>
      {error && (
        <p role="alert" className="shrink-0 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

/** A scrolling card with a pinned footer for the round's main action. */
/** What "Teach me" explains for a mock round: the question on screen (for maths, the current one). */
function teachSubject(round: MockRound): Parameters<typeof useTeachMe>[0] {
  switch (round.kind) {
    case "technical":
      return { title: round.title, parts: [["Type", "Technical interview question"], ["Topic", round.topic], ["Question", round.prompt], ["Given", round.givens?.map((g) => `${g.label}: ${g.value}`).join("\n")], ["The app's model answer", round.modelAnswer.join("\n\n")]] }
    case "maths": {
      const item = round.items[Math.min(round.current, round.items.length - 1)]
      return item ? { title: "Mental maths", parts: [["Type", "Mental maths question, answered without a calculator"], ["Question", item.prompt], ["Correct answer", `${item.answer}${item.units ? ` ${item.units}` : ""}`], ["The app's working", item.explanation]] } : null
    }
    case "deal":
      return { title: round.context, parts: [["Deal process stage", round.context], ["Multiple-choice question", round.prompt], ["Options", round.options.map((o) => `- ${o.text}`).join("\n")], ["Correct answer", round.options.find((o) => o.id === round.correctOptionId)?.text], ["The app's explanation", round.explanation.join("\n\n")]] }
    case "behavioural":
      return { title: round.title, parts: [["Behavioural interview question", round.prompt]] }
  }
}

function StageCard({ children, footer, testId }: { children: ReactNode; footer: ReactNode; testId: string }) {
  return (
    <div className="study-card flex min-h-0 flex-1 flex-col" data-testid={testId}>
      <div className="thin-scroll min-h-0 flex-auto overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">{children}</div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-[var(--hairline)] px-6 py-4 sm:px-8">{footer}</div>
    </div>
  )
}

function Prompt({ children }: { children: ReactNode }) {
  return <p className="font-display text-[clamp(1.375rem,2.1vw,2rem)] leading-[1.3] font-semibold">{children}</p>
}

function RatingChoice({ value, onChange, label }: { value: SelfRating | undefined; onChange: (r: SelfRating) => void; label: string }) {
  return (
    <div>
      <p id="mock-rating-label" className="mono-label mb-2">
        {label}
      </p>
      <div role="radiogroup" aria-labelledby="mock-rating-label" className="grid gap-2 sm:grid-cols-3" data-testid="mock-rating">
        {SELF_RATINGS.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={value === r.id}
            data-value={r.id}
            onClick={() => onChange(r.id)}
            onMouseUp={(e) => e.currentTarget.blur()}
            className={cn(
              "rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-4 py-3 text-left transition-colors outline-none hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring",
              value === r.id && "border-primary",
            )}
          >
            <span className="block text-sm font-medium">{r.label}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{r.hint}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function ResponseBox({ id, value, onChange, placeholder, label }: { id: string; value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-muted-foreground">
        {label}
      </label>
      <textarea id={id} rows={6} value={value} maxLength={MAX_RESPONSE} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(field, "resize-y")} data-testid="mock-response" />
    </div>
  )
}

function TechnicalStage({ round, patch, onDone }: { round: TechnicalRound; patch: Patch; onDone: () => void }) {
  const marks = useMarks()
  useShortcutHandlers({ flag: () => void updateMark(round.exerciseId, round.exerciseKind, { flagged: !marks.get(round.exerciseId)?.flagged }) })
  return (
    <StageCard
      testId="mock-technical"
      footer={
        round.revealed ? (
          <GlowButton tone="blue" solid className="h-11 px-6" disabled={!round.rating} onClick={onDone} title={round.rating ? undefined : "Rate your answer first"} data-testid="mock-next">
            Next round
          </GlowButton>
        ) : (
          <GlowButton tone="blue" solid className="h-11 px-6" onClick={() => patch((r) => ({ ...r, revealed: true }), true)} data-testid="mock-reveal">
            Show the model answer
          </GlowButton>
        )
      }
    >
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <p className="min-w-0 text-sm text-muted-foreground">{round.topic}</p>
          <FlagButton itemId={round.exerciseId} kind={round.exerciseKind} />
        </div>
        <Prompt>{round.prompt}</Prompt>
        {round.givens && (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-[0.9375rem]">
            {round.givens.map((g) => (
              <div key={g.label} className="contents">
                <dt className="text-muted-foreground">{g.label}</dt>
                <dd className="tabular-nums">{g.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <ResponseBox
          id="mock-technical-answer"
          label="Your answer"
          value={round.response}
          onChange={(v) => patch((r) => ({ ...r, response: v }))}
          placeholder="Answer out loud as you would in the interview, then note your key points here or type your answer in full."
        />
        <InterviewerFollowUp question={round.prompt} modelAnswer={round.modelAnswer.join("\n\n")} response={round.response} />
        {round.revealed && (
          <div className="space-y-5" data-testid="mock-model-answer">
            <Panel inset className="space-y-3 p-5 text-[0.9375rem] leading-[1.65]">
              <p className="mono-label">Model answer</p>
              {round.modelAnswer.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </Panel>
            <NoteEditor itemId={round.exerciseId} kind={round.exerciseKind} />
            <RatingChoice label="How did your answer compare?" value={round.rating} onChange={(rating) => patch((r) => ({ ...r, rating }), true)} />
          </div>
        )}
      </div>
    </StageCard>
  )
}

function MathsStage({ round, patch, onDone }: { round: MathsRound; patch: Patch; onDone: () => void }) {
  const item = round.items[round.current]
  const answered = item.correct !== undefined
  const [message, setMessage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const last = round.current + 1 >= round.items.length
  useEffect(() => {
    if (!answered) inputRef.current?.focus()
  }, [round.current, answered])

  function submit() {
    if (answered) return
    const parsed = parseAnswer(round.draft)
    if (parsed.kind === "blank") return setMessage("Type a number first.")
    if (parsed.kind === "invalid") return setMessage("That is not a number. Use digits, a decimal point and commas only.")
    setMessage(null)
    const correct = isCorrect(parsed.value, item.answer, item.tolerance)
    patch((r) => {
      const m = r as MathsRound
      return { ...m, items: m.items.map((x, i) => (i === m.current ? { ...x, entered: m.draft, correct } : x)) }
    }, true)
  }
  function next() {
    if (!answered) return
    if (last) onDone()
    else patch((r) => ({ ...(r as MathsRound), current: (r as MathsRound).current + 1, draft: "" }), true)
  }
  const { label } = useKeybinds()
  const continueHint = label("choiceContinue")
  useShortcutHandlers({ choiceContinue: () => (answered ? next() : undefined) })

  return (
    <StageCard
      testId="mock-maths"
      footer={
        answered ? (
          <GlowButton tone="blue" solid className="h-11 px-6" onClick={next} onMouseUp={(e) => e.currentTarget.blur()} data-testid="mock-next">
            {last ? "Next round" : "Next question"}
            {continueHint && <kbd>{continueHint}</kbd>}
          </GlowButton>
        ) : (
          <GlowButton tone="blue" solid className="h-11 px-6" onClick={submit} onMouseUp={(e) => e.currentTarget.blur()} data-testid="mock-submit">
            Submit
          </GlowButton>
        )
      }
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        Question {round.current + 1} of {round.items.length} · no calculator
      </p>
      <p className="mt-3 font-display text-[clamp(2rem,3.4vw,3.25rem)] leading-[1.15] font-bold" data-testid="mock-maths-prompt">
        {item.prompt}
      </p>
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor="mock-maths-input" className="mb-2 block text-base text-muted-foreground">
          Your answer{item.units ? ` (${item.units})` : ""}
        </label>
        <div className="flex max-w-xl items-center gap-3">
          <input
            id="mock-maths-input"
            ref={inputRef}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={answered ? (item.entered ?? "") : round.draft}
            readOnly={answered}
            aria-invalid={message ? true : undefined}
            aria-describedby="mock-maths-hint mock-maths-message"
            onChange={(e) => {
              setMessage(null)
              const v = e.target.value.slice(0, 40)
              patch((r) => ({ ...(r as MathsRound), draft: v }))
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return
              e.preventDefault()
              if (e.repeat) return
              if (answered) next()
              else submit()
            }}
            className="h-16 min-w-0 flex-1 rounded-sm border border-[var(--hairline)] bg-[var(--inset)] px-5 font-mono text-3xl tabular-nums outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring read-only:opacity-80"
            placeholder="0"
            data-testid="mock-maths-input"
          />
          {item.units && <span className="min-w-8 text-2xl text-muted-foreground">{item.units}</span>}
        </div>
        <p id="mock-maths-hint" className="mt-2 text-sm text-muted-foreground">
          {unitHint(item.units)}
        </p>
        <p id="mock-maths-message" role="alert" className="mt-2 min-h-5 text-sm text-destructive">
          {message}
        </p>
      </form>
      {answered && (
        <Panel inset className="mt-2 p-5" role="status" data-testid="mock-maths-feedback">
          <p className={cn("flex items-center gap-2 font-medium", item.correct ? "text-grade-easy" : "text-grade-again")}>
            {item.correct ? <Check className="size-5" aria-hidden /> : <X className="size-5" aria-hidden />}
            {item.correct ? "Correct" : "Not quite"}
          </p>
          <p className="mt-2 text-sm tabular-nums">
            {item.correct ? "Answer: " : "The correct answer is "}
            <span className="font-medium">{mathsAnswerText(item)}</span>
          </p>
          <p className="mt-3 text-[0.9375rem] leading-[1.65] text-foreground/90">{item.explanation}</p>
        </Panel>
      )}
    </StageCard>
  )
}

function DealStage({ round, patch, onDone, last }: { round: DealRound; patch: Patch; onDone: () => void; last: boolean }) {
  const submitted = round.correct !== undefined
  const marks = useMarks()
  const select = (id: string) => !submitted && patch((r) => ({ ...(r as DealRound), selected: id }))
  const submit = () => {
    if (submitted || !round.selected) return
    patch((r) => ({ ...(r as DealRound), correct: (r as DealRound).selected === (r as DealRound).correctOptionId }), true)
  }
  const advance = () => (submitted ? onDone() : submit())
  useShortcutHandlers({
    choiceA: () => round.options[0] && select(round.options[0].id),
    choiceB: () => round.options[1] && select(round.options[1].id),
    choiceC: () => round.options[2] && select(round.options[2].id),
    choiceD: () => round.options[3] && select(round.options[3].id),
    choiceE: () => round.options[4] && select(round.options[4].id),
    choiceContinue: advance,
    flag: () => void updateMark(round.choiceId, "choice", { flagged: !marks.get(round.choiceId)?.flagged }),
  })
  return (
    <MultipleChoice
      context={round.context}
      prompt={round.prompt}
      options={round.options}
      selectedId={round.selected ?? null}
      onSelect={select}
      submitted={submitted}
      correctOptionId={round.correctOptionId}
      explanation={round.explanation}
      onSubmit={submit}
      onNext={onDone}
      nextLabel={last ? "See results" : "Next round"}
      markId={round.choiceId}
    />
  )
}

function BehaviouralStage({ round, patch, onDone, last }: { round: BehaviouralRound; patch: Patch; onDone: () => void; last: boolean }) {
  return (
    <StageCard
      testId="mock-behavioural"
      footer={
        <GlowButton tone="blue" solid className="h-11 px-6" disabled={!round.rating} onClick={onDone} title={round.rating ? undefined : "Rate your answer first"} data-testid="mock-next">
          {last ? "See results" : "Next round"}
        </GlowButton>
      }
    >
      <div className="space-y-6">
        <p className="text-sm text-muted-foreground">{round.title}</p>
        <Prompt>{round.prompt}</Prompt>
        <ResponseBox
          id="mock-behavioural-answer"
          label="Your answer"
          value={round.response}
          onChange={(v) => patch((r) => ({ ...r, response: v }))}
          placeholder="Answer out loud, aiming for about two minutes, then note what you said. For an experience question, cover the situation, your task, what you did and the result."
        />
        <InterviewerFollowUp question={round.prompt} response={round.response} />
        <RatingChoice label="How did it go?" value={round.rating} onChange={(rating) => patch((r) => ({ ...r, rating }), true)} />
      </div>
    </StageCard>
  )
}

const RATING_TEXT: Record<SelfRating, string> = { strong: "Strong", partial: "Partly there", missed: "Missed it" }

/** The finished interview: what was marked, how the learner rated the rest, and time against the advisory times. */
export function MockResults({ mock, onExit, onAgain }: { mock: MockInterview; onExit: () => void; onAgain: () => void }) {
  const s = summariseMock(mock.rounds)
  return (
    <div className="study-card thin-scroll max-h-full overflow-y-auto px-6 py-7 sm:px-8" data-testid="mock-results">
      <h1 className="font-display text-3xl font-semibold">{mock.status === "complete" ? "Mock interview complete" : "Mock interview (not finished)"}</h1>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="panel-inset p-4">
          <dt className="mono-label">Marked answers</dt>
          <dd className="mt-1 font-display text-3xl font-bold tabular-nums" data-testid="mock-score">
            {s.objective.correct} / {s.objective.total}
          </dd>
          <dd className="mt-1 text-xs text-muted-foreground">Mental maths and the deal question</dd>
        </div>
        <div className="panel-inset p-4">
          <dt className="mono-label">Your ratings</dt>
          {s.self.map((x) => (
            <dd key={x.kind} className="mt-1 text-sm">
              {ROUND_LABEL[x.kind]}: <span className="font-medium">{x.rating ? RATING_TEXT[x.rating] : "Not rated"}</span>
            </dd>
          ))}
        </div>
        <div className="panel-inset p-4">
          <dt className="mono-label">Time</dt>
          <dd className={cn("mt-1 font-display text-3xl font-bold tabular-nums", s.totalMs > s.targetMs && "text-grade-hard")}>{formatClock(s.totalMs)}</dd>
          <dd className="mt-1 text-xs text-muted-foreground">
            Usual allowance {formatClock(s.targetMs)}
            {s.over.length > 0 && ` · over time on ${s.over.map((k) => ROUND_LABEL[k].toLowerCase()).join(", ")}`}
          </dd>
        </div>
      </dl>

      <ol className="mt-6 divide-y divide-[var(--hairline)] rounded-sm border border-[var(--hairline)] bg-[var(--inset)]">
        {mock.rounds.map((r, i) => (
          <li key={i} className="space-y-2 px-4 py-4 text-sm" data-testid="mock-result-row">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">
                {i + 1}. {ROUND_LABEL[r.kind]}
              </p>
              <p className={cn("font-mono text-xs tabular-nums", r.elapsedMs > ROUND_TARGET_MS[r.kind] ? "text-grade-hard" : "text-muted-foreground")}>
                {formatClock(r.elapsedMs)} / {formatClock(ROUND_TARGET_MS[r.kind])}
              </p>
            </div>
            {r.kind === "technical" && (
              <>
                <p className="text-muted-foreground">{r.prompt}</p>
                <p>{r.rating ? `You rated it: ${RATING_TEXT[r.rating]}` : "Not rated"}</p>
              </>
            )}
            {r.kind === "behavioural" && (
              <>
                <p className="text-muted-foreground">{r.prompt}</p>
                <p>{r.rating ? `You rated it: ${RATING_TEXT[r.rating]}` : "Not rated"}</p>
              </>
            )}
            {r.kind === "deal" && (
              <>
                <p className="text-muted-foreground">{r.prompt}</p>
                <p className={r.correct ? "text-grade-easy" : "text-grade-again"}>
                  {r.correct === undefined ? "Not answered" : r.correct ? "Correct" : `Not quite: the answer was ${r.options.find((o) => o.id === r.correctOptionId)?.text ?? ""}`}
                </p>
              </>
            )}
            {r.kind === "maths" && (
              <ul className="space-y-1">
                {r.items.map((it, j) => (
                  <li key={j} className="flex flex-wrap gap-x-2">
                    <span className={it.correct ? "text-grade-easy" : "text-grade-again"}>{it.correct ? "✓" : "✗"}</span>
                    <span>{it.prompt}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {it.correct === undefined ? "not answered" : it.correct ? mathsAnswerText(it) : `you entered ${formatEntered(it.entered)}, answer ${mathsAnswerText(it)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">Mock interviews are kept in History. They do not change your concept mastery or review schedule; flag any question you want to come back to.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <GlowButton tone="blue" solid className="h-10 px-4" onClick={onAgain} data-testid="mock-again">
          New mock interview
        </GlowButton>
        <GlowButton className="h-10 px-4" onClick={onExit}>
          Back
        </GlowButton>
      </div>
    </div>
  )
}

function formatEntered(text: string | undefined) {
  const p = parseAnswer(text ?? "")
  return p.kind === "number" ? formatNumber(p.value) : (text ?? "")
}
