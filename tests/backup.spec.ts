import { expect, test, type Page } from "@playwright/test"
import { goTo, openApp } from "./helpers"

async function openPrivacy(page: Page) {
  await goTo(page, "Settings")
  await page.locator("main button, main [role=tab]", { hasText: /^Privacy & Data$/ }).first().click()
  await expect(page.getByTestId("privacy-settings")).toBeVisible()
}

/** The number of flashcard records the Privacy & Data summary reports. */
const flashcardCount = (page: Page) => page.getByTestId("stored-summary").locator("li", { hasText: "Flashcard ratings" }).getByTestId("stored-count")

test("a backup restores into a new, empty profile", async ({ page, browser }, info) => {
  await openApp(page)
  await goTo(page, "Questions")
  await page.keyboard.press("Space")
  await page.keyboard.press("3")
  await expect(page.getByTestId("progress")).toContainText(/Card 2 of/)

  await openPrivacy(page)
  await expect(flashcardCount(page)).not.toHaveText("0")
  const before = (await flashcardCount(page).innerText()).trim()
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-download").click()])
  const file = info.outputPath("backup.json")
  await download.saveAs(file)

  // A separate browser context has its own, empty storage.
  const fresh = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const other = await fresh.newPage()
  await openApp(other)
  await openPrivacy(other)
  await expect(flashcardCount(other)).toHaveText("0")

  await other.getByTestId("restore-file").setInputFiles(file)
  await expect(other.getByTestId("restore-preview")).toBeVisible()
  await other.getByTestId("restore-understood").check()
  // The app reloads itself to use the restored data.
  const reloaded = other.waitForEvent("load")
  await other.getByTestId("restore-confirm").click()
  await expect(other.getByTestId("restore-done")).toBeVisible()
  await reloaded
  await openPrivacy(other)
  await expect(flashcardCount(other)).toHaveText(before)
  await fresh.close()
})
