import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Flag, NotebookPen, Search, X } from "lucide-react"
import { GlowButton, Modal, Pager, Panel, Segmented } from "@/components/kit"
import { FlagButton, NoteEditor } from "@/components/MarkControls"
import { useContent } from "@/content/contentContext"
import { conceptTargets, type PracticeTarget } from "@/lib/conceptTargets"
import { getBehaviouralUserQuestions, type ItemMark, type MarkKind } from "@/lib/db"
import { flaggedIds, useMarks } from "@/lib/marks"
import { pageOf } from "@/lib/paging"
import { buildLibrary, indexLibrary, KIND_LABEL, searchLibrary, snippet, type LibraryItem, type LibraryKind } from "@/lib/search"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 15

type KindFilter = "all" | "question" | "scenario" | "choice" | "concept" | "exercises" | "behavioural"
const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "question", label: "Questions" },
  { id: "scenario", label: "Scenarios" },
  { id: "choice", label: "Deal Walks" },
  { id: "concept", label: "Concepts" },
  { id: "exercises", label: "Exercises" },
  { id: "behavioural", label: "Behavioural" },
]
type MarkFilter = "all" | "flagged" | "notes"
const MARK_FILTERS: { id: MarkFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "flagged", label: "Flagged" },
  { id: "notes", label: "With notes" },
]

const markable = (kind: LibraryKind): kind is MarkKind => kind === "question" || kind === "scenario" || kind === "choice"
const inKind = (kind: LibraryKind, f: KindFilter) => f === "all" || (f === "exercises" ? kind === "statements" || kind === "valuation" || kind === "quickMath" : kind === f)
const inMarks = (mark: ItemMark | undefined, f: MarkFilter) => f === "all" || (f === "flagged" ? !!mark?.flagged : !!mark?.note.trim())

