import { expect, test } from '@playwright/test'

/**
 * Simple, robust sign-in test against the preview (or local preview proxy).
 * Uses only getByTestId / getByRole locators and a 45-second timeout.
 * Credentials are loaded from gitignored .env.e2e by playwright.config.ts.
 */
test.describe('Preview sign-in', () => {
  test.use({ actionTimeout: 45_000, navigationTimeout: 45_000 })
  test.setTimeout(90_000)

  test('linked student signs in, opens portal, views grades', async ({ page }) => {
    const email = process.env.E2E_STUDENT_LINKED_EMAIL
    const password = process.env.E2E_STUDENT_LINKED_PASSWORD
    expect(email, 'E2E_STUDENT_LINKED_EMAIL must be set').toBeTruthy()
    expect(password, 'E2E_STUDENT_LINKED_PASSWORD must be set').toBeTruthy()

    await page.goto('/login')
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await page.getByTestId('login-email').fill(email!)
    await page.getByTestId('login-password').fill(password!)
    await page.getByTestId('login-submit').click()

    await expect(page).toHaveURL(/\/portal/, { timeout: 45_000 })
    await expect(page.getByTestId('portal-nav')).toBeVisible()
    await page.getByTestId('portal-tab-grades-gpa').click()
    await expect(page.getByTestId('portal-grades')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Grades & GPA' })).toBeVisible()
  })

  test('registrar signs in and publishes a draft grade', async ({ page }) => {
    const email = process.env.E2E_REGISTRAR_EMAIL
    const password = process.env.E2E_REGISTRAR_PASSWORD
    expect(email, 'E2E_REGISTRAR_EMAIL must be set').toBeTruthy()
    expect(password, 'E2E_REGISTRAR_PASSWORD must be set').toBeTruthy()

    page.on('dialog', (dialog) => { void dialog.accept() })

    await page.goto('/login')
    await page.getByTestId('login-email').fill(email!)
    await page.getByTestId('login-password').fill(password!)
    await page.getByTestId('login-submit').click()
    await expect(page).toHaveURL(/\/admin/, { timeout: 45_000 })

    await page.goto('/admin/grades')
    // The table is only rendered when rows exist; the heading always proves the page loaded.
    await expect(page.getByRole('heading', { name: 'Grades' })).toBeVisible({ timeout: 45_000 })
    await page.getByTestId('admin-grades-state-filter').selectOption('draft')

    // Drafts may live in any semester. Look through every session before
    // concluding the publish flow has no test data available.
    const sessions = page.locator('select[aria-label="Filter by session"] option')
    const sessionValues = await sessions.evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value))
    let before = 0
    for (const value of sessionValues) {
      await page.locator('select[aria-label="Filter by session"]').selectOption(value)
      await expect(page.getByTestId('admin-grades-state-filter')).toHaveValue('draft')
      // Switching sessions re-queries; the table only mounts after the rows render.
      // Wait for it instead of counting immediately (a stale count skips falsely).
      try {
        await expect(page.getByTestId('admin-grades-table')).toBeVisible({ timeout: 3_000 })
      } catch {
        continue
      }
      before = await page.getByTestId('admin-grade-publish').count()
      if (before > 0) break
    }
    test.skip(before === 0, 'No draft grades in staging across sessions; publish flow needs seeded draft data')

    await page.getByTestId('admin-grade-publish').first().click()
    await expect.poll(() => page.getByTestId('admin-grade-publish').count(), { timeout: 45_000 }).toBeLessThan(before)
  })
})
