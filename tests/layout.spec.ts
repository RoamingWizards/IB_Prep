import { expect, test, type Page } from "@playwright/test"
import { goTo, openApp, pageOverflow } from "./helpers"

// Study pages must fit the window: anything longer scrolls inside its own panel, never the page itself.
// Only Dashboard, Library, History and Settings may scroll as a whole.

const SIZES = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1200, height: 770 },
]

const PAGES = ["Questions", "Scenarios", "Deal Walks", "Three Statements", "Valuation Builder", "Quick Maths", "Paper LBO", "Behavioural", "Mock Interview", "Skill Tree"]

async function start(page: Page, label: RegExp) {
  await page.locator("main button", { hasText: label }).first().click()
  await page.waitForTimeout(900)
}

for (const size of SIZES) {
  test.describe(`at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test("study pages do not scroll as a whole", async ({ page }) => {
      await openApp(page)
      for (const name of PAGES) {
        await goTo(page, name)
        expect(await pageOverflow(page), name).toBeLessThanOrEqual(1)
      }
    })

    test("open exercises do not scroll as a whole", async ({ page }) => {
      await openApp(page)
      const screens: [string, RegExp][] = [
        ["Deal Walks", /^Start walk$/i],
        ["Three Statements", /^Start$/i],
        ["Valuation Builder", /^Start$/i],
        ["Paper LBO", /^Start a case$/i],
        ["Mock Interview", /^Start mock interview$/i],
      ]
      for (const [name, button] of screens) {
        await goTo(page, name)
        await start(page, button)
        expect(await pageOverflow(page), name).toBeLessThanOrEqual(1)
      }
    })
  })
}
