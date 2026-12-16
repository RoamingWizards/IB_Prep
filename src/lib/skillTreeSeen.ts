// Which unlocks and completions the learner has already watched happen in the Skill Tree, so each one is
// animated once. Display state only: it is not study progress, is not in backups, and losing it just replays the
// animations once. Kept in localStorage, apart from the progress database.
const KEY = "ib-prep:skill-tree-seen"

export interface Seen {
  unlocked: Set<string>
  complete: Set<string>
  /** False until the Skill Tree has been opened once on this device. */
  visited: boolean
}

export function readSeen(): Seen {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) {
      const v = JSON.parse(raw) as { unlocked?: unknown; complete?: unknown }
      const list = (x: unknown) => new Set(Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : [])
      return { unlocked: list(v.unlocked), complete: list(v.complete), visited: true }
    }
  } catch {
    // Unreadable or blocked storage: treat as a first visit.
  }
  return { unlocked: new Set(), complete: new Set(), visited: false }
}

export function writeSeen(unlocked: Iterable<string>, complete: Iterable<string>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ unlocked: [...unlocked], complete: [...complete] }))
  } catch {
    // Storage full or blocked: the animations will simply replay.
  }
}
