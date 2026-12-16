import { expect, test, type Page } from "@playwright/test"
import { goTo, openApp, stubAi } from "./helpers"

const REVIEW = {
  overall: { grade: "solid", summary: "A solid mock: the maths was quick and the behavioural notes were well structured." },
  rounds: [
    { round: 1, grade: "needs-work", feedback: "The notes cover the idea but miss the second half of the model answer.", improvements: ["Name both adjustments.", "Finish with a one-line summary."] },
    { round: 2, grade: "weak", feedback: "All three answers were wrong.", improvements: ["Practise percentages in Quick Maths."] },
    { round: 3, grade: "solid", feedback: "A reasonable choice with a clear rationale.", improvements: [] },
    { round: 4, grade: "strong", feedback: "Clear situation, action and result.", improvements: ["Cut the opening to one sentence."] },
  ],
  priorities: ["Quick Maths percentages", "Revisit the technical topic in Questions", "Keep behavioural answers under two minutes"],
}

/** Plays a whole mock interview through the screens, typing notes for the two spoken rounds. */
async function playMock(page: Page) {
  await goTo(page, "Mock Interview")
  await page.getByRole("button", { name: /^Start mock interview$/i }).click()
  await expect(page.getByTestId("mock-runner")).toBeVisible()

  // Round 1: technical. Teach me is not offered during a mock.
  await expect(page.locator(".teach-open")).toHaveCount(0)
  await page.getByTestId("mock-response").fill("My technical notes about the answer")
  await page.getByTestId("mock-reveal").click()
  await page.getByTestId("mock-rating").locator('[data-value="partial"]').click()
  await page.getByTestId("mock-next").click()

  // Round 2: three mental-maths questions.
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("mock-maths-input").fill("1")
    await page.getByTestId("mock-submit").click()
    await page.getByTestId("mock-next").click()
  }

  // Round 3: deal process.
  await expect(page.getByTestId("choice-prompt")).toBeVisible()
  await page.keyboard.press("a")
  await page.keyboard.press("Enter")
  await expect(page.getByTestId("choice-verdict")).toBeVisible()
  await page.keyboard.press("Enter")

  // Round 4: behavioural.
  await page.getByTestId("mock-response").fill("Situation, action and result for my behavioural answer")
  await page.getByTestId("mock-rating").locator('[data-value="strong"]').click()
  await page.getByTestId("mock-next").click()
  await expect(page.getByTestId("mock-results")).toBeVisible()
}

test("the AI marker grades a finished mock, and the review is kept with it", async ({ page }) => {
  await stubAi(page, `Here is the marking:\n${JSON.stringify(REVIEW)}`)
  await openApp(page)
  await playMock(page)

  await page.getByTestId("mock-ai-mark").click()
  const review = page.getByTestId("mock-ai-review")
  await expect(review).toContainText(REVIEW.overall.summary)
  await expect(review).toContainText("Quick Maths percentages")
  await expect(page.getByTestId("mock-ai-round")).toHaveCount(4)
  await expect(page.getByTestId("mock-ai-round").nth(1)).toContainText("Weak")
  await expect(page.getByTestId("mock-ai-mark")).toHaveText(/Mark again/i)

  // The marker was sent the typed notes and the app's own marks.
  const sent = await page.evaluate(() => JSON.stringify((window as unknown as { __aiCalls: unknown[] }).__aiCalls))
  expect(sent).toContain("My technical notes about the answer")
  expect(sent).toContain("Situation, action and result")
  expect(sent).toContain("Candidate chose")

  // After a reload the review is still there, and the list shows its grade.
  await page.reload()
  await goTo(page, "Mock Interview")
  const past = page.getByTestId("mock-past")
  await expect(past).toContainText("Solid")
  await past.getByRole("button", { name: /^View$/ }).first().click()
  await expect(page.getByTestId("mock-ai-review")).toContainText(REVIEW.overall.summary)
})

test("an unreadable marker reply shows an error and saves nothing", async ({ page }) => {
  await stubAi(page, "Sorry, I can only reply in prose.")
  await openApp(page)
  await playMock(page)
  await page.getByTestId("mock-ai-mark").click()
  await expect(page.getByTestId("mock-ai-error")).toBeVisible()
  await expect(page.getByTestId("mock-ai-review")).toHaveCount(0)
  await expect(page.getByTestId("mock-ai-mark")).toHaveText(/Mark with AI/i)
})

test("without the desktop AI bridge, the finished mock offers no AI marking", async ({ page }) => {
  await openApp(page)
  await playMock(page)
  await expect(page.getByTestId("mock-ai-marking")).toHaveCount(0)
})
