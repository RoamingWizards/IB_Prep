import { useMemo, useState } from "react"
import { Modal, Pager, Segmented } from "@/components/kit"
import { pageOf } from "@/lib/paging"
import type { ActivityEvent } from "@/lib/analytics"
import { DATE_RANGES, rangeStart, type DateRange } from "@/lib/dateRange"
import { SOURCE_LABEL, SOURCES, type EvidenceSource } from "@/lib/mastery"
import { SOURCE_ICON } from "./activityFormat"
import { cn } from "@/lib/utils"
import { gbDate } from "@/lib/dates"

const PAGE_SIZE = 20
const when = gbDate({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

function toneOf(e: ActivityEvent) {
  if (e.correct === true) return "text-grade-easy"
  if (e.correct === false) return "text-grade-again"
  return e.score >= 0.75 ? "text-grade-easy" : e.score >= 0.5 ? "text-grade-hard" : "text-grade-again"
}

/** One result: what it was, which mode and when, and how it went. */
export function ActivityRow({ event: e, time }: { event: ActivityEvent; time: string }) {
  const Icon = SOURCE_ICON[e.source]
  return (
    <li className="flex items-center gap-3 py-2.5" data-testid="recent-row" data-source={e.source}>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm" title={e.title}>
          {e.title}
        </p>
        <p className="truncate font-mono text-[0.6875rem] text-muted-foreground">
          {SOURCE_LABEL[e.source]} · {time}
        </p>
      </div>
      <span className={cn("shrink-0 text-sm font-medium", toneOf(e))}>{e.detail}</span>
    </li>
  )
}

/** Every saved result in a window, newest first, filtered by mode and date and shown a page at a time. */
export function ActivityLog({ open, onClose, events, now }: { open: boolean; onClose: () => void; events: readonly ActivityEvent[]; now: number }) {
  const [source, setSource] = useState<EvidenceSource | "all">("all")
  const [range, setRange] = useState<DateRange>("all")
  const [page, setPage] = useState(0)
  const present = useMemo(() => SOURCES.filter((s) => events.some((e) => e.source === s)), [events])
  const rows = useMemo(() => {
    const from = rangeStart(range, now)
    return events.filter((e) => e.at >= from && (source === "all" || e.source === source)).sort((a, b) => b.at - a.at)
  }, [events, source, range, now])
  const filter = (apply: () => void) => {
    apply()
    setPage(0)
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="All activity"
      testId="activity-log"
      toolbar={
        <>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Type
            <select className="field-select" value={source} onChange={(e) => filter(() => setSource(e.target.value as EvidenceSource | "all"))} data-testid="activity-type">
              <option value="all">All types</option>
              {present.map((s) => (
                <option key={s} value={s}>
                  {SOURCE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <Segmented value={range} onChange={(r) => filter(() => setRange(r))} label="Date" testId="activity-range" options={DATE_RANGES} />
        </>
      }
      footer={<Pager page={page} pageSize={PAGE_SIZE} total={rows.length} onPage={setPage} noun="results" />}
    >
      {rows.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">No results match these filters.</p>
      ) : (
        <ul className="divide-y divide-[var(--hairline)]">
          {pageOf(rows, page, PAGE_SIZE).map((e, i) => (
            <ActivityRow key={`${e.at}-${i}`} event={e} time={when.format(e.at)} />
          ))}
        </ul>
      )}
    </Modal>
  )
}
