import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react"
import { Check, Circle, X } from "lucide-react"
import { LevelBadge, PracticeLinks } from "@/components/MasteryBits"
import { pct } from "@/components/masteryFormat"
import { SkillFan, type FanNode } from "@/components/skilltree/SkillFan"
import { conceptIcon } from "@/components/skilltree/conceptIcon"
import { GlowButton, Panel } from "@/components/kit"
import { useContent } from "@/content/contentContext"
import type { PracticeTarget } from "@/lib/conceptTargets"
import { LEVEL_LABEL, type MasteryLevel } from "@/lib/mastery"
import { branchOf, lineageOf, lineParents, originsOf, treeOf, type Tree } from "@/lib/skillFan"
import { readSeen, writeSeen } from "@/lib/skillTreeSeen"
import { progression, wouldOpen } from "@/lib/unlocks"
import { useMastery } from "@/lib/useMastery"
import { cn } from "@/lib/utils"

const LEVELS: MasteryLevel[] = ["not-studied", "weak", "developing", "strong"]
const FLASHCARD_MODES = new Set(["questions", "scenarios"])
/** Timing of the unlock sequence: each new line draws, then its icon grows in at the line's end. */
const FIRST_DELAY = 350
const STAGGER = 160
const MAX_STAGGERED = 10
const LINE_MS = 520
/** Width of the floating details panel plus its gap, kept clear by the tree. */
const PANEL_ROOM = 344

/**
 * The Skill Tree: one tree per starting concept, fanned out downwards and fixed in place. Picking a concept shows its
 * branch (what it builds on, back to the start, and everything opened below it) and folds the rest away.
 */
