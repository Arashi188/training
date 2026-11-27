import { test as setup, expect } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { creds, type E2ERole } from './helpers/env'

const roles: E2ERole[] = [
  'student_linked',
  'student_unlinked',
  'lecturer',
  'registrar',
  'admissions',
  'finance',
  'content_editor',
  'super_admin',
]

async function login(page: import('@playwright/test').Page, email: string, password: string) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('login-email').fill(email)
  await page.getByTestId('login-password').fill(password)
  await page.getByTestId('login-submit').click()
  // Wait for the app to navigate away from /login rather than for "networkidle",
  // which never settles while the page keeps an auth/session channel open.
  await expect(page).not.toHaveURL(/\/login(\?|$)/, { timeout: 45_000 })
}

for (const role of roles) {
  setup(`authenticate as ${role}`, async ({ page }) => {
    const authDir = path.resolve('e2e/.auth')
    await fs.mkdir(authDir, { recursive: true })
    const { email, password } = creds(role)
    await login(page, email, password)
    // Heuristic: successful login leaves the login form.
    await expect(page).not.toHaveURL(/\/login(\?|$)/)
    await page.context().storageState({ path: path.join(authDir, `${role}.json`) })
  })
}
