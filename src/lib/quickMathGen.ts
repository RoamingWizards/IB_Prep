// Local, deterministic generation of Quick Maths questions from bounded templates.
// Every question's answer and explanation are computed from the same parameters, so they cannot disagree.
// Pure functions with no browser APIs: the same code can be checked from Node.
import type { Difficulty } from "../content/types.ts"

export type Rng = () => number

/** Small seeded generator (mulberry32). The same seed always produces the same session. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface GeneratedQuestion {
  prompt: string
  assumptions?: { label: string; value: string }[]
  rounding?: string
  answer: number
  units?: string
  tolerance: number
  explanation: string
}

export interface Template {
  id: string // stable template ID, used in generated question IDs
  category: string
  subcategory: string
  build: (rng: Rng, difficulty: Difficulty) => GeneratedQuestion
}

/** Categories offered by the generator. Authored content may add more, or reuse these names. */
export const GENERATED_CATEGORIES = ["Arithmetic", "Percentages", "Fractions and decimals", "Multiples", "EV bridges"] as const

// ---- Number helpers ----

const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]
/** A whole number from lo to hi, never 0 (a 0% change is not a question). */
const nonZero = (rng: Rng, lo: number, hi: number) => {
  for (;;) {
    const n = int(rng, lo, hi)
    if (n !== 0) return n
  }
}
/** A value from lo to hi in steps of `step`, as a clean decimal. */
const stepIn = (rng: Rng, lo: number, hi: number, step: number) => clean(lo + step * int(rng, 0, Math.round((hi - lo) / step)))
type Span = [lo: number, hi: number, step: number]
/** A random value from the range for this difficulty, so the supply of questions is effectively unlimited. */
const spanBy = (rng: Rng, d: Difficulty, easy: Span, medium: Span, hard: Span) => stepIn(rng, ...(d === "easy" ? easy : d === "medium" ? medium : hard))

/** Removes floating-point noise (0.1 + 0.2) so answers are stored as the intended decimal. */
export const clean = (n: number) => Number(n.toPrecision(12))

/** 1234.5 -> "1,234.5"; trailing zeros are dropped unless `dp` fixes the places. */
export function fmt(n: number, dp?: number): string {
  const v = clean(n)
  const text = dp === undefined ? String(v) : v.toFixed(dp)
  const [whole, frac] = text.split(".")
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
  return frac ? `${grouped}.${frac}` : grouped
}
const money = (n: number, unit = "m") => `$${fmt(n)}${unit}`
const mult = (n: number) => `${fmt(n, 1)}x`

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" }

// ---- Arithmetic ----

const add: Template = {
  id: "add",
  category: "Arithmetic",
  subcategory: "Addition",
  build(rng, d) {
    const [lo, hi] = d === "easy" ? [12, 99] : d === "medium" ? [120, 899] : [1200, 8999]
    const a = int(rng, lo, hi)
    const b = int(rng, lo, hi)
    return {
      prompt: `${fmt(a)} + ${fmt(b)}`,
      answer: a + b,
      tolerance: 0,
      explanation: `Add the hundreds, tens and units separately: ${fmt(a)} + ${fmt(b)} = ${fmt(a + b)}.`,
    }
  },
}

const subtract: Template = {
  id: "subtract",
  category: "Arithmetic",
  subcategory: "Subtraction",
  build(rng, d) {
    const [lo, hi] = d === "easy" ? [30, 99] : d === "medium" ? [200, 950] : [2000, 9500]
    const a = int(rng, lo, hi)
    const b = int(rng, Math.floor(lo / 3), a - 1)
    return {
      prompt: `${fmt(a)} − ${fmt(b)}`,
      answer: a - b,
      tolerance: 0,
      explanation: `Count up from ${fmt(b)} to ${fmt(a)}, or subtract in parts: ${fmt(a)} − ${fmt(b)} = ${fmt(a - b)}.`,
    }
  },
}

