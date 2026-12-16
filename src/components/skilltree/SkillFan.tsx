import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { Check } from "lucide-react"
import { bestFanLayout, type Tree } from "@/lib/skillFan"
import { LEVEL_LABEL, type MasteryLevel } from "@/lib/mastery"
import { conceptIcon } from "./conceptIcon"

export interface FanNode {
  name: string
  level: MasteryLevel
  score: number | null
  /** Share of completion criteria met, 0..1. */
  progress: number
  complete: boolean
  /** Not open yet: drawn greyed out. */
  locked: boolean
  /** Opened since the last visit: grows in after its line, `delay` ms after the view opens. */
  fresh: boolean
  justCompleted: boolean
  delay: number
}

const R = 25
const C = 2 * Math.PI * R

/**
 * One origin's tree, fanned out downwards and fixed in place: no panning, zooming, dragging or scrolling. It scales
 * down to fit the space it is given; a tree too big for names at a readable size is drawn icons-only, names on hover
 * and in the panel.
 */
export function SkillFan({
  tree,
  shown,
  needs,
  order,
  data,
  selectedId,
  path,
  earned,
  onPick,
  onClear,
  reserve = { top: 0, right: 0 },
}: {
  tree: Tree
  shown: ReadonlySet<string>
  needs: ReadonlyMap<string, readonly string[]>
  order: readonly string[]
  data: (id: string) => FanNode
  selectedId: string | null
  /** The selected concept and what it builds on: its lines are highlighted. */
  path: ReadonlySet<string>
  earned: (id: string) => boolean
  onPick: (id: string) => void
  onClear: () => void
  /** Room kept clear for things drawn over the tree area (the status line above, the details panel on the right). */
  reserve?: { top: number; right: number }
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const measure = () => setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const room = { w: Math.max(1, box.w - reserve.right), h: Math.max(1, box.h - reserve.top) }
  // The whole tree always fits the space it is given, in both directions: no scrolling.
  const { layout, compact, scale } = useMemo(
    () => bestFanLayout(tree, shown, needs, order, room.w, room.h),
    [tree, shown, needs, order, room.w, room.h],
  )

  // Concepts coming back into view (leaving a branch) fade in; the rest glide to their new places.
  const [prev, setPrev] = useState(layout)
  const [entering, setEntering] = useState<ReadonlySet<string>>(new Set())
  if (prev !== layout) {
    setPrev(layout)
    setEntering(new Set([...layout.pos.keys()].filter((id) => !prev.pos.has(id))))
  }

  return (
    <div ref={wrap} className="sf-wrap" data-testid="skill-canvas" data-compact={compact || undefined}>
      <div className="h-full w-full" onClick={onClear}>
        <div
          className="sf-stage"
          style={{ width: layout.width, height: layout.height, transform: `translate(${Math.max(0, (room.w - layout.width * scale) / 2)}px, ${reserve.top}px) scale(${scale})` }}
        >
          <svg className="sf-lines" width={layout.width} height={layout.height} aria-hidden>
            {layout.edges.map((e) => {
              const to = data(e.to)
              return (
                <path
                  key={`${e.from}>${e.to}`}
                  d={e.d}
                  pathLength={1}
                  className="st-edge sf-edge"
                  data-earned={earned(e.from) || undefined}
                  data-locked={to.locked || undefined}
                  data-active={(path.has(e.from) && path.has(e.to)) || undefined}
                  data-fresh={to.fresh || undefined}
                  style={{ d: `path("${e.d}")`, "--st-delay": `${Math.max(0, to.delay - 520)}ms` } as CSSProperties}
                />
              )
            })}
          </svg>
          {[...layout.pos].map(([id, p]) => {
            const n = data(id)
            const Icon = conceptIcon(n.name)
            const pct = n.score === null ? "" : ` · ${Math.round(n.score * 100)}%`
            return (
              <div key={id} className="sf-pos" style={{ transform: `translate(${p.x}px, ${p.y}px)` }} data-enter={entering.has(id) || undefined}>
                <button
                  type="button"
                  className="st-node sf-node"
                  data-level={n.level}
                  data-complete={n.complete || undefined}
                  data-frontier={(!n.complete && !n.locked) || undefined}
                  data-locked={n.locked || undefined}
                  data-selected={id === selectedId || undefined}
                  data-origin={id === tree.origin || undefined}
                  data-fresh={n.fresh || undefined}
                  data-just-completed={n.justCompleted || undefined}
                  data-testid="concept-node"
                  data-concept-id={id}
                  aria-pressed={id === selectedId}
                  aria-label={`${n.name}: ${n.locked ? "not open yet" : n.complete ? "complete" : LEVEL_LABEL[n.level]}${n.score === null ? "" : `, ${Math.round(n.score * 100)}%`}`}
                  title={`${n.name}${pct}`}
                  style={{ "--st-delay": `${n.delay}ms`, "--st-dash": `${C}`, "--st-gap": `${C * (1 - n.progress)}` } as CSSProperties}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    onPick(id)
                  }}
                >
                  <span className="st-bubble">
                    <svg viewBox="0 0 60 60" className="st-ring" aria-hidden>
                      <circle cx="30" cy="30" r={R} className="st-ring-track" />
                      <circle cx="30" cy="30" r={R} className="st-ring-fill" />
                    </svg>
                    <span className="st-core" aria-hidden>
                      <Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    {n.complete && (
                      <span className="sf-tick" aria-hidden>
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  {!compact && (
                    <>
                      <span className="st-name">{n.name}</span>
                      <span className="st-level">{n.locked ? "Locked" : n.complete ? "Complete" : LEVEL_LABEL[n.level]}{n.locked ? "" : pct}</span>
                    </>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
