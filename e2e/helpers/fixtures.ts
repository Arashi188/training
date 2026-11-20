import { test as base, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { saveScreenshot } from './evidence'

type Fixtures = {
  monitoredPage: Page
  assertNoClientErrors: () => void
  axeCheck: (label?: string) => Promise<void>
  snap: (label: string) => Promise<string>
}

export const test = base.extend<Fixtures>({
  monitoredPage: async ({ page }, use, testInfo) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []
    const failedRequests: string[] = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => {
      pageErrors.push(err.message)
    })
    page.on('requestfailed', (req) => {
      const failure = req.failure()?.errorText || 'failed'
      // Ignore aborted navigations/download edge-cases; keep other failures.
      if (failure === 'net::ERR_ABORTED') return
      failedRequests.push(`${req.method()} ${req.url()} -> ${failure}`)
    })

    await use(page)

    // Always capture end-of-test evidence screenshot for traceability.
    try {
      await saveScreenshot(page, testInfo, 'final')
    } catch {
      // page may be closed
    }

    const problems = [
      ...pageErrors.map((e) => `pageerror: ${e}`),
      ...consoleErrors.map((e) => `console.error: ${e}`),
      ...failedRequests.map((e) => `requestfailed: ${e}`),
    ]
    expect(problems, `Client/runtime/network errors detected in ${testInfo.title}`).toEqual([])
  },

  assertNoClientErrors: async ({}, use) => {
    await use(() => {
      // Enforcement is performed by monitoredPage teardown; this is a semantic hook.
    })
  },

  axeCheck: async ({ monitoredPage }, use, testInfo) => {
    await use(async (label = 'axe') => {
      const results = await new AxeBuilder({ page: monitoredPage }).analyze()
      const violations = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`)
      await testInfo.attach(`${label}-violations.json`, {
        body: JSON.stringify(results.violations, null, 2),
        contentType: 'application/json',
      })
      expect(violations, `Accessibility violations (${label})`).toEqual([])
    })
  },

  snap: async ({ monitoredPage }, use, testInfo) => {
    await use(async (label: string) => saveScreenshot(monitoredPage, testInfo, label))
  },
})

export { expect }
