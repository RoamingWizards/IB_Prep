// Paper LBO: the pen-and-paper leveraged buyout asked in interviews, generated locally from a seed. Every figure, its
// tolerance and its working come from the same parameters, so they cannot disagree. No step needs a calculator.
// Pure functions with no browser APIs, so Node can check them.
import type { Difficulty } from "../content/types.ts"
import { clean, fmt, seededRng, type Rng } from "./quickMathGen.ts"
import { isCorrect, parseAnswer } from "./quickMath.ts"

/** How long the exercise is meant to take, as in an interview. The clock only advises; it never stops the attempt. */
export const TARGET_MS = 5 * 60_000

export interface LboStep {
  id: "ev" | "equity" | "ebitda" | "paydown" | "exitEv" | "exitEquity" | "moic" | "irr"
  label: string
  units: "$m" | "x" | "%"
  answer: number
  tolerance: number
  /** The worked line shown after submitting. */
  working: string
}

export interface LboCase {
  seed: number
  difficulty: Difficulty
  /** What the learner is told, in order. */
  assumptions: { label: string; value: string }[]
  steps: LboStep[]
}

export interface LboGrade {
  results: Record<string, { entered: number | null; correct: boolean }>
  correct: number
  total: number
}

const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]
const money = (n: number) => `$${fmt(n)}m`
const times = (n: number) => `${fmt(n)}x`

interface Params {
  ebitda0: number
  entry: number
  exit: number
  debtMultiple: number
  feePct: number
  years: number
  growth: { kind: "amount"; step: number } | { kind: "rate"; pct: number }
  conversionPct: number
}

function draw(rng: Rng, d: Difficulty): Params {
  const ebitda0 = d === "easy" ? 10 * int(rng, 5, 20) : d === "medium" ? 10 * int(rng, 5, 30) : 20 * int(rng, 3, 15)
  const entry = d === "hard" ? 7 + 0.5 * int(rng, 0, 10) : int(rng, 6, d === "easy" ? 10 : 12)
  const exit = d === "easy" ? entry : d === "medium" ? entry + pick(rng, [-1, 0, 0, 1]) : entry + pick(rng, [-1, -0.5, 0, 0.5, 1])
  const debtMultiple = int(rng, 3, Math.max(3, Math.min(6, Math.floor(entry) - 2)))
  const years = d === "easy" ? 5 : d === "medium" ? pick(rng, [4, 5]) : pick(rng, [3, 4])
  const growth: Params["growth"] = d === "hard" ? { kind: "rate", pct: pick(rng, [5, 10]) } : { kind: "amount", step: Math.max(5, 5 * Math.round((ebitda0 * pick(rng, [0.05, 0.1])) / 5)) }
  const conversionPct = d === "easy" ? 50 : pick(rng, [40, 50, 60])
  return { ebitda0, entry, exit, debtMultiple, feePct: d === "hard" ? 2 : 0, years, growth, conversionPct }
}

