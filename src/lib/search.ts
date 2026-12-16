// Library search: every piece of content in one list, found by keyword. Pure functions over the content bank.
// Matching is by word prefix, so "deprec" finds "depreciation", and every word typed must appear somewhere in an item.
import type { Bank } from "../content/types.ts"

export type LibraryKind = "question" | "scenario" | "choice" | "concept" | "statements" | "valuation" | "quickMath" | "behavioural"

export const KIND_LABEL: Record<LibraryKind, string> = {
  question: "Question",
  scenario: "Scenario",
  choice: "Deal Walk",
  concept: "Concept",
  statements: "Three Statements",
  valuation: "Valuation",
  quickMath: "Quick Maths",
  behavioural: "Behavioural",
}

export interface LibraryItem {
  id: string
  kind: LibraryKind
  title: string
  /** Where it lives, for example "Valuation › DCF". */
  topic: string
  /** The main text, used for the snippet. */
  body: string
  /** Everything else worth matching (answers, options, explanations). */
  extra: string
}

const join = (parts: (string | undefined | null | false)[]) => parts.filter(Boolean).join(" ")

/** Every item in the bank, in a stable order: flashcards first, then the other modes. */
export function buildLibrary(bank: Bank, ownBehavioural: readonly { id: string; title: string; prompt: string; category: string }[] = []): LibraryItem[] {
  const items: LibraryItem[] = []
  for (const e of [...bank.questions, ...bank.scenarios]) {
    items.push({ id: e.id, kind: e.kind, title: e.title, topic: `${e.category} › ${e.subcategory}`, body: e.prompt, extra: join([e.answer.join(" "), e.givens?.map((g) => `${g.label} ${g.value}`).join(" "), e.formulas?.map((f) => `${f.label} ${f.expression}`).join(" ")]) })
  }
  for (const c of bank.multipleChoice) {
    items.push({ id: c.id, kind: "choice", title: c.title, topic: `${c.category} › ${c.subcategory}`, body: c.prompt, extra: join([c.options.map((o) => o.text).join(" "), c.explanation.join(" ")]) })
  }
  for (const c of bank.concepts) items.push({ id: c.id, kind: "concept", title: c.name, topic: "Concept", body: c.summary, extra: "" })
  for (const e of bank.threeStatementExercises) {
    items.push({ id: e.id, kind: "statements", title: e.title, topic: `${e.category} › ${e.subcategory}`, body: e.instructions.join(" "), extra: join([e.assumptions.map((a) => `${a.label} ${a.value}`).join(" "), e.steps.map((s) => `${s.title} ${s.text}`).join(" ")]) })
  }
  for (const e of bank.valuationExercises) {
    items.push({ id: e.id, kind: "valuation", title: e.title, topic: `${e.category} › ${e.subcategory}`, body: e.task, extra: join([e.instructions.join(" "), e.steps.map((s) => s.label).join(" ")]) })
  }
  for (const q of bank.quickMathQuestions) {
    items.push({ id: q.id, kind: "quickMath", title: q.prompt.length > 90 ? `${q.prompt.slice(0, 87)}…` : q.prompt, topic: `${q.category} › ${q.subcategory}`, body: q.prompt, extra: q.explanation })
  }
  for (const q of bank.behaviouralQuestions) items.push({ id: q.id, kind: "behavioural", title: q.title, topic: join([q.category, q.firm && `· ${q.firm}`]), body: q.prompt, extra: q.guidance?.join(" ") ?? "" })
  for (const q of ownBehavioural) items.push({ id: q.id, kind: "behavioural", title: q.title, topic: `${q.category} · Your question`, body: q.prompt, extra: "" })
  return items
}

/** Lower case, no accents, straight quotes and plain hyphens, so typed text matches however the content is set. */
export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[−–—]/g, "-")
}

export const words = (text: string) => normalise(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

export interface Hit {
  item: LibraryItem
  score: number
}

interface Indexed {
  item: LibraryItem
  title: string[]
  body: string[]
  extra: string[]
  titleText: string
  allText: string
}

export function indexLibrary(items: readonly LibraryItem[]): Indexed[] {
  return items.map((item) => ({
    item,
    title: words(`${item.title} ${item.topic}`),
    body: words(item.body),
    extra: words(item.extra),
    titleText: normalise(item.title),
    allText: normalise(`${item.title} ${item.body} ${item.extra}`),
  }))
}

const has = (list: string[], term: string) => list.some((w) => w.startsWith(term))
const exact = (list: string[], term: string) => list.includes(term)

/** Items matching every word of `query`, best first: title matches above prompt matches above answer text. */
export function searchLibrary(index: readonly Indexed[], query: string): Hit[] {
  const terms = words(query)
  if (terms.length === 0) return index.map((x) => ({ item: x.item, score: 0 }))
  const phrase = normalise(query).trim()
  const hits: Hit[] = []
  for (const x of index) {
    let score = 0
    let all = true
    for (const t of terms) {
      const inTitle = has(x.title, t)
      const inBody = has(x.body, t)
      const inExtra = has(x.extra, t)
      if (!inTitle && !inBody && !inExtra) {
        all = false
        break
      }
      score += (inTitle ? 6 : 0) + (inBody ? 3 : 0) + (inExtra ? 1 : 0) + (exact(x.title, t) ? 2 : 0)
    }
    if (!all) continue
    if (terms.length > 1 && x.titleText.includes(phrase)) score += 12
    else if (terms.length > 1 && x.allText.includes(phrase)) score += 5
    hits.push({ item: x.item, score })
  }
  return hits.sort((a, b) => b.score - a.score)
}

export interface Snippet {
  parts: { text: string; match: boolean }[]
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * A short piece of `text` around the first match, split into matched and unmatched parts for highlighting.
 * Matching ignores case; accents and dashes are matched as typed.
 */
export function snippet(text: string, query: string, length = 180): Snippet {
  const terms = words(query).sort((a, b) => b.length - a.length)
  if (terms.length === 0) return { parts: [{ text: text.length > length ? `${text.slice(0, length - 1)}…` : text, match: false }] }
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(${terms.map(escape).join("|")})`, "giu")
  const first = text.search(re)
  let start = first <= 0 ? 0 : Math.max(0, first - 50)
  if (start > 0) {
    const space = text.indexOf(" ", start)
    if (space !== -1 && space < first) start = space + 1
  }
  let piece = text.slice(start, start + length)
  if (start + length < text.length) piece = `${piece.replace(/\s+\S*$/, "")}…`
  if (start > 0) piece = `…${piece}`
  const parts: Snippet["parts"] = []
  let last = 0
  for (const m of piece.matchAll(re)) {
    if (m.index! > last) parts.push({ text: piece.slice(last, m.index), match: false })
    parts.push({ text: m[0], match: true })
    last = m.index! + m[0].length
  }
  if (last < piece.length) parts.push({ text: piece.slice(last), match: false })
  return { parts }
}
