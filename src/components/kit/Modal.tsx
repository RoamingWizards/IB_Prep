import { useEffect, useId, useRef, type ReactNode } from "react"
import { X } from "lucide-react"

interface Props {
  open: boolean
  onClose: () => void
  title: string
  /** Filters or other controls shown under the title. */
  toolbar?: ReactNode
  /** Shown pinned under the scrolling body, for example a pager. */
  footer?: ReactNode
  children: ReactNode
  testId?: string
}

/**
 * A window over the page for a long list. Built on the native modal dialog, so focus stays inside it, Escape closes it
 * and the page underneath is inert. The body scrolls on its own; the page behind does not move.
 */
export function Modal({ open, onClose, title, toolbar, footer, children, testId }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the dimmed backdrop (the dialog element itself, outside its box) closes it.
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      data-testid={testId}
    >
      {open && (
        <div className="modal-box">
          <div className="modal-head">
            <h2 id={titleId} className="panel-title">
              {title}
            </h2>
            <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          {toolbar && <div className="modal-toolbar">{toolbar}</div>}
          <div className="modal-body thin-scroll">{children}</div>
          {footer && <div className="modal-foot">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}