const multiply: Template = {
  id: "multiply",
  category: "Arithmetic",
  subcategory: "Multiplication",
  build(rng, d) {
    // Random factors from ranges, so the supply of questions is effectively unlimited.
    const a = d === "easy" ? int(rng, 2, 9) : d === "medium" ? int(rng, 3, 9) : int(rng, 11, 19)
    const b = d === "easy" ? int(rng, 11, 30) : d === "medium" ? int(rng, 21, 99) : int(rng, 21, 99)
    const [small, big] = a < b ? [a, b] : [b, a]
    const tens = Math.floor(big / 10) * 10
    const rest = big - tens
    return {
      prompt: `${fmt(small)} × ${fmt(big)}`,
      answer: small * big,
      tolerance: 0,
      explanation:
        rest === 0
          ? `${fmt(small)} × ${fmt(big)} = ${fmt(small * big)}.`
          : `Split ${big} into ${tens} + ${rest}: ${fmt(small)} × ${tens} = ${fmt(small * tens)} and ${fmt(small)} × ${rest} = ${fmt(small * rest)}. Together ${fmt(small * big)}.`,
    }
  },
}

const divide: Template = {
  id: "divide",
  category: "Arithmetic",
  subcategory: "Division",
  build(rng, d) {
    // Built backwards from divisor × quotient, so every division comes out whole. Easy divides by tens only.
    const divisor = d === "easy" ? 10 * int(rng, 1, 9) : d === "medium" ? int(rng, 3, 12) : int(rng, 13, 25)
    const quotient = d === "easy" ? int(rng, 2, 20) : d === "medium" ? int(rng, 11, 40) : int(rng, 12, 40)
    const dividend = divisor * quotient
    return {
      prompt: `${fmt(dividend)} ÷ ${fmt(divisor)}`,
      answer: quotient,
      tolerance: 0,
      explanation: `${fmt(divisor)} × ${fmt(quotient)} = ${fmt(dividend)}, so ${fmt(dividend)} ÷ ${fmt(divisor)} = ${fmt(quotient)}.`,
    }
  },
}

const decimalProduct: Template = {
  id: "decimal-product",
  category: "Arithmetic",
  subcategory: "Decimals",
  build(rng, d) {
    const a = d === "easy" ? pick(rng, [0.5, 1.5, 2.5]) : d === "medium" ? int(rng, 0, 9) + 0.5 : int(rng, 1, 19) + 0.5
    const n = d === "easy" ? 2 * int(rng, 1, 10) : d === "medium" ? int(rng, 3, 30) : int(rng, 11, 60)
    const answer = clean(a * n)
    return {
      prompt: `${fmt(a)} × ${fmt(n)}`,
      answer,
      tolerance: 0,
      explanation: `Treat ${fmt(a)} as ${fmt(a * 100)}/100: ${fmt(a * 100)} × ${fmt(n)} = ${fmt(a * 100 * n)}, divided by 100 is ${fmt(answer)}.`,
    }
  },
}

// ---- Percentages and percentage changes ----

/**
 * A percentage for the difficulty. Easy: round percentages, multiples of 5 (10, 30, 45). Medium: any whole number.
 * Hard: whole numbers or halves (17.5), never finer. Every question is meant to be done without a calculator.
 */
const percent = (rng: Rng, d: Difficulty) => (d === "easy" ? 5 * int(rng, 1, 19) : d === "medium" ? int(rng, 1, 99) : int(rng, 1, 199) / 2)

const percentOf: Template = {
  id: "percent-of",
  category: "Percentages",
  subcategory: "Percent of a number",
  build(rng, d) {
    // Easy: a multiple of 5% of a multiple of 20. Medium: a whole percentage of a round hundred. Hard: a whole or
    // half percentage of a multiple of 20. All whole answers or one decimal place.
    const pct = percent(rng, d)
    const base = d === "easy" ? 20 * int(rng, 1, 20) : d === "medium" ? 100 * int(rng, 1, 10) : 20 * int(rng, 2, 50)
    const answer = clean((pct / 100) * base)
    return {
      prompt: `What is ${fmt(pct)}% of ${fmt(base)}?`,
      answer,
      tolerance: 0,
      explanation: `${fmt(pct)}% = ${fmt(pct / 100)}, and ${fmt(pct / 100)} × ${fmt(base)} = ${fmt(answer)}. A quick route: 1% of ${fmt(base)} is ${fmt(base / 100)}, times ${fmt(pct)}.`,
    }
  },
}

