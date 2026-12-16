import { useCallback, useEffect, useMemo, useState } from "react"
import { GlowButton, Pager, Panel, Segmented } from "@/components/kit"
import { GradeTag } from "@/components/mock/MockAiMarking"
import { MockResults, MockRunner } from "@/components/mock/MockRunner"
import { useContent } from "@/content/contentContext"
import type { Difficulty } from "@/content/types"
import { useAiStatus } from "@/lib/ai"
import { formatClock } from "@/lib/behavioural"
import { gbDate } from "@/lib/dates"
import { getBehaviouralUserQuestions, getMeta, getMockInterviews, saveMockInterview, setMeta, startMockInterview, type MockInterview } from "@/lib/db"
import {
  buildMock,
  missingForMock,
  ROUND_LABEL,
  ROUND_TARGET_MS,
  summariseMock,
  usedIds,
  type BehaviouralPick,
  type MockSettings,
  type RoundKind,
} from "@/lib/mockInterview"
import { pageOf } from "@/lib/paging"
import { DIFFICULTY_LABEL } from "@/lib/quickMathGen"

const SETTINGS_KEY = "mock:settings"
const DEFAULT_SETTINGS: MockSettings = { mathsDifficulty: "medium" }
const PAGE_SIZE = 8
const fmt = gbDate({
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})

const ROUND_TEXT: Record<RoundKind, string> = {
  technical: "A technical question from the Questions or Scenarios bank. Answer, then compare with the model answer and rate yourself.",
  maths: "Three quick mental-maths questions, marked as you go. No calculator.",
  deal: "One question from a Deal Walk stage, marked automatically.",
  behavioural: "A behavioural question, either one of the app's or one of your own. Answer out loud, note your key points and rate yourself.",
}
const ORDER: RoundKind[] = ["technical", "maths", "deal", "behavioural"]

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff

