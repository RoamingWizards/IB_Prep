import { ArrowRight, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react"
import { Sparkline } from "@/components/charts/Sparkline"
import { cn } from "@/lib/utils"

interface Props {
  icon: LucideIcon
  label: string
  /** The headline figure, or "–" when there is nothing to show yet. A trailing "%" is set as a unit. */
  value: string
  /** A line under the figure, for example "of 33 concepts studied". */
  sub?: string
  /** Change against the previous period, as text, with its direction deciding the colour. */
  delta?: { text: string; direction: "up" | "down" | "flat" } | null
  trend: (number | null)[]
  /** Colour of the trend line. */
  color: string
  trendDomain?: [number, number]
  testId: string
}

const DELTA_CLASS = { up: "text-grade-easy", down: "text-grade-again", flat: "text-muted-foreground" } as const
const ARROW = { up: TrendingUp, down: TrendingDown, flat: ArrowRight } as const

/** One headline metric as a cell of the KPI band: label, large figure with its unit, change and trend. */
export function KpiCard({ icon: Icon, label, value, sub, delta, trend, color, trendDomain, testId }: Props) {
  const unit = value.endsWith("%") ? "%" : null
  const figure = unit ? value.slice(0, -1) : value
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-card p-5" data-testid={testId}>
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden />
        <p className="text-sm">{label}</p>
      </div>
      <p className="mt-3 font-display text-[2.5rem] leading-none font-bold tracking-tight tabular-nums" data-testid={`${testId}-value`}>
        {figure}
        {unit && <span className="ml-1 font-mono text-xs font-normal tracking-normal text-muted-foreground">{unit}</span>}
      </p>
      {delta && (
        <p className={cn("mt-1.5 flex items-center gap-1.5 font-mono text-xs tabular-nums", DELTA_CLASS[delta.direction])} data-testid={`${testId}-delta`}>
          <Delta direction={delta.direction} />
          {delta.text}
        </p>
      )}
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      {showsTrend(trend) && (
        <div className="mt-auto pt-3">
          <Sparkline values={trend} color={color} domain={trendDomain} />
        </div>
      )}
    </div>
  )
}

/** A trend line only says something with at least three points that are not all the same. */
function showsTrend(values: (number | null)[]) {
  const known = values.filter((v): v is number => v !== null)
  return known.length >= 3 && Math.max(...known) - Math.min(...known) > 0.001
}

function Delta({ direction }: { direction: keyof typeof ARROW }) {
  const Icon = ARROW[direction]
  return <Icon className="size-3.5 shrink-0" aria-hidden />
}