const percentChange: Template = {
  id: "percent-change",
  category: "Percentages",
  subcategory: "Percentage change",
  build(rng, d) {
    const pct = d === "easy" ? 5 * nonZero(rng, -6, 10) : d === "medium" ? nonZero(rng, -40, 60) : nonZero(rng, -80, 120) / 2
    const base = d === "easy" ? 20 * int(rng, 2, 20) : d === "medium" ? 100 * int(rng, 1, 10) : 200 * int(rng, 1, 10)
    const next = clean(base * (1 + pct / 100))
    const verb = pct > 0 ? "grew" : "fell"
    return {
      prompt: `Revenue ${verb} from ${money(base)} to ${money(next)}. What was the percentage change?`,
      assumptions: pct < 0 ? [{ label: "Entry", value: "Enter a fall as a negative number." }] : undefined,
      answer: pct,
      units: "%",
      tolerance: 0.05,
      explanation: `Change = ${fmt(next)} − ${fmt(base)} = ${fmt(next - base)}. Divide by the starting ${fmt(base)}: ${fmt(next - base)} ÷ ${fmt(base)} = ${fmt(pct / 100)}, which is ${fmt(pct)}%.`,
    }
  },
}

const reversePercent: Template = {
  id: "reverse-percent",
  category: "Percentages",
  subcategory: "Percentage change",
  build(rng, d) {
    const pct = d === "easy" ? pick(rng, [10, 20, 25, 50, -10, -20, -25, -50]) : d === "medium" ? 5 * nonZero(rng, -8, 12) : pick(rng, [12.5, 37.5, 62.5, 87.5, -12.5, -37.5, 15, 35, 45, -15, -35])
    const original = d === "easy" ? 20 * int(rng, 1, 20) : d === "medium" ? 100 * int(rng, 1, 10) : 80 * int(rng, 1, 15)
    const next = clean(original * (1 + pct / 100))
    const dir = pct > 0 ? "increase" : "decrease"
    const factor = clean(1 + pct / 100)
    return {
      prompt: `After a ${fmt(Math.abs(pct))}% ${dir}, a company's EBITDA is ${money(next)}. What was EBITDA before the ${dir}?`,
      answer: original,
      units: "$m",
      tolerance: 0.05,
      explanation: `The new figure is ${fmt(factor)} times the old one, so old = ${fmt(next)} ÷ ${fmt(factor)} = ${fmt(original)}.`,
    }
  },
}

const margin: Template = {
  id: "margin",
  category: "Percentages",
  subcategory: "Margins",
  build(rng, d) {
    const pct = d === "easy" ? 5 * int(rng, 1, 12) : d === "medium" ? int(rng, 5, 60) : int(rng, 10, 120) / 2
    const revenue = d === "easy" ? 20 * int(rng, 2, 20) : d === "medium" ? 100 * int(rng, 1, 10) : 200 * int(rng, 1, 10)
    const ebitda = clean((pct / 100) * revenue)
    return {
      prompt: `Revenue is ${money(revenue)} and EBITDA is ${money(ebitda)}. What is the EBITDA margin?`,
      answer: pct,
      units: "%",
      tolerance: 0.05,
      explanation: `Margin = EBITDA ÷ revenue = ${fmt(ebitda)} ÷ ${fmt(revenue)} = ${fmt(pct / 100)}, or ${fmt(pct)}%.`,
    }
  },
}

