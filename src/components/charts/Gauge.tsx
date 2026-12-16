interface Props {
  /** 0..1 */
  value: number
  title: string
  caption: string
}

/** A figure with a straight meter under it: a hairline scale with an accent tick at the value. */
export function Gauge({ value, title, caption }: Props) {
  const clamped = Math.min(1, Math.max(0, value))
  const pctValue = Math.round(clamped * 100)
  return (
    <div data-testid="gauge" role="img" aria-label={`${title}: ${pctValue} per cent, ${caption}`}>
      <p className="flex items-baseline gap-2">
        <span className="font-display text-5xl leading-none font-bold tabular-nums" data-testid="gauge-value">
          {pctValue}
        </span>
        <span className="font-mono text-xs text-muted-foreground">/ 100</span>
        <span className="ml-auto text-sm text-muted-foreground" data-testid="gauge-caption">
          {caption}
        </span>
      </p>
      <div className="relative mt-5 h-3" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--hairline)]" />
        <div className="absolute top-1/2 left-0 h-[3px] -translate-y-1/2 bg-[rgb(var(--text-rgb)/0.28)]" style={{ width: `${pctValue}%` }} />
        {[0, 25, 50, 75, 100].map((t) => (
          <div key={t} className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-[var(--hairline)]" style={{ left: `${t}%` }} />
        ))}
        <div className="absolute top-0 h-3 w-[2px] -translate-x-1/2 bg-primary" style={{ left: `${pctValue}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[0.625rem] text-muted-foreground">
        <span>0</span>
        <span>50</span>
        <span>100</span>
      </div>
    </div>
  )
}
