import { ChevronLeft, ChevronRight } from "lucide-react"

interface Props {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  /** What is being counted, for example "results". */
  noun: string
}

/** "21–40 of 230 results" with previous and next. Shows nothing when everything fits on one page. */
export function Pager({ page, pageSize, total, onPage, noun }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : page * pageSize + 1
  const to = Math.min(total, (page + 1) * pageSize)
  return (
    <div className="flex items-center justify-between gap-3" data-testid="pager">
      <p className="font-mono text-xs text-muted-foreground tabular-nums">
        {total === 0 ? `No ${noun}` : `${from}–${to} of ${total} ${noun}`}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className="pager-btn" onClick={() => onPage(page - 1)} disabled={page === 0} aria-label="Previous page">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="px-2 font-mono text-xs tabular-nums" aria-live="polite">
            {page + 1} / {pages}
          </span>
          <button type="button" className="pager-btn" onClick={() => onPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
