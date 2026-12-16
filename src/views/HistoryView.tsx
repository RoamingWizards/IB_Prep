import { useEffect, useState } from "react"
import { Pager, Panel, Segmented } from "@/components/kit"
import { pageOf } from "@/lib/paging"
import { DATE_RANGES, rangeStart, type DateRange } from "@/lib/dateRange"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { QuickMathStats } from "@/components/QuickMathStats"
import { useContent } from "@/content/contentContext"
import { formatDuration, summarise } from "@/lib/quickMath"
import { formatClock } from "@/lib/behavioural"
import {
  getRecentAttempts,
  getBehaviouralSessions,
  getMockInterviews,
  getPaperLboAttempts,
  getQuickMathResults,
  getQuickMathSessions,
  getRecentChoiceAttempts,
  getSessions,
  getStatementAttempts,
  getValuationAttempts,
  getWalks,
  RATINGS,
  type Attempt,
  type BehaviouralSession,
  type MockInterview,
  type PaperLboAttempt,
  type ChoiceAttempt,
  type QuickMathResult,
  type QuickMathSession,
  type Session,
  type StatementAttempt,
  type ValuationAttempt,
  type Walk,
} from "@/lib/db"
import { gbDate } from "@/lib/dates"
import { summariseMock, type SelfRating } from "@/lib/mockInterview"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"

const RATING_TEXT: Record<SelfRating, string> = { strong: "Strong", partial: "Partly there", missed: "Missed it" }

const fmt = gbDate({
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})

const PAGE_SIZE = 10
type Section = "cards" | "walks" | "statements" | "valuation" | "quickMaths" | "paperLbo" | "behavioural" | "mock"

