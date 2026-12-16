import { expect, test } from "@playwright/test"
import { goTo, openApp } from "./helpers"

test("a flashcard flips with Space and moves on after a rating", async ({ page }) => {
  await openApp(page)
  await goTo(page, "Questions")
  const progress = page.getByTestId("progress")
  await expect(progress).toContainText(/Card 1 of \d+/)
  await expect(page.getByTestId("card-front")).toBeVisible()

  await page.keyboard.press("Space")
  await expect(page.getByTestId("card-back")).toBeVisible()
  await expect(page.getByTestId("answer")).not.toBeEmpty()

  await page.keyboard.press("3") // Good
  await expect(progress).toContainText(/Card 2 of \d+/)
  await expect(page.getByTestId("card-front")).toBeVisible()
})
