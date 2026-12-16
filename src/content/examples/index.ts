// The example packs that teach each mode's format: shown in Import help and given to the AI pack generator.
import type { HelpMode } from "@/lib/importHelp"
import behaviouralExample from "./behavioural.json"
import conceptsExample from "./concepts.json"
import dealWalksExample from "./deal-walks.json"
import questionsExample from "./questions.json"
import quickMathsExample from "./quick-maths.json"
import scenariosExample from "./scenarios.json"
import threeStatementsExample from "./three-statements.json"
import valuationExample from "./valuation.json"

const EXAMPLES: Record<HelpMode, unknown> = {
  questions: questionsExample,
  scenarios: scenariosExample,
  "deal-walks": dealWalksExample,
  "three-statements": threeStatementsExample,
  valuation: valuationExample,
  "quick-maths": quickMathsExample,
  behavioural: behaviouralExample,
  concepts: conceptsExample,
}

export const exampleText = (mode: HelpMode) => JSON.stringify(EXAMPLES[mode], null, 2)