function Highlighted({ text, query }: { text: string; query: string }) {
  return (
    <>
      {snippet(text, query).parts.map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-[2px] bg-primary/25 text-foreground">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

/** Search every piece of content, and find what you flagged or wrote notes on. */
export function LibraryView({ onOpen }: { onOpen: (target: PracticeTarget) => void }) {
  const { bank } = useContent()
  const marks = useMarks()
  const [own, setOwn] = useState<{ id: string; title: string; prompt: string; category: string }[]>([])
  const [query, setQueryRaw] = useState("")
  const [kind, setKindRaw] = useState<KindFilter>("all")
  const [markFilter, setMarkFilterRaw] = useState<MarkFilter>("all")
  const [page, setPage] = useState(0)
  // Any change of search or filter goes back to the first page.
  const setQuery = (q: string) => (setQueryRaw(q), setPage(0))
  const setKind = (k: KindFilter) => (setKindRaw(k), setPage(0))
  const setMarkFilter = (m: MarkFilter) => (setMarkFilterRaw(m), setPage(0))
  const [openId, setOpenId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void getBehaviouralUserQuestions().then((qs) => setOwn(qs.map((q) => ({ id: q.id, title: q.title, prompt: q.prompt, category: q.category }))))
    inputRef.current?.focus()
  }, [])

  const items = useMemo(() => buildLibrary(bank, own), [bank, own])
  const index = useMemo(() => indexLibrary(items), [items])
  const hits = useMemo(() => searchLibrary(index, query), [index, query])
  const shown = useMemo(() => hits.filter((h) => inKind(h.item.kind, kind) && inMarks(marks.get(h.item.id), markFilter)), [hits, kind, markFilter, marks])
  const flaggedQuestions = flaggedIds(marks, "question").size
  const flaggedScenarios = flaggedIds(marks, "scenario").size
  const flaggedTotal = [...marks.values()].filter((m) => m.flagged).length
  const opened = openId ? items.find((i) => i.id === openId) : undefined


  return (
    <div className="w-full space-y-6" data-testid="library">
      <div>
        <h1 className="page-title">Library</h1>
        <p className="mt-1 text-sm text-muted-foreground">Search every question, concept and exercise, and come back to what you flagged or made notes on.</p>
      </div>

      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value.slice(0, 200))}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault()
                e.stopPropagation()
                setQuery("")
              }
            }}
            placeholder="Search, for example “deferred tax” or WACC"
            aria-label="Search the library"
            className="h-12 w-full rounded-sm border border-[var(--hairline)] bg-[var(--inset)] pr-12 pl-12 text-base outline-none transition-colors placeholder:text-muted-foreground/60 hover:border-[rgb(var(--text-rgb)/0.25)] focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
            data-testid="library-search"
          />
          {query && (
            <button type="button" onClick={() => (setQuery(""), inputRef.current?.focus())} aria-label="Clear the search" className="absolute top-1/2 right-3 -translate-y-1/2 rounded-sm p-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Kind of content" value={kind} options={KIND_FILTERS} onChange={setKind} testId="library-kind" />
          <Segmented label="Flags and notes" value={markFilter} options={MARK_FILTERS} onChange={setMarkFilter} testId="library-marks" />
        </div>
      </div>

      {flaggedQuestions + flaggedScenarios > 0 && (
        <Panel className="flex flex-wrap items-center justify-between gap-3 p-4" data-testid="library-flagged">
          <p className="flex items-center gap-2 text-sm">
            <Flag className="size-4 text-primary" fill="currentColor" aria-hidden />
            {flaggedTotal} flagged {flaggedTotal === 1 ? "item" : "items"}. Practise the flagged cards as a deck:
          </p>
          <div className="flex flex-wrap gap-2">
            {flaggedQuestions > 0 && (
              <GlowButton tone="blue" solid className="h-9 px-3.5 text-xs" onClick={() => onOpen({ mode: "questions", label: "Flagged questions", detail: "", flagged: true })} data-testid="library-practise-questions">
                Flagged questions ({flaggedQuestions})
              </GlowButton>
            )}
            {flaggedScenarios > 0 && (
              <GlowButton tone="blue" solid={flaggedQuestions === 0} className="h-9 px-3.5 text-xs" onClick={() => onOpen({ mode: "scenarios", label: "Flagged scenarios", detail: "", flagged: true })} data-testid="library-practise-scenarios">
                Flagged scenarios ({flaggedScenarios})
              </GlowButton>
            )}
          </div>
        </Panel>
      )}

      <div className="space-y-3">
        <Pager page={page} pageSize={PAGE_SIZE} total={shown.length} onPage={setPage} noun={query.trim() ? "results" : "items"} />
        {shown.length === 0 ? (
          <Panel className="p-8 text-center text-sm text-muted-foreground" data-testid="library-empty">
            {markFilter === "flagged" && !query.trim()
              ? "Nothing flagged yet. Use Flag on a card or a Deal Walk question to keep it here."
              : markFilter === "notes" && !query.trim()
                ? "No notes yet. Add a note on a card's answer or after a Deal Walk question."
                : "Nothing matches. Try fewer words, or the start of a word."}
          </Panel>
        ) : (
          <ul className="divide-y divide-[var(--hairline)] rounded-sm border border-[var(--hairline)]" data-testid="library-results">
            {pageOf(shown, page, PAGE_SIZE).map(({ item }) => {
              const mark = marks.get(item.id)
              const bodyHasMatch = snippet(item.body, query).parts.some((p) => p.match)
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(item.id)}
                    className="flex w-full items-start gap-4 px-4 py-3.5 text-left transition-colors outline-none hover:bg-[var(--inset)] focus-visible:bg-[var(--inset)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    data-testid="library-item"
                    data-item-id={item.id}
                  >
                    <span className="mt-0.5 w-32 shrink-0 font-mono text-[0.6875rem] tracking-[0.1em] text-muted-foreground uppercase">{KIND_LABEL[item.kind]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        <Highlighted text={item.title} query={query} />
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{item.topic}</span>
                      {!item.body.startsWith(item.title.replace(/…$/, "")) && (
                        <span className="mt-1.5 block text-sm text-foreground/80">
                          <Highlighted text={bodyHasMatch || !item.extra ? item.body : item.extra} query={query} />
                        </span>
                      )}
                      {mark?.note.trim() && (
                        <span className="mt-1.5 flex items-start gap-1.5 text-sm text-muted-foreground">
                          <NotebookPen className="mt-0.5 size-3.5 shrink-0" aria-label="Your note" />
                          <span className="line-clamp-2">{mark.note}</span>
                        </span>
                      )}
                    </span>
                    {mark?.flagged && <Flag className="mt-1 size-4 shrink-0 text-primary" fill="currentColor" aria-label="Flagged" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Modal open={!!opened} onClose={() => setOpenId(null)} title={opened ? opened.title : ""} testId="library-detail">
        {opened && <ItemDetail item={opened} onOpen={(t) => (setOpenId(null), onOpen(t))} />}
      </Modal>
    </div>
  )
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="mono-label">{label}</h3>
      <div className="space-y-2 text-[0.9375rem] leading-[1.65]">{children}</div>
    </section>
  )
}

/** The whole item, with its flag and note, and a way to practise it in its own mode. */
function ItemDetail({ item, onOpen }: { item: LibraryItem; onOpen: (t: PracticeTarget) => void }) {
  const content = useContent()
  const { bank } = content
  const targets = useMemo(() => (item.kind === "concept" ? (conceptTargets(bank).get(item.id) ?? []) : []), [bank, item])
  let body: ReactNode = null
  let actions: ReactNode = null

  if (item.kind === "question" || item.kind === "scenario") {
    const e = content.exercisesById.get(item.id)!
    body = (
      <>
        <Block label="Question">
          <p>{e.prompt}</p>
          {e.givens && (
            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
              {e.givens.map((g) => (
                <div key={g.label} className="contents">
                  <dt className="text-muted-foreground">{g.label}</dt>
                  <dd>{g.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Block>
        <Block label="Answer">
          {e.answer.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </Block>
      </>
    )
    actions = (
      <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => onOpen({ mode: e.kind === "question" ? "questions" : "scenarios", label: e.title, detail: "1 card", cardIds: [e.id] })} data-testid="library-practise">
        Practise this card
      </GlowButton>
    )
  } else if (item.kind === "choice") {
    const c = content.choicesById.get(item.id)!
    const process = bank.processes.find((p) => p.stages.some((s) => s.choiceId === c.id))
    body = (
      <>
        <Block label="Question">
          <p>{c.prompt}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {c.options.map((o) => (
              <li key={o.id} className={cn(o.id === c.correctOptionId && "font-medium text-grade-easy")}>
                {o.text}
                {o.id === c.correctOptionId && " (correct)"}
              </li>
            ))}
          </ul>
        </Block>
        <Block label="Explanation">
          {c.explanation.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </Block>
      </>
    )
    if (process) {
      actions = (
        <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => onOpen({ mode: "deals", label: process.title, detail: "", id: process.id })}>
          Open the walk: {process.title}
        </GlowButton>
      )
    }
  } else if (item.kind === "concept") {
    const c = content.conceptsById.get(item.id)!
    body = (
      <>
        <Block label="Summary">
          <p>{c.summary}</p>
        </Block>
        {targets.length > 0 && (
          <Block label="Practise it">
            <ul className="space-y-1.5">
              {targets.slice(0, 12).map((t, i) => (
                <li key={i}>
                  <button type="button" onClick={() => onOpen(t)} className="text-left text-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:underline">
                    {t.label}
                  </button>
                  <span className="text-sm text-muted-foreground"> · {t.detail}</span>
                </li>
              ))}
            </ul>
          </Block>
        )}
      </>
    )
  } else if (item.kind === "statements" || item.kind === "valuation") {
    body = (
      <Block label={item.kind === "statements" ? "Instructions" : "Task"}>
        <p>{item.body}</p>
      </Block>
    )
    actions = (
      <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => onOpen({ mode: item.kind === "statements" ? "statements" : "valuation", label: item.title, detail: "", id: item.id })}>
        Open the exercise
      </GlowButton>
    )
  } else if (item.kind === "quickMath") {
    const q = bank.quickMathQuestions.find((x) => x.id === item.id)!
    body = (
      <>
        <Block label="Question">
          <p>{q.prompt}</p>
        </Block>
        <Block label="Working">
          <p>{q.explanation}</p>
        </Block>
      </>
    )
    actions = (
      <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => onOpen({ mode: "quickMath", label: q.category, detail: "", category: q.category })}>
        Practise {q.category} in Quick Maths
      </GlowButton>
    )
  } else if (item.kind === "behavioural") {
    body = (
      <Block label="Question">
        <p>{item.body}</p>
      </Block>
    )
    actions = (
      <GlowButton tone="blue" solid className="h-10 px-4 text-sm" onClick={() => onOpen({ mode: "behavioural", label: item.title, detail: "", id: item.id })}>
        Open in Behavioural
      </GlowButton>
    )
  }

  return (
    <div className="space-y-6 p-1" data-testid="library-detail-body">
      <p className="text-sm text-muted-foreground">
        {KIND_LABEL[item.kind]} · {item.topic}
      </p>
      {body}
      {markable(item.kind) && (
        <div className="space-y-3 border-t border-[var(--hairline)] pt-5">
          <FlagButton itemId={item.id} kind={item.kind} />
          <NoteEditor itemId={item.id} kind={item.kind} />
        </div>
      )}
      {actions && <div className="flex flex-wrap gap-3 border-t border-[var(--hairline)] pt-5">{actions}</div>}
    </div>
  )
}
