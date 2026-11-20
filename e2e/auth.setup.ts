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
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel(/password/i).fill(password)
  await page.getByRole('button', { name: /sign in|log in/i }).click()
  await page.waitForLoadState('networkidle')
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
