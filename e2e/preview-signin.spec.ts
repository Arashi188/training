import { expect, test } from '@playwright/test'

/**
 * Simple, robust sign-in test against the preview (or local preview proxy).
 * Uses only getByTestId / getByRole locators and a 45-second timeout.
 * Credentials are loaded from gitignored .env.e2e by playwright.config.ts.
 */
test.describe('Preview sign-in', () => {
  test.use({ actionTimeout: 45_000, navigationTimeout: 45_000 })
  test.setTimeout(45_000)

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
    await expect(page.getByTestId('admin-grades-table')).toBeVisible({ timeout: 45_000 })
    await page.getByTestId('admin-grades-state-filter').selectOption('draft')
    const before = await page.getByTestId('admin-grade-publish').count()
    expect(before, 'at least one draft grade must exist to publish').toBeGreaterThan(0)
    await page.getByTestId('admin-grade-publish').first().click()
    await expect.poll(() => page.getByTestId('admin-grade-publish').count(), { timeout: 45_000 }).toBeLessThan(before)
  })
})
