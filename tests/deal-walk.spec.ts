import { expect, test } from "@playwright/test"
import { goTo, openApp } from "./helpers"

test("a Deal Walk answer is checked, locked and still there after a reload", async ({ page }) => {
  await openApp(page)
  await goTo(page, "Deal Walks")
  await page.locator("main button", { hasText: /^Start walk$/i }).first().click()
  await expect(page.getByTestId("choice-prompt")).toBeVisible()

  await page.keyboard.press("a")
  await page.keyboard.press("Enter")
  const verdict = page.getByTestId("choice-verdict")
  await expect(verdict).toBeVisible()
  const text = await verdict.innerText()
  await expect(page.getByTestId("choice-next")).toBeVisible()

  await page.reload()
  await goTo(page, "Deal Walks")
  // The app reopens the walk where it was left; from the list it would be Resume.
  const resume = page.locator("main button", { hasText: /^Resume$/i })
  if (await resume.count()) await resume.first().click()
  await expect(page.getByTestId("walk-progress")).toContainText("Stage 1 of")
  await expect(page.getByTestId("choice-verdict")).toHaveText(text)
  await expect(page.getByTestId("choice-submit")).toHaveCount(0) // the answer stays locked
})
