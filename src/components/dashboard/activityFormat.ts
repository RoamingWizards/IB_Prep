import { BookOpen, Calculator, FileSpreadsheet, Route, Workflow, type LucideIcon } from "lucide-react"
import type { EvidenceSource } from "@/lib/mastery"

export const SOURCE_ICON: Record<EvidenceSource, LucideIcon> = {
  flashcard: BookOpen,
  "deal-walk": Route,
  "three-statements": FileSpreadsheet,
  valuation: Workflow,
  "quick-maths": Calculator,
}

export function timeAgo(at: number, now: number) {
  const mins = Math.max(0, Math.round((now - at) / 60000))
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? "yesterday" : `${days} days ago`
}