const compound: Template = {
  id: "compound",
  category: "Percentages",
  subcategory: "Compounding",
  build(rng, d) {
    const rate = d === "medium" ? 5 * int(rng, 1, 4) : pick(rng, [10, 20])
    const years = d === "hard" ? 3 : 2
    const start = d === "hard" ? 100 * int(rng, 1, 10) : 100 * int(rng, 1, 5)
    const factor = clean(1 + rate / 100)
    const end = clean(start * Math.pow(factor, years))
    const steps: string[] = []
    let v = start
    for (let i = 1; i <= years; i++) {
      v = clean(v * factor)
      steps.push(`year ${i}: ${fmt(v)}`)
    }
    const rounded = Math.round(end * 10) / 10
    const inexact = Math.abs(rounded - end) > 1e-9
    return {
      prompt: `${money(start)} of revenue grows ${fmt(rate)}% a year for ${years} years. What is revenue at the end?`,
      assumptions: [{ label: "Growth", value: "Compounded annually." }],
      rounding: inexact ? "Round to one decimal place." : undefined,
      answer: inexact ? clean(rounded) : end,
      units: "$m",
      tolerance: inexact ? 0.05 : 0.01,
      explanation: `Multiply by ${fmt(factor)} each year: ${steps.join(", ")}. Revenue ends at ${money(end)}${inexact ? `, which is ${money(rounded)} to one decimal place` : ""}.`,
    }
  },
}

const basisPoints: Template = {
  id: "basis-points",
  category: "Percentages",
  subcategory: "Basis points",
  build(rng, d) {
    const from = d === "hard" ? int(rng, 20, 70) / 2 : int(rng, 10, 30)
    const delta = d === "easy" ? int(rng, 1, 5) : int(rng, 1, 10) / 2
    const to = clean(from + delta)
    return {
      prompt: `EBITDA margin rises from ${fmt(from)}% to ${fmt(to)}%. By how many basis points did it rise?`,
      assumptions: [{ label: "Definition", value: "1 percentage point = 100 basis points." }],
      answer: clean(delta * 100),
      units: "bps",
      tolerance: 0,
      explanation: `${fmt(to)}% − ${fmt(from)}% = ${fmt(delta)} percentage points, and ${fmt(delta)} × 100 = ${fmt(delta * 100)} basis points.`,
    }
  },
}

// ---- Fractions and decimals ----

/** Denominators whose fractions end as short decimals, by difficulty. */
const DENOMINATORS: Record<Difficulty, readonly number[]> = { easy: [2, 4, 5, 10], medium: [8, 20, 25], hard: [16, 40, 50] }
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** A random proper fraction in lowest terms whose decimal terminates. */
function fraction(rng: Rng, d: Difficulty): [number, number] {
  const den = pick(rng, DENOMINATORS[d])
  for (;;) {
    const n = int(rng, 1, den - 1)
    if (gcd(n, den) === 1) return [n, den]
  }
}

const fractionToDecimal: Template = {
  id: "fraction-decimal",
  category: "Fractions and decimals",
  subcategory: "Fraction to decimal",
  build(rng, d) {
    const [n, den] = fraction(rng, d)
    const answer = clean(n / den)
    return {
      prompt: `Write ${n}/${den} as a decimal.`,
      assumptions: [{ label: "Entry", value: "Enter a decimal such as 0.375, not a percentage." }],
      answer,
      tolerance: 0.0005,
      explanation: `${n} ÷ ${den} = ${fmt(answer)}.`,
    }
  },
}

const fractionToPercent: Template = {
  id: "fraction-percent",
  category: "Fractions and decimals",
  subcategory: "Fraction to percent",
  build(rng, d) {
    const [n, den] = fraction(rng, d)
    const answer = clean((n / den) * 100)
    return {
      prompt: `What is ${n}/${den} as a percentage?`,
      answer,
      units: "%",
      tolerance: 0.05,
      explanation: `${n} ÷ ${den} = ${fmt(n / den)}, and × 100 gives ${fmt(answer)}%.`,
    }
  },
}

const percentToDecimal: Template = {
  id: "percent-decimal",
  category: "Fractions and decimals",
  subcategory: "Percent to decimal",
  build(rng, d) {
    const pct = percent(rng, d)
    const answer = clean(pct / 100)
    return {
      prompt: `Write ${fmt(pct)}% as a decimal.`,
      assumptions: [{ label: "Entry", value: "Enter a decimal such as 0.25, not 25." }],
      answer,
      tolerance: 0.00005,
      explanation: `Divide by 100: ${fmt(pct)}% = ${fmt(answer)}.`,
    }
  },
}

