import { cn } from "@/lib/utils"

interface Props<T extends string> {
  value: T
  options: readonly { id: T; label: string }[]
  onChange: (v: T) => void
  label: string
  testId?: string
}

/** A row of mono toggles where exactly one is on, such as a measure or a date range. */
export function Segmented<T extends string>({ value, options, onChange, label, testId }: Props<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-0.5" data-testid={testId}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          data-value={o.id}
          onClick={() => onChange(o.id)}
          onMouseUp={(e) => e.currentTarget.blur()}
          className={cn(
            "h-7 rounded-sm border border-transparent px-2.5 font-mono text-[0.6875rem] tracking-[0.1em] whitespace-nowrap text-muted-foreground uppercase transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            value === o.id && "border-[var(--hairline)] bg-[var(--inset)] text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
