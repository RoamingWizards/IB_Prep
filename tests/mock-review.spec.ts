import { expect, test } from "@playwright/test"
import { buildMock, type BehaviouralPick } from "../src/lib/mockInterview"
import { describeMock, parseReview } from "../src/lib/mockReview"
import core from "../content-packs/ib-interview-core.json" with { type: "json" }
import type { Bank } from "../src/content/types"

// Checks on reading the AI marker's reply. No browser needed.
const bank = core as unknown as Bank
const behavioural: BehaviouralPick[] = [{ id: "b-1", title: "Why banking?", prompt: "Why investment banking?" }]
const rounds = buildMock(bank, behavioural, { mathsDifficulty: "medium" }, 42)

const round = (n: number, grade = "solid") => ({ round: n, grade, feedback: `Feedback ${n}`, improvements: ["One", "Two", "Three", "Four"] })
const reply = (extra: object = {}) => JSON.stringify({ overall: { grade: "solid", summary: "Overall" }, rounds: [1, 2, 3, 4].map((n) => round(n)), priorities: ["A", "B", "C", "D"], ...extra })

test("reads a well-formed reply, even with text or fences around it", () => {
  const r = parseReview("```json\n" + reply() + "\n```", rounds, "m", 1)
  expect(r).not.toBeNull()
  expect(r!.rounds.map((x) => x.kind)).toEqual(["technical", "maths", "deal", "behavioural"])
  expect(r!.rounds[0].improvements).toHaveLength(3) // capped
  expect(r!.priorities).toHaveLength(3) // capped
  expect(r!.model).toBe("m")
})

test("rejects replies with a missing round, an unknown grade or no JSON", () => {
  expect(parseReview("no json here", rounds, "m")).toBeNull()
  expect(parseReview(reply({ rounds: [1, 2, 3].map((n) => round(n)) }), rounds, "m")).toBeNull()
  expect(parseReview(reply({ rounds: [1, 2, 3, 4].map((n) => round(n, n === 2 ? "excellent" : "solid")) }), rounds, "m")).toBeNull()
  expect(parseReview(reply({ overall: { grade: "solid" } }), rounds, "m")).toBeNull()
})

test("the request says when no notes were typed", () => {
  const text = describeMock(rounds)
  expect(text).toContain("Round 1: Technical question")
  expect(text).toContain("Candidate's typed notes: (none)")
  expect(text).toContain("Round 4: Behavioural question")
})