const fractionOf: Template = {
  id: "fraction-of",
  category: "Fractions and decimals",
  subcategory: "Fraction of a number",
  build(rng, d) {
    const [n, den] = fraction(rng, d)
    const unit = d === "easy" ? int(rng, 2, 25) : d === "medium" ? int(rng, 2, 20) : int(rng, 2, 12)
    const base = den * unit * (d === "hard" ? 2 : 1)
    const answer = clean((n * base) / den)
    return {
      prompt: `What is ${n}/${den} of ${fmt(base)}?`,
      answer,
      tolerance: 0,
      explanation: `${fmt(base)} ÷ ${den} = ${fmt(base / den)}, and × ${n} gives ${fmt(answer)}.`,
    }
  },
}

// ---- Multiples ----

const evFromEbitda: Template = {
  id: "ev-from-ebitda",
  category: "Multiples",
  subcategory: "EV/EBITDA",
  build(rng, d) {
    const ebitda = spanBy(rng, d, [10, 100, 10], [20, 200, 10], [20, 300, 10])
    const m = spanBy(rng, d, [4, 10, 1], [4, 15, 1], [4, 15, 0.5])
    const ev = clean(ebitda * m)
    return {
      prompt: `A company has EBITDA of ${money(ebitda)} and trades at ${mult(m)} EV/EBITDA. What is its enterprise value?`,
      answer: ev,
      units: "$m",
      tolerance: 0.05,
      explanation: `Enterprise value = EBITDA × multiple = ${fmt(ebitda)} × ${fmt(m)} = ${money(ev)}.`,
    }
  },
}

const impliedMultiple: Template = {
  id: "implied-multiple",
  category: "Multiples",
  subcategory: "EV/EBITDA",
  build(rng, d) {
    const ebitda = spanBy(rng, d, [10, 100, 10], [20, 200, 10], [20, 300, 10])
    const m = spanBy(rng, d, [4, 10, 1], [4, 15, 1], [4, 15, 0.5])
    const ev = clean(ebitda * m)
    return {
      prompt: `An acquirer pays an enterprise value of ${money(ev)} for a business with EBITDA of ${money(ebitda)}. What EV/EBITDA multiple is that?`,
      rounding: "Give the answer to one decimal place.",
      answer: m,
      units: "x",
      tolerance: 0.05,
      explanation: `Multiple = EV ÷ EBITDA = ${fmt(ev)} ÷ ${fmt(ebitda)} = ${mult(m)}.`,
    }
  },
}

const ebitdaFromEv: Template = {
  id: "ebitda-from-ev",
  category: "Multiples",
  subcategory: "EV/EBITDA",
  build(rng, d) {
    const m = spanBy(rng, d, [4, 10, 1], [4, 12, 1], [4, 15, 0.5])
    const ebitda = spanBy(rng, d, [10, 100, 10], [20, 200, 10], [20, 300, 10])
    const ev = clean(ebitda * m)
    return {
      prompt: `A business was valued at ${money(ev)} of enterprise value, which is ${mult(m)} EBITDA. What is its EBITDA?`,
      answer: ebitda,
      units: "$m",
      tolerance: 0.05,
      explanation: `EBITDA = EV ÷ multiple = ${fmt(ev)} ÷ ${fmt(m)} = ${money(ebitda)}.`,
    }
  },
}

const priceEarnings: Template = {
  id: "price-earnings",
  category: "Multiples",
  subcategory: "P/E",
  build(rng, d) {
    const eps = spanBy(rng, d, [1, 5, 1], [1, 10, 1], [0.5, 6, 0.5])
    const pe = spanBy(rng, d, [5, 20, 5], [8, 25, 1], [6, 30, 1])
    const price = clean(eps * pe)
    return {
      prompt: `A share trades at $${fmt(price, 2)} and earns $${fmt(eps, 2)} per share. What is its P/E multiple?`,
      rounding: "Give the answer to one decimal place.",
      answer: pe,
      units: "x",
      tolerance: 0.05,
      explanation: `P/E = price ÷ EPS = ${fmt(price, 2)} ÷ ${fmt(eps, 2)} = ${mult(pe)}.`,
    }
  },
}