export function HistoryView() {
  const [section, setSection] = useState<Section | null>(null)
  const [range, setRange] = useState<DateRange>("all")
  const [page, setPage] = useState(0)
  const [now] = useState(() => Date.now())
  const { exercisesById, processesById, choicesById } = useContent()
  const [data, setData] = useState<{
    sessions: Session[]
    attempts: Attempt[]
    walks: Walk[]
    choiceAttempts: ChoiceAttempt[]
    statementAttempts: StatementAttempt[]
    valuationAttempts: ValuationAttempt[]
    quickMathSessions: QuickMathSession[]
    quickMathResults: QuickMathResult[]
    behaviouralSessions: BehaviouralSession[]
    paperLbo: PaperLboAttempt[]
    mocks: MockInterview[]
  } | null>(null)

  useEffect(() => {
    Promise.all([getSessions(), getRecentAttempts(50), getWalks(), getRecentChoiceAttempts(50), getStatementAttempts(), getValuationAttempts(), getQuickMathSessions(), getQuickMathResults(), getBehaviouralSessions(), getPaperLboAttempts(), getMockInterviews()]).then(
      ([sessions, attempts, walks, choiceAttempts, allStatements, allValuation, allMath, mathResults, behavioural, lbo, mocks]) =>
        setData({
          sessions,
          attempts,
          walks,
          choiceAttempts,
          statementAttempts: allStatements.filter((a) => a.status === "submitted").slice(0, 50),
          valuationAttempts: allValuation.filter((a) => a.status === "submitted").slice(0, 50),
          // A session nobody answered a question in is not worth listing.
          quickMathSessions: allMath.filter((s) => Object.keys(s.answers).length > 0).slice(0, 50),
          quickMathResults: mathResults,
          behaviouralSessions: behavioural.slice(0, 100),
          paperLbo: lbo.filter((a) => a.status === "submitted").slice(0, 100),
          mocks: mocks.filter((m) => m.status === "complete").slice(0, 100),
        }),
    )
  }, [])

  if (!data) return null
  // One date filter for every list; each record is dated by when it started, was answered or was submitted.
  const from = rangeStart(range, now)
  const within = <T,>(list: T[], at: (x: T) => number) => list.filter((x) => at(x) >= from)
  const sessions = within(data.sessions, (x) => x.startedAt)
  const attempts = within(data.attempts, (x) => x.at)
  const choiceAttempts = within(data.choiceAttempts, (x) => x.at)
  const statementAttempts = within(data.statementAttempts, (x) => x.submittedAt ?? x.updatedAt)
  const valuationAttempts = within(data.valuationAttempts, (x) => x.submittedAt ?? x.updatedAt)
  const quickMathSessions = within(data.quickMathSessions, (x) => x.startedAt)
  const quickMathResults = data.quickMathResults
  const behaviouralSessions = within(data.behaviouralSessions, (x) => x.at)
  const paperLbo = within(data.paperLbo, (x) => x.submittedAt ?? x.startedAt)
  const mocks = within(data.mocks, (x) => x.startedAt)
  // A walk nobody answered a stage in (for example one replaced by "Start over") is not worth listing.
  const walks = within(
    data.walks.filter((w) => w.status === "active" || Object.keys(w.results).length > 0),
    (x) => x.startedAt,
  )

  // One kind of record at a time, a page at a time, so History never becomes one long scroll.
  const sections: { id: Section; label: string; lists: unknown[][]; any: boolean }[] = [
    { id: "cards", label: "Questions & Scenarios", lists: [sessions, attempts], any: data.sessions.length + data.attempts.length > 0 },
    { id: "walks", label: "Deal Walks", lists: [walks, choiceAttempts], any: data.walks.length + data.choiceAttempts.length > 0 },
    { id: "statements", label: "Three Statements", lists: [statementAttempts], any: data.statementAttempts.length > 0 },
    { id: "valuation", label: "Valuation Builder", lists: [valuationAttempts], any: data.valuationAttempts.length > 0 },
    { id: "quickMaths", label: "Quick Maths", lists: [quickMathSessions], any: data.quickMathSessions.length > 0 },
    { id: "paperLbo", label: "Paper LBO", lists: [paperLbo], any: data.paperLbo.length > 0 },
    { id: "behavioural", label: "Behavioural", lists: [behaviouralSessions], any: data.behaviouralSessions.length > 0 },
    { id: "mock", label: "Mock interviews", lists: [mocks], any: data.mocks.length > 0 },
  ]
  const shown = sections.filter((x) => x.any)
  const active = shown.find((x) => x.id === section)?.id ?? shown[0]?.id ?? null
  const activeLists = shown.find((x) => x.id === active)?.lists ?? []
  const total = Math.max(0, ...activeLists.map((l) => l.length))
  const pg = <T,>(list: T[]) => pageOf(list, page, PAGE_SIZE)
  const nothingInRange = activeLists.every((l) => l.length === 0)

  return (
    <div className="w-full space-y-6">
      <h1 className="page-title">History</h1>

      {shown.length > 0 && (
        <div className="space-y-4">
          <nav aria-label="Kind of record" className="flex flex-wrap gap-x-6 border-b border-[var(--hairline)] text-sm" data-testid="history-tabs">
            {shown.map((x) => {
              const count = x.lists.reduce((n, l) => Math.max(n, l.length), 0)
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-current={x.id === active ? "page" : undefined}
                  onClick={() => (setSection(x.id), setPage(0))}
                  onMouseUp={(e) => e.currentTarget.blur()}
                  className={cn(
                    "-mb-px flex items-center gap-2 border-b-2 py-2.5 transition-colors outline-none focus-visible:text-foreground",
                    x.id === active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {x.label}
                  <span className="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">{count}</span>
                </button>
              )
            })}
          </nav>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented value={range} onChange={(r) => (setRange(r), setPage(0))} label="Date" testId="history-range" options={DATE_RANGES} />
            <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} noun="records" />
          </div>
          {nothingInRange && (
            <Panel className="p-6">
              <p className="text-sm text-muted-foreground">Nothing in this date range. Choose a longer range to see older records.</p>
            </Panel>
          )}
        </div>
      )}

      {shown.length === 0 && (
        <Panel className="p-6">
          <p className="text-muted-foreground" data-testid="history-empty">
            No attempts yet. Grade a card in Questions or Scenarios, finish a stage in Deal Walks or submit a Three Statements or Valuation Builder attempt, answer a Quick Maths question or a paper LBO, practise a Behavioural question or finish a mock interview, and it will appear here.
          </p>
        </Panel>
      )}

      {active === "cards" && sessions.length > 0 && (
        <>
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-medium">Sessions</h2>
            <Table data-testid="sessions-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Started</TableHead>
                  <TableHead>Deck</TableHead>
                  <TableHead className="text-right">Cards</TableHead>
                  {RATINGS.map((r) => (
                    <TableHead key={r} className="text-right capitalize">
                      {r}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pg(sessions).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{fmt.format(s.startedAt)}</TableCell>
                    <TableCell>{s.kind === "question" ? "Questions" : "Scenarios"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {RATINGS.reduce((n, r) => n + s.counts[r], 0)}
                    </TableCell>
                    {RATINGS.map((r) => (
                      <TableCell key={r} className="text-right tabular-nums">
                        {s.counts[r]}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-medium">Recent attempts</h2>
            <Table data-testid="attempts-table">
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Exercise</TableHead>
                  <TableHead>Rating</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pg(attempts).map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-nowrap">{fmt.format(a.at)}</TableCell>
                    <TableCell>{exercisesById.get(a.exerciseId)?.title ?? a.exerciseId}</TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {a.rating}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        </>
      )}

      {active === "walks" && walks.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Deal Walks</h2>
          <Table data-testid="walks-table">
            <TableHeader>
              <TableRow>
                <TableHead>Started</TableHead>
                <TableHead>Process</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(walks).map((w) => {
                const process = processesById.get(w.processId)
                const correct = Object.values(w.results).filter((r) => r.correct).length
                const answered = Object.keys(w.results).length
                return (
                  <TableRow key={w.sessionId}>
                    <TableCell className="whitespace-nowrap">{fmt.format(w.startedAt)}</TableCell>
                    <TableCell>{process?.title ?? w.processId}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {correct} / {process?.stages.length ?? answered}
                    </TableCell>
                    <TableCell>{w.status === "active" ? "In progress" : w.status[0].toUpperCase() + w.status.slice(1)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "walks" && choiceAttempts.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Multiple-choice results</h2>
          <Table data-testid="choice-attempts-table">
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Answer chosen</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(choiceAttempts).map((a) => {
                const process = processesById.get(a.processId)
                const stage = process?.stages.find((s) => s.id === a.stageId)
                const option = choicesById.get(a.choiceId)?.options.find((o) => o.id === a.selectedOptionId)
                return (
                  <TableRow key={a.id}>
                    <TableCell className="whitespace-nowrap">{fmt.format(a.at)}</TableCell>
                    <TableCell>
                      {process?.title ?? a.processId} › {stage?.title ?? a.stageId}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{option?.text ?? a.selectedOptionId}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={a.correct ? "border-current/45 text-grade-easy" : "border-current/45 text-grade-again"}>{a.correct ? "Correct" : "Incorrect"}</Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "statements" && statementAttempts.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Three Statements</h2>
          <Table data-testid="statement-attempts-table">
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Exercise</TableHead>
                <TableHead className="text-right">Figures correct</TableHead>
                <TableHead className="text-right">Required changes done</TableHead>
                <TableHead className="text-right">Missed</TableHead>
                <TableHead className="text-right">Unnecessary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(statementAttempts).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">{fmt.format(a.submittedAt ?? a.updatedAt)}</TableCell>
                  <TableCell>{a.snapshot.title}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.grade?.correctFigures} / {a.grade?.totalFigures}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.grade?.completed} / {a.grade?.requiredChanges}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.grade?.missed}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.grade?.unnecessary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "quickMaths" && quickMathSessions.length > 0 && (
        <>
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-medium">Quick Maths sessions</h2>
            <Table data-testid="quickmath-sessions-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Started</TableHead>
                  <TableHead>Practice</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="text-right">Accuracy</TableHead>
                  <TableHead className="text-right">Total time</TableHead>
                  <TableHead className="text-right">Average response</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pg(quickMathSessions).map((s) => {
                  const sum = summarise(s.questions, s.answers)
                  return (
                    <TableRow key={s.id} data-testid="quickmath-session-row">
                      <TableCell className="whitespace-nowrap">{fmt.format(s.startedAt)}</TableCell>
                      <TableCell>
                        {s.selection.category ?? "All categories"} · {s.selection.difficulty ? s.selection.difficulty[0].toUpperCase() + s.selection.difficulty.slice(1) : "All difficulties"} ·{" "}
                        {s.mode === "timed" ? "Timed" : "Untimed"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {sum.correct} / {sum.total}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{sum.answered > 0 ? `${Math.round(sum.accuracy * 100)}%` : "–"}</TableCell>
                      <TableCell className="text-right tabular-nums">{sum.totalMs === null ? "–" : formatDuration(sum.totalMs)}</TableCell>
                      <TableCell className="text-right tabular-nums">{sum.averageMs === null ? "–" : formatDuration(sum.averageMs)}</TableCell>
                      <TableCell>{s.status === "active" ? "In progress" : s.status === "complete" ? "Complete" : "Abandoned"}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Panel>
          <QuickMathStats results={quickMathResults} />
        </>
      )}

      {active === "behavioural" && behaviouralSessions.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Behavioural practice</h2>
          <Table data-testid="behavioural-sessions-table">
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Question</TableHead>
                <TableHead>Result</TableHead>
                <TableHead className="text-right">Time</TableHead>
                <TableHead>Reflection</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(behaviouralSessions).map((b) => (
                <TableRow key={b.id} data-testid="behavioural-session-row">
                  <TableCell className="whitespace-nowrap">{fmt.format(b.at)}</TableCell>
                  <TableCell>
                    {b.questionTitle}
                    <span className="block text-xs text-muted-foreground">{b.category}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={b.outcome === "ready" ? "border-current/45 text-grade-easy" : "border-current/45 text-grade-hard"}>
                      {b.outcome === "ready" ? "Ready" : "Needs work"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{b.durationMs === null ? "–" : formatClock(b.durationMs)}</TableCell>
                  <TableCell className="max-w-xs truncate text-muted-foreground" title={b.reflection}>
                    {b.reflection || "–"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "paperLbo" && paperLbo.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Paper LBO</h2>
          <Table data-testid="lbo-history-table">
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Difficulty</TableHead>
                <TableHead className="text-right">Correct</TableHead>
                <TableHead className="text-right">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(paperLbo).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">{fmt.format(a.submittedAt ?? a.startedAt)}</TableCell>
                  <TableCell>{DIFFICULTY_LABEL[a.case.difficulty]}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.grade?.correct ?? 0} of {a.grade?.total ?? a.case.steps.length}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatClock(a.elapsedMs)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "mock" && mocks.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Mock interviews</h2>
          <Table data-testid="mock-history-table">
            <TableHeader>
              <TableRow>
                <TableHead>Started</TableHead>
                <TableHead className="text-right">Marked</TableHead>
                <TableHead>Technical</TableHead>
                <TableHead>Behavioural</TableHead>
                <TableHead className="text-right">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(mocks).map((m) => {
                const s = summariseMock(m.rounds)
                const rating = (k: "technical" | "behavioural") => {
                  const r = s.self.find((x) => x.kind === k)?.rating
                  return r ? RATING_TEXT[r] : "–"
                }
                return (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap">{fmt.format(m.startedAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.objective.correct} of {s.objective.total}
                    </TableCell>
                    <TableCell>{rating("technical")}</TableCell>
                    <TableCell>{rating("behavioural")}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatClock(s.totalMs)} <span className="text-muted-foreground">of {formatClock(s.targetMs)}</span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Panel>
      )}

      {active === "valuation" && valuationAttempts.length > 0 && (
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-medium">Valuation Builder</h2>
          <Table data-testid="valuation-attempts-table">
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Exercise</TableHead>
                <TableHead className="text-right">Steps correct</TableHead>
                <TableHead className="text-right">Connections correct</TableHead>
                <TableHead className="text-right">Not belonging</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pg(valuationAttempts).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">{fmt.format(a.submittedAt ?? a.updatedAt)}</TableCell>
                  <TableCell>{a.snapshot.title}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.grade?.correctSteps} / {a.grade?.requiredSteps}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.grade?.correctEdges} / {a.grade?.requiredEdges}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {(a.grade?.distractorIds.length ?? 0) + (a.grade?.extraStepIds.length ?? 0)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{a.grade?.perfect ? "Matched a solution" : "Needs work"}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}
    </div>
  )
}
