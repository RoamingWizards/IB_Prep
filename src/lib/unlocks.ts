// Skill Tree progression. Pure: reads mastery, writes nothing. See docs/MASTERY.md ("The skill tree").
//
// A concept with no prerequisites is open from the start. Any other concept opens once every one of its
// prerequisites is open *and* complete, so the tree only ever grows outward from what the learner has finished.
// This only decides what the Skill Tree draws: every concept can still be practised from the study modes.
import type { ConceptMastery } from "./mastery"

export const COMPLETION = {
  /** Results needed, of any kind. */
  minResults: 3,
  /** Combined mastery score needed (0..1). */
  minScore: 0.65,
  /** Graded (objective) results needed, when the concept has a graded exercise to practise. */
  minGraded: 1,
} as const

export interface Criterion {
  key: "results" | "score" | "graded"
  label: string
  /** What the learner has now, written out ("2 of 3", "58%"). */
  have: string
  met: boolean
}

export interface Completion {
  complete: boolean
  criteria: Criterion[]
  /** Share of criteria met, 0..1. Drawn as the ring around a bubble. */
  progress: number
}

/** `graded` says whether the concept has any objectively graded exercise (Deal Walks, Quick Maths, Three Statements, Valuation Builder). */
export function completionOf(m: ConceptMastery | undefined, graded: boolean): Completion {
  const n = m?.evidenceCount ?? 0
  const score = m?.score ?? null
  const objective = m?.objective.count ?? 0
  const criteria: Criterion[] = [
    { key: "results", label: `${COMPLETION.minResults} results`, have: `${Math.min(n, COMPLETION.minResults)} of ${COMPLETION.minResults}`, met: n >= COMPLETION.minResults },
    {
      key: "score",
      label: `Mastery ${Math.round(COMPLETION.minScore * 100)}% or more`,
      have: score === null ? "No score yet" : `${Math.round(score * 100)}%`,
      met: score !== null && score >= COMPLETION.minScore,
    },
  ]
  if (graded) {
    criteria.push({
      key: "graded",
      label: COMPLETION.minGraded === 1 ? "1 graded result" : `${COMPLETION.minGraded} graded results`,
      have: `${Math.min(objective, COMPLETION.minGraded)} of ${COMPLETION.minGraded}`,
      met: objective >= COMPLETION.minGraded,
    })
  }
  const met = criteria.filter((c) => c.met).length
  return { complete: met === criteria.length, criteria, progress: met / criteria.length }
}

export interface Progression {
  completion: Map<string, Completion>
  /** Concepts the Skill Tree shows, in content order. */
  unlocked: Set<string>
  /** Open but not yet complete: where the learner is working now. */
  frontier: string[]
}

/**
 * `needs` maps each concept to its (existing) prerequisites. Cycles in malformed data are treated as locked rather
 * than looping.
 */
export function progression(
  conceptIds: readonly string[],
  needs: ReadonlyMap<string, readonly string[]>,
  masteryById: ReadonlyMap<string, ConceptMastery>,
  hasGraded: (id: string) => boolean,
): Progression {
  const completion = new Map(conceptIds.map((id) => [id, completionOf(masteryById.get(id), hasGraded(id))]))
  const memo = new Map<string, boolean>()
  const isOpen = (id: string): boolean => {
    const seen = memo.get(id)
    if (seen !== undefined) return seen
    memo.set(id, false) // cycle guard
    const open = (needs.get(id) ?? []).every((p) => isOpen(p) && completion.get(p)?.complete === true)
    memo.set(id, open)
    return open
  }
  const unlocked = new Set(conceptIds.filter(isOpen))
  const frontier = conceptIds.filter((id) => unlocked.has(id) && !completion.get(id)!.complete)
  return { completion, unlocked, frontier }
}

/**
 * What finishing `id` would do: `opens` are the concepts whose only missing piece is `id`; `toward` are the other
 * concepts that build on it directly but still need something else.
 */
export function wouldOpen(id: string, leadsTo: ReadonlyMap<string, readonly string[]>, needs: ReadonlyMap<string, readonly string[]>, p: Progression) {
  const opens: string[] = []
  const toward: string[] = []
  for (const d of leadsTo.get(id) ?? []) {
    if (p.unlocked.has(d)) continue
    const rest = (needs.get(d) ?? []).filter((x) => x !== id)
    if (rest.every((x) => p.unlocked.has(x) && p.completion.get(x)?.complete)) opens.push(d)
    else toward.push(d)
  }
  return { opens, toward }
}
