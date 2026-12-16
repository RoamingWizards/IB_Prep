import { useState } from "react"
import { useElementWidth } from "./useElementWidth"

export interface TrendPoint {
  label: string
  /** 0..1, or null for no data at that point. */
  value: number | null
}

interface Props {
  points: TrendPoint[]
  height?: number
  /** Describes the chart for assistive technology. */
  label: string
  format?: (value: number) => string
}

const PAD = { left: 36, right: 8, top: 18, bottom: 26 }

/** One neutral bar per period on a 0–100% scale; only the latest period with data is drawn in the accent. */
export function BarTrend({ points, height = 300, label, format = (v) => `${Math.round(v * 100)}%` }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const innerW = Math.max(0, width - PAD.left - PAD.right)
  const innerH = height - PAD.top - PAD.bottom
  const slot = points.length > 0 ? innerW / points.length : 0
  const barW = Math.max(2, Math.min(28, slot * 0.62))
  const y = (v: number) => PAD.top + (1 - v) * innerH
  let current = -1
  points.forEach((p, i) => {
    if (p.value !== null) current = i
  })
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(innerW / 64))))
  const shown = hover ?? current

  return (
    <div ref={ref} className="relative" style={{ height }} data-testid="trend-bars">
      <svg width={width} height={height} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--hairline)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t) + 3} textAnchor="end" fill="var(--muted-foreground)">
              {Math.round(t * 100)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = PAD.left + slot * (i + 0.5)
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={cx - slot / 2} y={PAD.top} width={slot} height={innerH} fill="transparent" />
              {p.value !== null && p.value > 0 && (
                <rect
                  x={cx - barW / 2}
                  y={y(p.value)}
                  width={barW}
                  height={innerH - (y(p.value) - PAD.top)}
                  fill={i === current ? "var(--primary)" : hover === i ? "rgb(var(--text-rgb) / 0.42)" : "rgb(var(--text-rgb) / 0.2)"}
                />
              )}
              {i % every === (points.length - 1) % every && (
                <text x={cx} y={height - 8} textAnchor="middle" fill={i === current ? "var(--foreground)" : "var(--muted-foreground)"}>
                  {p.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {shown >= 0 && points[shown] && (
        <p className="absolute top-0 right-2 font-mono text-xs text-muted-foreground" aria-live="polite">
          {points[shown].label} · <span className="text-foreground">{points[shown].value === null ? "no data" : format(points[shown].value!)}</span>
        </p>
      )}
    </div>
  )
}
