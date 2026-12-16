import { expect, type Page } from "@playwright/test"

/** Opens the app and waits for the menu. */
export async function openApp(page: Page) {
  await page.goto("/")
  await expect(page.locator("#mode-options")).toBeVisible()
}

/** Switches page from the menu and waits for the slide-in to finish. */
export async function goTo(page: Page, name: string) {
  await page.locator("#mode-options button", { hasText: new RegExp(`^${name}$`) }).click()
  await page.waitForTimeout(700)
}

/** How far the main area can scroll, in pixels. Zero means the page fits the window. */
export function pageOverflow(page: Page) {
  return page.evaluate(() => {
    const main = document.querySelector("main")!
    return main.scrollHeight - main.clientHeight
  })
}

/** A stand-in for the desktop app's AI bridge, so AI screens can be tested without a provider or network. */
export async function stubAi(page: Page, reply: string) {
  await page.addInitScript((reply) => {
    const provider = { label: "Test provider", needsKey: false, baseURL: "", models: ["test-model"] }
    const status = {
      enabled: true,
      ready: true,
      problem: null,
      provider: "ollama",
      model: "test-model",
      baseURL: "",
      models: {},
      baseURLs: {},
      hasKey: { anthropic: false, openai: false, compatible: false, ollama: false },
      encryption: true,
      providers: { anthropic: provider, openai: provider, compatible: provider, ollama: provider },
    }
    const calls: unknown[] = []
    Object.assign(window, { __aiCalls: calls })
    window.ibprepAI = {
      status: async () => status,
      configure: async () => ({ ok: true, status }),
      setKey: async () => ({ ok: true, status }),
      clearKey: async () => ({ ok: true, status }),
      cancel: async () => {},
      run: async (_id: string, request: unknown, onText: (t: string) => void) => {
        calls.push(request)
        onText(reply)
        return { ok: true, text: reply, truncated: false }
      },
    } as never
  }, reply)
}
