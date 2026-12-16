/** Date ranges offered by the list filters. Each runs from the start of a day up to now. */
export type DateRange = "today" | "7d" | "30d" | "90d" | "all"

export const DATE_RANGES: readonly { id: DateRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "all", label: "All time" },
]

const DAYS: Record<DateRange, number | null> = { today: 0, "7d": 6, "30d": 29, "90d": 89, all: null }

/** The earliest time inside the range: midnight local time at the start of its first day, or 0 for all time. */
export function rangeStart(range: DateRange, now: number): number {
  const days = DAYS[range]
  if (days === null) return 0
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - days)
  return d.getTime()
}