function build(p: Params, seed: number, difficulty: Difficulty): LboCase | null {
  const ev = clean(p.ebitda0 * p.entry)
  const fees = clean((ev * p.feePct) / 100)
  const debt = clean(p.ebitda0 * p.debtMultiple)
  const equity = clean(ev + fees - debt)
  const path: number[] = []
  let e = p.ebitda0
  for (let y = 1; y <= p.years; y++) {
    e = p.growth.kind === "amount" ? e + p.growth.step : e * (1 + p.growth.pct / 100)
    path.push(clean(e))
  }
  const ebitdaN = path[path.length - 1]
  const paydown = clean(path.reduce((sum, x) => sum + (x * p.conversionPct) / 100, 0))
  const exitEv = clean(ebitdaN * p.exit)
  const netDebt = clean(debt - paydown)
  const exitEquity = clean(exitEv - netDebt)
  const moic = exitEquity / equity
  // Keep to cases an interviewer would set: debt still outstanding at exit and a plausible return.
  if (netDebt <= 0 || equity <= 0 || moic < 1.4 || moic > 5) return null
  const irr = (Math.pow(moic, 1 / p.years) - 1) * 100
  const hard = difficulty === "hard"
  const tol = (n: number) => (hard ? Math.max(0.5, Math.abs(n) * 0.01) : 0.5)

  const growthText = p.growth.kind === "amount" ? `Grows by ${money(p.growth.step)} a year` : `Grows by ${p.growth.pct}% a year`
  const assumptions = [
    { label: "EBITDA today", value: money(p.ebitda0) },
    { label: "Purchase multiple", value: `${times(p.entry)} EBITDA` },
    { label: "Debt raised", value: `${times(p.debtMultiple)} EBITDA; the sponsor funds the rest with equity` },
    ...(p.feePct ? [{ label: "Transaction fees", value: `${p.feePct}% of enterprise value, paid by the sponsor in equity` }] : []),
    { label: "EBITDA", value: growthText },
    { label: "Free cash flow", value: `${p.conversionPct}% of each year's EBITDA, all used to repay debt` },
    { label: "Exit", value: `After ${p.years} years at ${times(p.exit)} EBITDA` },
  ]

  const pathText = path.map((x) => fmt(Math.round(x * 100) / 100)).join(", ")
  const steps: LboStep[] = [
    { id: "ev", label: "Purchase enterprise value", units: "$m", answer: ev, tolerance: 0.5, working: `${money(p.ebitda0)} × ${times(p.entry)} = ${money(ev)}` },
    {
      id: "equity",
      label: "Sponsor equity at entry",
      units: "$m",
      answer: equity,
      tolerance: tol(equity),
      working: `Debt is ${money(p.ebitda0)} × ${times(p.debtMultiple)} = ${money(debt)}. ${p.feePct ? `Fees are ${p.feePct}% × ${money(ev)} = ${money(fees)}. Equity = ${money(ev)} + ${money(fees)} − ${money(debt)}` : `Equity = ${money(ev)} − ${money(debt)}`} = ${money(equity)}`,
    },
    {
      id: "ebitda",
      label: `EBITDA in year ${p.years}`,
      units: "$m",
      answer: ebitdaN,
      tolerance: tol(ebitdaN),
      working:
        p.growth.kind === "amount"
          ? `${money(p.ebitda0)} + ${p.years} × ${money(p.growth.step)} = ${money(ebitdaN)}`
          : `${money(p.ebitda0)} grown ${p.growth.pct}% a year for ${p.years} years: ${pathText}, so about ${money(Math.round(ebitdaN * 10) / 10)}`,
    },
    {
      id: "paydown",
      label: `Debt repaid over ${p.years} years`,
      units: "$m",
      answer: paydown,
      tolerance: tol(paydown),
      working:
        p.growth.kind === "amount"
          ? `EBITDA by year: ${pathText}, which adds up to ${money(clean(path.reduce((a, b) => a + b, 0)))}. ${p.conversionPct}% of that is ${money(paydown)}`
          : `EBITDA by year: ${pathText}, about ${money(Math.round(path.reduce((a, b) => a + b, 0) * 10) / 10)} in all. ${p.conversionPct}% of that is about ${money(Math.round(paydown * 10) / 10)}`,
    },
    { id: "exitEv", label: "Exit enterprise value", units: "$m", answer: exitEv, tolerance: tol(exitEv), working: `${money(Math.round(ebitdaN * 100) / 100)} × ${times(p.exit)} = ${money(Math.round(exitEv * 10) / 10)}` },
    {
      id: "exitEquity",
      label: "Equity value at exit",
      units: "$m",
      answer: exitEquity,
      tolerance: tol(exitEquity),
      working: `Debt left is ${money(debt)} − ${money(Math.round(paydown * 10) / 10)} = ${money(Math.round(netDebt * 10) / 10)}. Equity = ${money(Math.round(exitEv * 10) / 10)} − ${money(Math.round(netDebt * 10) / 10)} = ${money(Math.round(exitEquity * 10) / 10)}`,
    },
    {
      id: "moic",
      label: "Money multiple (MOIC)",
      units: "x",
      answer: Math.round(moic * 100) / 100,
      tolerance: 0.1,
      working: `${money(Math.round(exitEquity * 10) / 10)} ÷ ${money(equity)} ≈ ${fmt(Math.round(moic * 100) / 100)}x. Within 0.1x counts.`,
    },
    {
      id: "irr",
      label: "IRR",
      units: "%",
      answer: Math.round(irr * 10) / 10,
      tolerance: 2.5,
      working: `${fmt(Math.round(moic * 100) / 100)}x over ${p.years} years is about ${fmt(Math.round(irr * 10) / 10)}% a year. Rules of thumb: over 5 years 2x ≈ 15%, 2.5x ≈ 20%, 3x ≈ 25%; over 3 years 2x ≈ 26%. Within 2.5 points counts.`,
    },
  ]
  return { seed, difficulty, assumptions, steps }
}

/** A case for this seed and difficulty. The same seed always gives the same case. */
export function generateCase(difficulty: Difficulty, seed: number): LboCase {
  const rng = seededRng(seed)
  for (let tries = 0; tries < 500; tries++) {
    const c = build(draw(rng, difficulty), seed, difficulty)
    if (c) return c
  }
  // Practically unreachable; a fixed, known-good case keeps the screen working.
  return build({ ebitda0: 100, entry: 8, exit: 8, debtMultiple: 5, feePct: 0, years: 5, growth: { kind: "amount", step: 10 }, conversionPct: 50 }, seed, difficulty)!
}

/** Grades every step. Blank or unreadable entries are wrong. */
export function gradeCase(c: LboCase, entries: Record<string, string>): LboGrade {
  const results: LboGrade["results"] = {}
  let correct = 0
  for (const s of c.steps) {
    const parsed = parseAnswer(entries[s.id] ?? "")
    const entered = parsed.kind === "number" ? parsed.value : null
    const ok = entered !== null && isCorrect(entered, s.answer, s.tolerance)
    if (ok) correct++
    results[s.id] = { entered, correct: ok }
  }
  return { results, correct, total: c.steps.length }
}