export function SkillTreeView({ onOpen }: { onOpen: (target: PracticeTarget) => void }) {
  const { bank } = useContent()
  const { state, targets } = useMastery()
  // What had already been seen when the view opened. Read once, so this visit's animations stay put while it lasts.
  const [seen] = useState(readSeen)
  const [bannerOpen, setBannerOpen] = useState(true)
  /** undefined until the learner picks: the view then opens on where they last made progress. */
  const [picked, setPicked] = useState<string | null | undefined>(undefined)
  const [chosenTree, setChosenTree] = useState<string | null>(null)
  /** Off by default and on every change of tree: only open concepts are drawn. On: locked ones too, greyed out. */
  const [showAll, setShowAll] = useState(false)
  // The status line floats over the top of the tree area; the tree keeps clear of its real height (it wraps on
  // narrow windows).
  const [barHeight, setBarHeight] = useState(44)
  const barRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const measure = () => setBarHeight(el.offsetHeight + 8)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const conceptsById = useMemo(() => new Map(bank.concepts.map((c) => [c.id, c])), [bank.concepts])
  const conceptIds = useMemo(() => bank.concepts.map((c) => c.id), [bank.concepts])
  const needs = useMemo(
    () => new Map(bank.concepts.map((c) => [c.id, (c.prerequisiteIds ?? []).filter((id) => conceptsById.has(id))])),
    [bank.concepts, conceptsById],
  )
  const leadsTo = useMemo(() => {
    const out = new Map<string, string[]>()
    for (const [id, list] of needs) for (const p of list) out.set(p, [...(out.get(p) ?? []), id])
    return out
  }, [needs])
  const trees = useMemo(() => originsOf(conceptIds, needs).map((o) => treeOf(o, needs, leadsTo)), [conceptIds, needs, leadsTo])
  const treeFor = (id: string, prefer?: string | null): Tree | undefined =>
    trees.find((t) => t.origin === prefer && t.members.has(id)) ?? trees.find((t) => t.members.has(id))

  const prog = useMemo(() => {
    if (!state) return null
    const hasGraded = (id: string) => (targets.get(id) ?? []).some((t) => !FLASHCARD_MODES.has(t.mode))
    return progression(conceptIds, needs, state.byId, hasGraded)
  }, [state, targets, conceptIds, needs])

  const visible = useMemo(() => (prog ? conceptIds.filter((id) => prog.unlocked.has(id)) : []), [prog, conceptIds])
  const visibleSet = useMemo(() => new Set(visible), [visible])

  // New since the last visit. The first visit grows the starting concepts in; it does not replay old completions.
  const fresh = useMemo(() => visible.filter((id) => !seen.unlocked.has(id)), [visible, seen])
  const freshDelay = useMemo(
    () => new Map(fresh.map((id, i) => [id, FIRST_DELAY + LINE_MS * Math.min(1, (needs.get(id) ?? []).length) + Math.min(i, MAX_STAGGERED) * STAGGER])),
    [fresh, needs],
  )
  const justCompleted = useMemo(
    () => (seen.visited && prog ? new Set(visible.filter((id) => prog.completion.get(id)!.complete && !seen.complete.has(id))) : new Set<string>()),
    [seen, prog, visible],
  )
  const announce = seen.visited ? fresh : []

  // Remember what this visit has shown, for next time.
  useEffect(() => {
    if (!prog) return
    writeSeen(prog.unlocked, [...prog.unlocked].filter((id) => prog.completion.get(id)!.complete))
  }, [prog])

  // Opening: on a new unlock, the branch it grew from; otherwise the tree where the learner is working.
  const opening = useMemo(() => {
    if (!prog) return { tree: null as string | null, pick: null as string | null }
    if (announce.length > 0) {
      const t = treeFor(announce[0])
      const parent = t ? lineParents(announce[0], t, needs)[0] : undefined
      return { tree: t?.origin ?? null, pick: parent ?? announce[0] }
    }
    return { tree: (prog.frontier[0] && treeFor(prog.frontier[0])?.origin) || null, pick: null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prog === null])

  const tree = trees.find((t) => t.origin === (chosenTree ?? opening.tree)) ?? trees[0]
  const requested = picked === undefined ? opening.pick : picked
  const treeAll = useMemo(() => (tree ? new Set(conceptIds.filter((id) => tree.members.has(id))) : new Set<string>()), [tree, conceptIds])
  const treeOpen = useMemo(() => new Set([...treeAll].filter((id) => visibleSet.has(id))), [treeAll, visibleSet])
  const base = showAll ? treeAll : treeOpen
  const selectedId = requested && base.has(requested) ? requested : null
  // A branch: the concept's lineage and everything drawn below it.
  const shown = useMemo(() => (tree && selectedId ? branchOf(selectedId, tree, base, needs) : base), [tree, selectedId, base, needs])
  const path = useMemo(() => (tree && selectedId ? lineageOf(selectedId, tree, needs) : new Set<string>()), [tree, selectedId, needs])

  if (!state || !prog || !tree) return null

  const pick = (id: string) => {
    if (id === selectedId) return setPicked(null)
    const t = treeFor(id, tree.origin)
    if (t && t.origin !== tree.origin) setChosenTree(t.origin)
    setPicked(id)
  }
  const chooseTree = (origin: string) => {
    setChosenTree(origin)
    setPicked(null)
    setShowAll(false)
  }
  const nodeData = (id: string): FanNode => {
    const m = state.byId.get(id)!
    const c = prog.completion.get(id)!
    return {
      name: conceptsById.get(id)!.name,
      level: m.level,
      score: m.score,
      progress: c.progress,
      complete: c.complete,
      locked: !visibleSet.has(id),
      fresh: freshDelay.has(id),
      justCompleted: justCompleted.has(id),
      delay: freshDelay.get(id) ?? 0,
    }
  }

  const selected = selectedId ? conceptsById.get(selectedId) : undefined
  const m = selectedId ? state.byId.get(selectedId) : undefined
  const completion = selectedId ? prog.completion.get(selectedId) : undefined
  const ahead = selectedId ? wouldOpen(selectedId, leadsTo, needs, prog) : null
  const completeCount = visible.filter((id) => prog.completion.get(id)!.complete).length
  const nameOf = (id: string) => conceptsById.get(id)?.name ?? id
  const clear = () => setPicked(null)

  const conceptLink = (id: string) => (
    <li key={id}>
      <button type="button" className="st-link" onClick={() => pick(id)} data-testid="related-concept" data-concept-id={id}>
        {nameOf(id)}
      </button>
    </li>
  )

  return (
    <div className="flex h-full w-full flex-col gap-4" data-testid="skill-tree">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h1 className="page-title">Skill Tree</h1>
          <p className="mt-1 text-sm text-muted-foreground" data-testid="tree-progress">
            <span className="text-foreground tabular-nums">{visible.length}</span> of {bank.concepts.length} concepts open ·{" "}
            <span className="text-foreground tabular-nums">{completeCount}</span> complete. A concept opens when everything before it is complete.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground" data-testid="legend" aria-label="Legend">
          {LEVELS.map((l) => (
            <span key={l} className="flex items-center gap-1.5" data-testid="legend-item" data-level={l}>
              <span className="st-swatch" data-level={l} aria-hidden />
              {LEVEL_LABEL[l]}
            </span>
          ))}
          <span className="flex items-center gap-1.5" data-testid="legend-item" data-level="next" title="Open, but not complete yet">
            <span className="st-swatch" data-level="next" aria-hidden />
            Up next
          </span>
        </div>
      </div>

      <nav aria-label="Starting concepts" className="sf-origins" data-testid="tree-origins">
        {trees.map((t) => {
          const Icon = conceptIcon(nameOf(t.origin))
          const open = visible.filter((id) => t.members.has(id))
          const done = open.filter((id) => prog.completion.get(id)!.complete).length
          const working = open.some((id) => !prog.completion.get(id)!.complete)
          return (
            <button
              key={t.origin}
              type="button"
              className="sf-origin"
              aria-pressed={t.origin === tree.origin}
              onClick={() => chooseTree(t.origin)}
              data-testid="tree-origin"
              data-concept-id={t.origin}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              <span className="line-clamp-2 min-w-0 flex-1 text-left leading-snug">{nameOf(t.origin)}</span>
              <span className={cn("font-mono text-[0.6875rem] tabular-nums", working ? "text-primary" : "text-muted-foreground")}>
                {done}/{t.members.size}
              </span>
            </button>
          )
        })}
      </nav>

      {/* The tree fills the rest of the window; the status line and the details panel float over its edges, and the
          tree keeps clear of them. */}
      <div className="relative flex min-h-0 flex-1 flex-col" data-testid="tree-area">
        <div
          className="absolute left-0 top-0 z-10 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground"
          style={{ right: selected ? PANEL_ROOM : 0 }}
          data-testid="focus-bar"
          ref={barRef}
        >
          <GlowButton
            className="h-8 px-3 text-xs"
            aria-pressed={showAll}
            onClick={() => setShowAll((v) => !v)}
            data-testid="show-whole-tree"
          >
            {showAll ? "Only open concepts" : "Show the whole tree"}
          </GlowButton>
          {selected ? (
            <>
              <span>
                Showing the branch of <span className="text-foreground">{selected.name}</span>
              </span>
              <button type="button" className="st-link" onClick={clear} data-testid="leave-branch">
                Back to the tree
              </button>
            </>
          ) : (
            <span>
              Pick a concept to follow its branch.{showAll ? " Greyed concepts open once everything they build on is complete." : ""}
            </span>
          )}
        </div>
          {announce.length > 0 && bannerOpen && (
            <div className="st-banner absolute bottom-2 left-0 z-10" role="status" data-testid="unlock-banner">
              <span className="status-tag shrink-0" style={{ "--tag": "var(--accent-rgb)" } as CSSProperties}>New</span>
              <span className="flex-1">
                <span className="font-medium text-foreground">{announce.length === 1 ? "New concept open: " : `${announce.length} new concepts open: `}</span>
                {announce.slice(0, 3).map(nameOf).join(", ")}
                {announce.length > 3 ? ` and ${announce.length - 3} more` : ""}
              </span>
              <button type="button" className="st-link shrink-0" onClick={() => pick(announce[0])}>
                Open
              </button>
              <button type="button" className="st-icon-btn" onClick={() => setBannerOpen(false)} aria-label="Dismiss">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          )}
        <SkillFan
          tree={tree}
          shown={shown}
          needs={needs}
          order={conceptIds}
          data={nodeData}
          selectedId={selectedId}
          path={path}
          earned={(id) => prog.completion.get(id)?.complete ?? false}
          onPick={pick}
          onClear={clear}
          reserve={{ top: barHeight, right: selected ? PANEL_ROOM : 0 }}
        />

        {selected && m && completion && ahead && (
        <aside aria-label="Concept details" className="sf-panel" data-testid="concept-panel">
            <Panel className="st-details space-y-5 p-5" key={selected.id} data-testid="concept-details" data-concept-id={selected.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold leading-snug" data-testid="concept-name">
                    {selected.name}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <LevelBadge level={m.level} />
                    <span className="text-sm tabular-nums text-muted-foreground" data-testid="concept-score">
                      {m.score === null ? "No score yet" : `Mastery ${pct(m.score)}`}
                    </span>
                  </div>
                </div>
                <button type="button" className="st-icon-btn -mr-1" onClick={clear} aria-label="Close" data-testid="panel-show-all">
                  <X className="size-4" aria-hidden />
                </button>
              </div>

              {!visibleSet.has(selected.id) && (
                <div className="st-locked-note text-sm" data-testid="locked-note">
                  <h3 className="font-medium">Not open yet</h3>
                  <p className="mt-1 text-muted-foreground">It opens once these are complete:</p>
                  <ul className="mt-1 space-y-1">
                    {(needs.get(selected.id) ?? []).filter((p) => !(visibleSet.has(p) && prog.completion.get(p)?.complete)).map(conceptLink)}
                  </ul>
                </div>
              )}

              <p className="text-sm leading-relaxed text-foreground/90" data-testid="concept-summary">
                {selected.summary}
              </p>

              <div className="text-sm">
                <h3 className="font-medium">{completion.complete ? "Complete" : "To complete it"}</h3>
                <ul className="mt-2 space-y-1.5" data-testid="criteria">
                  {completion.criteria.map((c) => (
                    <li key={c.key} className="st-criterion" data-met={c.met || undefined}>
                      {c.met ? <Check className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                      <span className="flex-1">{c.label}</span>
                      <span className="tabular-nums text-muted-foreground">{c.have}</span>
                    </li>
                  ))}
                </ul>
                {(ahead.opens.length > 0 || ahead.toward.length > 0) && (
                  <p className="mt-3 text-muted-foreground" data-testid="opens-note">
                    {ahead.opens.length > 0 && (
                      <>
                        {completion.complete ? "Opens" : "Completing it opens"} <span className="text-foreground">{ahead.opens.length}</span> new{" "}
                        {ahead.opens.length === 1 ? "concept" : "concepts"}.{" "}
                      </>
                    )}
                    {ahead.toward.length > 0 && (
                      <>
                        {ahead.toward.length} more also {ahead.toward.length === 1 ? "needs" : "need"} something else first.
                      </>
                    )}
                  </p>
                )}
              </div>

              <div className="text-sm">
                <h3 className="mb-2 font-medium">Practice</h3>
                <PracticeLinks targets={targets.get(selected.id)} onOpen={onOpen} stack />
              </div>

              {(needs.get(selected.id) ?? []).length > 0 && (
                <div className="text-sm">
                  <h3 className="font-medium">Builds on</h3>
                  <ul className="mt-1 space-y-1" data-testid="prerequisite-list">
                    {(needs.get(selected.id) ?? []).map(conceptLink)}
                  </ul>
                </div>
              )}
              {(leadsTo.get(selected.id) ?? []).some((d) => visibleSet.has(d)) && (
                <div className="text-sm">
                  <h3 className="font-medium">Leads to</h3>
                  <ul className="mt-1 space-y-1" data-testid="leads-to-list">
                    {(leadsTo.get(selected.id) ?? []).filter((d) => visibleSet.has(d)).map(conceptLink)}
                  </ul>
                </div>
              )}
            </Panel>
        </aside>
        )}
      </div>
    </div>
  )
}