export function MockInterviewView() {
  const { bank } = useContent()
  const { available, status } = useAiStatus()
  const [mocks, setMocks] = useState<MockInterview[] | null>(null)
  const [own, setOwn] = useState<BehaviouralPick[]>([])
  const [settings, setSettings] = useState<MockSettings>(DEFAULT_SETTINGS)
  const [open, setOpen] = useState<MockInterview | null>(null)
  const [reviewing, setReviewing] = useState<MockInterview | null>(null)
  const [page, setPage] = useState(0)

  const refresh = useCallback(async () => setMocks(await getMockInterviews()), [])
  useEffect(() => {
    ;(async () => {
      const [saved, mine] = await Promise.all([getMeta<MockSettings>(SETTINGS_KEY), getBehaviouralUserQuestions()])
      if (saved && typeof saved === "object" && ["easy", "medium", "hard"].includes(saved.mathsDifficulty)) setSettings(saved)
      setOwn(mine.map((q) => ({ id: q.id, title: q.title, prompt: q.prompt })))
      await refresh()
    })()
  }, [refresh])

  const behavioural = useMemo(
    () => [
      ...bank.behaviouralQuestions.map((q) => ({
        id: q.id,
        title: q.title,
        prompt: q.prompt,
      })),
      ...own,
    ],
    [bank.behaviouralQuestions, own],
  )
  const missing = missingForMock(bank, behavioural)

  const start = useCallback(async () => {
    const recent = new Set((mocks ?? []).slice(0, 5).flatMap((m) => usedIds(m.rounds)))
    const now = Date.now()
    const mock: MockInterview = {
      id: crypto.randomUUID(),
      startedAt: now,
      updatedAt: now,
      settings,
      rounds: buildMock(bank, behavioural, settings, randomSeed(), recent),
      index: 0,
      status: "active",
    }
    await startMockInterview(mock)
    setReviewing(null)
    setOpen(mock)
    void refresh()
  }, [mocks, settings, bank, behavioural, refresh])

  if (!mocks) return null

  if (open) {
    return (
      <MockRunner
        key={open.id}
        initial={open}
        onExit={() => {
          setOpen(null)
          void refresh()
        }}
        onAgain={() => void start()}
      />
    )
  }
  if (reviewing)
    return (
      <MockResults
        mock={reviewing}
        onExit={() => {
          setReviewing(null)
          void refresh()
        }}
        onAgain={() => void start()}
      />
    )

  const active = mocks.find((m) => m.status === "active")
  const finished = mocks.filter((m) => m.status === "complete")
  const total = ORDER.reduce((n, k) => n + ROUND_TARGET_MS[k], 0)

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-8" data-testid="mock-setup">
      <div>
        <h1 className="page-title">Mock Interview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Four questions back to back, as in a superday interview, each with the time an interviewer would usually allow (
          {formatClock(total)} in all). The clock is a guide and never cuts you off.
        </p>
      </div>

      {/* Below the title: fits the window, or scrolls in its own pane on short windows. */}
      <div className="thin-scroll -mr-3 flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto pr-3">
        {active && (
          <Panel className="flex flex-wrap items-center justify-between gap-4 p-5" data-testid="mock-resume">
            <div>
              <h2 className="text-sm font-medium">Interview in progress</h2>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                Round {active.index + 1} of {active.rounds.length}: {ROUND_LABEL[active.rounds[active.index].kind].toLowerCase()} · started{" "}
                {fmt.format(active.startedAt)}
              </p>
            </div>
            <div className="flex gap-3">
              <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => setOpen(active)} data-testid="mock-resume-button">
                Resume
              </GlowButton>
              <GlowButton
                className="h-10 px-4 text-sm"
                onClick={() =>
                  void saveMockInterview({
                    ...active,
                    status: "abandoned",
                    updatedAt: Date.now(),
                  }).then(refresh)
                }
                data-testid="mock-discard"
              >
                Discard
              </GlowButton>
            </div>
          </Panel>
        )}

        <section className="space-y-6">
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {ORDER.map((k, i) => (
              <li key={k} className="panel p-5">
                <p className="mono-label">
                  Round {i + 1} · {formatClock(ROUND_TARGET_MS[k])}
                </p>
                <p className="mt-2 font-medium">{ROUND_LABEL[k]}</p>
                <p className="mt-1 text-sm text-muted-foreground">{ROUND_TEXT[k]}</p>
              </li>
            ))}
          </ol>

          <div>
            <p className="mono-label mb-2">Mental maths difficulty</p>
            <Segmented
              label="Mental maths difficulty"
              value={settings.mathsDifficulty}
              options={(["easy", "medium", "hard"] as Difficulty[]).map((d) => ({ id: d, label: DIFFICULTY_LABEL[d] }))}
              onChange={(d) => {
                const next = { ...settings, mathsDifficulty: d }
                setSettings(next)
                void setMeta(SETTINGS_KEY, next)
              }}
              testId="mock-difficulty"
            />
          </div>

          <p className="text-sm text-muted-foreground">
            {available && status?.ready
              ? "The AI assistant is on. After the technical and behavioural questions, the interviewer can ask a follow-up and comment on your reply (not saved). At the end, an AI marker can grade the whole interview and suggest improvements; type notes as you answer so it has something to judge."
              : available
                ? "Set up the AI assistant in Settings → AI and the interviewer can ask follow-ups, and an AI marker can grade the finished interview."
                : "In the desktop app, with the optional AI assistant set up, the interviewer can also ask follow-ups and an AI marker can grade the finished interview."}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--hairline)] pt-5">
            <p className="text-sm text-muted-foreground">
              {missing.length > 0
                ? `A mock needs ${missing.join(", ")}. Import a content pack that has them.`
                : active
                  ? "Starting a new interview discards the one in progress."
                  : "Questions from your last few mocks are skipped while others are available."}
            </p>
            <GlowButton tone="blue" solid className="h-11 px-6 text-sm" disabled={missing.length > 0} onClick={() => void start()} data-testid="mock-start">
              Start mock interview
            </GlowButton>
          </div>
        </section>

        {finished.length > 0 && (
          <section className="flex min-h-[8rem] flex-1 flex-col gap-3" data-testid="mock-past">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="panel-title">Past interviews</h2>
              <Pager page={page} pageSize={PAGE_SIZE} total={finished.length} onPage={setPage} noun="interviews" />
            </div>
            <ul className="thin-scroll min-h-0 divide-y divide-[var(--hairline)] overflow-y-auto rounded-sm border border-[var(--hairline)]">
              {pageOf(finished, page, PAGE_SIZE).map((m) => {
                const s = summariseMock(m.rounds)
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="tabular-nums">{fmt.format(m.startedAt)}</span>
                    <span className="flex items-center gap-3 text-muted-foreground tabular-nums">
                      {s.objective.correct} / {s.objective.total} marked · {formatClock(s.totalMs)} of {formatClock(s.targetMs)}
                      {m.aiReview && <GradeTag grade={m.aiReview.overall.grade} />}
                    </span>
                    <GlowButton className="h-8 px-3 text-xs" onClick={() => setReviewing(m)}>
                      View
                    </GlowButton>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
