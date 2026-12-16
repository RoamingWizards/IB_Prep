import { useCallback, useEffect, useRef, useState } from "react"
import { Flag, NotebookPen } from "lucide-react"
import { field } from "@/components/fields"
import type { MarkKind } from "@/lib/db"
import { registerFlush } from "@/lib/flush"
import { useKeybinds } from "@/lib/keybindsContext"
import { MAX_NOTE, useMark } from "@/lib/marks"
import { cn } from "@/lib/utils"

/** The flag toggle for one item: a small outlined button that turns ember while the item is flagged. */
export function FlagButton({ itemId, kind, className }: { itemId: string; kind: MarkKind; className?: string }) {
  const { flagged, toggleFlag } = useMark(itemId, kind)
  const { label } = useKeybinds()
  const key = label("flag")
  return (
    <button
      type="button"
      aria-pressed={flagged}
      title={`${flagged ? "Remove the flag" : "Flag this to review later"}${key ? ` (${key})` : ""}`}
      onClick={(e) => {
        e.stopPropagation() // on a flashcard face, a click must not also flip the card
        void toggleFlag()
      }}
      onKeyDown={(e) => e.stopPropagation()}
      onMouseUp={(e) => e.currentTarget.blur()}
      data-testid="flag-toggle"
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border px-2.5 font-mono text-[0.6875rem] tracking-[0.1em] whitespace-nowrap uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        flagged ? "border-primary text-primary" : "border-[var(--hairline)] text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      <Flag className="size-3.5" fill={flagged ? "currentColor" : "none"} aria-hidden />
      {flagged ? "Flagged" : "Flag"}
    </button>
  )
}

/**
 * The learner's own note on one item. Closed it is a single "Add a note" button (or the note itself, to edit); typing
 * saves after a short pause, on leaving the screen and before the desktop app closes.
 */
export function NoteEditor({ itemId, kind, className }: { itemId: string; kind: MarkKind; className?: string }) {
  const { note, setNote } = useMark(itemId, kind)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(note)
  const [saved, setSaved] = useState(true)
  const pending = useRef<string | null>(null)
  const timer = useRef(0)

  // Follow changes made elsewhere (the Library, another card face) while not editing here.
  useEffect(() => {
    if (pending.current === null) setDraft(note)
  }, [note])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    const text = pending.current
    if (text === null) return
    pending.current = null
    await setNote(text)
    setSaved(true)
  }, [setNote])
  useEffect(() => registerFlush(flush), [flush])
  useEffect(() => () => void flush(), [flush])

  function change(text: string) {
    setDraft(text)
    setSaved(false)
    pending.current = text
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 500)
  }

  if (!open && note.trim() === "") {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        onMouseUp={(e) => e.currentTarget.blur()}
        data-testid="note-add"
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-sm border border-[var(--hairline)] px-2.5 font-mono text-[0.6875rem] tracking-[0.1em] whitespace-nowrap text-muted-foreground uppercase transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <NotebookPen className="size-3.5" aria-hidden />
        Add a note
      </button>
    )
  }

  return (
    <div className={cn("space-y-1.5", className)} data-testid="note-editor">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={`note-${itemId}`} className="mono-label">
          Your note
        </label>
        <span className="font-mono text-[0.6875rem] text-muted-foreground" aria-live="polite">
          {saved ? (note ? "Saved" : "") : "Saving…"}
        </span>
      </div>
      <textarea
        id={`note-${itemId}`}
        rows={3}
        value={draft}
        maxLength={MAX_NOTE}
        autoFocus={open && note === ""}
        onChange={(e) => change(e.target.value)}
        onBlur={() => void flush()}
        placeholder="What tripped you up, or a way to remember it"
        className={cn(field, "resize-y")}
        data-testid="note-input"
      />
    </div>
  )
}
