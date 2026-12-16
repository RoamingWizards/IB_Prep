import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { pageOf } from "@/lib/paging"
import { Pager } from "./Pager"

interface Props<T> {
  items: readonly T[]
  keyOf: (item: T) => string
  /** The topic an item is filed under; with more than one topic a filter appears. */
  topicOf?: (item: T) => string
  /** An item another screen asked to show: its page opens and the topic filter clears. */
  focusId?: string | null
  /** What the items are called, for example "exercises". */
  noun: string
  children: (item: T) => ReactNode
}

/** The smallest height a card is planned at; a page holds as many rows of cards as fit the window. */
const CARD_MIN = 190
const GAP = 16
/** At most three rows of cards a page (nine with three columns), however tall the window. */
const MAX_ROWS = 3

/**
 * A list of exercises shown a page at a time, filterable by topic, so a long catalogue never becomes a long scroll.
 * The cards fill the space below the header: a page holds as many rows as fit, and the rows share the height.
 */
export function Catalogue<T>({ items, keyOf, topicOf, focusId, noun, children }: Props<T>) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ rows: 2, cols: 2, height: 0 })
  const pageSize = fit.rows * fit.cols
  // The grid takes the height left in the window (measured from the page, never from the grid itself, so the cards
  // cannot push it taller) and holds as many rows as fit.
  useLayoutEffect(() => {
    const grid = gridRef.current
    const main = grid?.closest("main")
    if (!grid || !main) return
    const measure = () => {
      const bottom = main.getBoundingClientRect().bottom - parseFloat(getComputedStyle(main).paddingBottom)
      const height = Math.max(CARD_MIN, Math.floor(bottom - grid.getBoundingClientRect().top - main.scrollTop))
      const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length
      const rows = Math.min(MAX_ROWS, Math.max(1, Math.floor((height + GAP) / (CARD_MIN + GAP))))
      setFit((f) => (f.rows === rows && f.cols === cols && f.height === height ? f : { rows, cols, height }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(main)
    window.addEventListener("resize", measure)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [])
  const [topic, setTopic] = useState("all")
  const [page, setPage] = useState(0)
  // Jumping to a requested item: done during render, once per request, so the item is on screen on the first paint.
  const [handled, setHandled] = useState<string | null>(null)
  if (focusId && focusId !== handled) {
    const index = items.findIndex((x) => keyOf(x) === focusId)
    setHandled(focusId)
    if (index >= 0) {
      setTopic("all")
      setPage(Math.floor(index / pageSize))
    }
  }
  const topics = useMemo(() => {
    if (!topicOf) return []
    const counts = new Map<string, number>()
    for (const x of items) counts.set(topicOf(x), (counts.get(topicOf(x)) ?? 0) + 1)
    return [...counts]
  }, [items, topicOf])
  const shown = topic === "all" || !topicOf ? items : items.filter((x) => topicOf(x) === topic)
  const safePage = Math.min(page, Math.max(0, Math.ceil(shown.length / pageSize) - 1))
  // Cards with more text than planned: one row fewer until the page fits (checked again when fonts or text change size).
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return
    const check = () => {
      if (grid.scrollHeight > grid.clientHeight + 1) setFit((f) => (f.rows > 1 ? { ...f, rows: f.rows - 1 } : f))
    }
    check()
    const ro = new ResizeObserver(check)
    for (const card of grid.children) ro.observe(card)
    return () => ro.disconnect()
  }, [fit, safePage, shown])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" data-testid="catalogue">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {topics.length > 1 ? (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Topic
            <select
              className="field-select max-w-[20rem]"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value)
                setPage(0)
              }}
              data-testid="catalogue-topic"
            >
              <option value="all">All topics ({items.length})</option>
              {topics.map(([t, n]) => (
                <option key={t} value={t}>
                  {t} ({n})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span />
        )}
        <Pager page={safePage} pageSize={pageSize} total={shown.length} onPage={setPage} noun={noun} />
      </div>
      <div
        ref={gridRef}
        className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3"
        style={{ gridTemplateRows: `repeat(${fit.rows}, 1fr)`, height: fit.height || undefined }}
      >
        {pageOf(shown, safePage, pageSize).map((x) => children(x))}
      </div>
    </div>
  )
}