const evRevenue: Template = {
  id: "ev-revenue",
  category: "Multiples",
  subcategory: "EV/Revenue",
  build(rng, d) {
    const revenue = spanBy(rng, d, [100, 1000, 100], [100, 1000, 100], [50, 1500, 50])
    const m = spanBy(rng, d, [1, 5, 1], [0.5, 8, 0.5], [0.5, 10, 0.5])
    const ev = clean(revenue * m)
    return {
      prompt: `A company with revenue of ${money(revenue)} is valued at ${mult(m)} EV/Revenue. What is its enterprise value?`,
      answer: ev,
      units: "$m",
      tolerance: 0.05,
      explanation: `Enterprise value = revenue × multiple = ${fmt(revenue)} × ${fmt(m)} = ${money(ev)}.`,
    }
  },
}

const exitValue: Template = {
  id: "exit-value",
  category: "Multiples",
  subcategory: "Exit value",
  build(rng, d) {
    const ebitda = spanBy(rng, d, [100, 300, 100], [100, 400, 50], [100, 500, 100])
    const g = spanBy(rng, d, [10, 50, 10], [10, 50, 10], [5, 50, 5])
    const m = spanBy(rng, d, [5, 10, 1], [5, 12, 1], [5, 14, 1])
    const next = clean(ebitda * (1 + g / 100))
    const ev = clean(next * m)
    return {
      prompt: `EBITDA of ${money(ebitda)} grows ${fmt(g)}% by exit, and the business is sold at ${mult(m)} EBITDA. What is the exit enterprise value?`,
      rounding: Number.isInteger(ev) ? undefined : "Round to the nearest $1m.",
      answer: ev,
      units: "$m",
      tolerance: 0.5,
      explanation: `Exit EBITDA = ${fmt(ebitda)} × ${fmt(1 + g / 100)} = ${fmt(next)}. Exit EV = ${fmt(next)} × ${fmt(m)} = ${money(ev)}.`,
    }
  },
}

// ---- Enterprise value / equity value bridges ----

const evFromEquity: Template = {
  id: "ev-from-equity",
  category: "EV bridges",
  subcategory: "Equity to enterprise value",
  build(rng, d) {
    const equity = spanBy(rng, d, [200, 2000, 100], [250, 3000, 50], [300, 5000, 5])
    const debt = spanBy(rng, d, [100, 800, 100], [50, 1000, 50], [35, 1500, 5])
    const cash = spanBy(rng, d, [50, 300, 50], [20, 400, 10], [15, 600, 5])
    const ev = equity + debt - cash
    return {
      prompt: `A company has an equity value of ${money(equity)}, debt of ${money(debt)} and cash of ${money(cash)}. What is its enterprise value?`,
      assumptions: [{ label: "Other claims", value: "No preferred stock or minority interest." }],
      answer: ev,
      units: "$m",
      tolerance: 0,
      explanation: `Enterprise value = equity value + debt − cash = ${fmt(equity)} + ${fmt(debt)} − ${fmt(cash)} = ${money(ev)}.`,
    }
  },
}

const equityFromEv: Template = {
  id: "equity-from-ev",
  category: "EV bridges",
  subcategory: "Enterprise to equity value",
  build(rng, d) {
    const ev = spanBy(rng, d, [800, 3000, 100], [900, 4000, 50], [1000, 6000, 5])
    const debt = spanBy(rng, d, [100, 700, 100], [100, 800, 50], [105, 900, 5])
    const cash = spanBy(rng, d, [50, 300, 50], [20, 400, 10], [15, 600, 5])
    const equity = ev - debt + cash
    return {
      prompt: `A company has an enterprise value of ${money(ev)}, debt of ${money(debt)} and cash of ${money(cash)}. What is its equity value?`,
      assumptions: [{ label: "Other claims", value: "No preferred stock or minority interest." }],
      answer: equity,
      units: "$m",
      tolerance: 0,
      explanation: `Equity value = enterprise value − debt + cash = ${fmt(ev)} − ${fmt(debt)} + ${fmt(cash)} = ${money(equity)}.`,
    }
  },
}

