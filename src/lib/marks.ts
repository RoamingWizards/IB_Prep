// Flags and notes: the learner's own star and note on a question, scenario or Deal Walk question. One shared copy is
// loaded once and kept in step with storage, so a flag set on a card shows at once in the Library and everywhere else.
import { useCallback, useSyncExternalStore } from "react"
import { getAllItemMarks, saveItemMark, type ItemMark, type MarkKind } from "./db"

export const MAX_NOTE = 2000

let marks = new Map<string, ItemMark>()
let loaded: Promise<void> | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

/** Reads every mark from storage (once; later calls reuse the first read). */
export function loadMarks(): Promise<void> {
  loaded ??= getAllItemMarks()
    .then((all) => {
      marks = new Map(all.map((m) => [m.itemId, m]))
      emit()
    })
    .catch((err) => {
      console.error("Could not load flags and notes", err)
      loaded = null
    })
  return loaded
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  void loadMarks()
  return () => listeners.delete(listener)
}

const snapshot = () => marks

/** Every mark, keyed by item ID. Re-renders when any mark changes. */
export function useMarks(): ReadonlyMap<string, ItemMark> {
  return useSyncExternalStore(subscribe, snapshot)
}

/** Updates one item's mark in memory at once and in storage. A mark with no flag and no note is removed. */
export async function updateMark(itemId: string, kind: MarkKind, patch: Partial<Pick<ItemMark, "flagged" | "note">>) {
  const prev = marks.get(itemId)
  const next: ItemMark = { itemId, kind, flagged: prev?.flagged ?? false, note: prev?.note ?? "", ...patch, updatedAt: Date.now() }
  next.note = next.note.slice(0, MAX_NOTE)
  const copy = new Map(marks)
  if (!next.flagged && next.note.trim() === "") copy.delete(itemId)
  else copy.set(itemId, next)
  marks = copy
  emit()
  await saveItemMark(next)
}

/** One item's flag and note, with setters. */
export function useMark(itemId: string, kind: MarkKind) {
  const all = useMarks()
  const mark = all.get(itemId)
  const toggleFlag = useCallback(() => updateMark(itemId, kind, { flagged: !(marks.get(itemId)?.flagged ?? false) }), [itemId, kind])
  const setNote = useCallback((note: string) => updateMark(itemId, kind, { note }), [itemId, kind])
  return { flagged: mark?.flagged ?? false, note: mark?.note ?? "", toggleFlag, setNote }
}

/** IDs of flagged items of one kind. */
export function flaggedIds(all: ReadonlyMap<string, ItemMark>, kind: MarkKind): Set<string> {
  return new Set([...all.values()].filter((m) => m.kind === kind && m.flagged).map((m) => m.itemId))
}
