/** The app mark: the rising line, cut in ink out of a solid accent tile. No wording, so it also works collapsed. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Superday">
      <rect x="0" y="0" width="32" height="32" rx="4" style={{ fill: "var(--primary)" }} />
      <path d="M7 22 12.5 15.5l4 3.8L24 10.5" fill="none" style={{ stroke: "var(--primary-foreground)" }} strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" />
      <path d="M18.5 10.5H24v5.5" fill="none" style={{ stroke: "var(--primary-foreground)" }} strokeWidth="2.6" strokeLinecap="square" strokeLinejoin="miter" />
    </svg>
  )
}