const netDebt: Template = {
  id: "net-debt",
  category: "EV bridges",
  subcategory: "Net debt",
  build(rng, d) {
    const debt = spanBy(rng, d, [300, 1000, 100], [300, 1500, 25], [305, 2500, 5])
    const cash = spanBy(rng, d, [50, 250, 50], [25, 275, 5], [15, 295, 1])
    const answer = debt - cash
    return {
      prompt: `A company has debt of ${money(debt)} and cash of ${money(cash)}. What is its net debt?`,
      answer,
      units: "$m",
      tolerance: 0,
      explanation: `Net debt = debt − cash = ${fmt(debt)} − ${fmt(cash)} = ${money(answer)}.`,
    }
  },
}

const fullBridge: Template = {
  id: "full-bridge",
  category: "EV bridges",
  subcategory: "Full bridge",
  build(rng, d) {
    const equity = spanBy(rng, d, [500, 2000, 100], [500, 3000, 100], [500, 5000, 50])
    const debt = spanBy(rng, d, [100, 600, 100], [100, 800, 50], [100, 1200, 10])
    const preferred = spanBy(rng, d, [50, 200, 50], [20, 200, 10], [15, 250, 5])
    const nci = spanBy(rng, d, [20, 100, 10], [10, 120, 10], [10, 150, 5])
    const cash = spanBy(rng, d, [50, 300, 50], [50, 400, 50], [20, 450, 10])
    const ev = equity + debt + preferred + nci - cash
    return {
      prompt: `Equity value is ${money(equity)}. The company has debt of ${money(debt)}, preferred stock of ${money(preferred)}, non-controlling interest of ${money(nci)} and cash of ${money(cash)}. What is its enterprise value?`,
      answer: ev,
      units: "$m",
      tolerance: 0,
      explanation: `Add every claim on the business and subtract cash: ${fmt(equity)} + ${fmt(debt)} + ${fmt(preferred)} + ${fmt(nci)} − ${fmt(cash)} = ${money(ev)}.`,
    }
  },
}

const pricePerShare: Template = {
  id: "price-per-share",
  category: "EV bridges",
  subcategory: "Equity value per share",
  build(rng, d) {
    const shares = d === "easy" ? 10 * int(rng, 1, 10) : d === "medium" ? 10 * int(rng, 1, 10) : pick(rng, [8, 12, 15, 16, 20, 24, 25, 40, 50, 75, 80, 125, 200])
    const price = spanBy(rng, d, [5, 50, 5], [5, 50, 1], [5, 60, 1])
    const equity = clean(shares * price)
    return {
      prompt: `A company has an equity value of ${money(equity)} and ${fmt(shares)}m diluted shares outstanding. What is the value per share?`,
      rounding: "Give the answer in dollars to two decimal places.",
      answer: price,
      units: "$",
      tolerance: 0.005,
      explanation: `Value per share = equity value ÷ diluted shares = ${fmt(equity)} ÷ ${fmt(shares)} = $${fmt(price, 2)}.`,
    }
  },
}

export const TEMPLATES: Template[] = [
  add,
  subtract,
  multiply,
  divide,
  decimalProduct,
  percentOf,
  percentChange,
  reversePercent,
  margin,
  compound,
  basisPoints,
  fractionToDecimal,
  fractionToPercent,
  percentToDecimal,
  fractionOf,
  evFromEbitda,
  impliedMultiple,
  ebitdaFromEv,
  priceEarnings,
  evRevenue,
  exitValue,
  evFromEquity,
  equityFromEv,
  netDebt,
  fullBridge,
  pricePerShare,
]
