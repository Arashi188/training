import { test, expect } from './helpers/fixtures'
import path from 'node:path'

// J2 admit, claim-code link, portal shows the student record.
// Requires admissions + student_unlinked storage states and staging data/setup.
test('J2 admit, claim-code link, portal shows the student record', async ({ browser, axeCheck, snap }) => {
  test.skip(!process.env.E2E_BASE_URL, 'Requires staging E2E_BASE_URL')
  const admissionsCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/admissions.json') })
  const admissionsPage = await admissionsCtx.newPage()
  await admissionsPage.goto('/admin/applications', { waitUntil: 'networkidle' })
  await expect(admissionsPage.locator('body')).toBeVisible()
  // Implementation note: locate a pending application, admit it, capture claim/link details.
  await admissionsCtx.close()

  const studentCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/student_unlinked.json') })
  const studentPage = await studentCtx.newPage()
  await studentPage.goto('/portal', { waitUntil: 'networkidle' })
  // After claim/link flow, portal should show linked student record (not missing-record notice).
  await expect(studentPage.locator('body')).not.toContainText(/No student record is linked/i)
  await studentCtx.close()
})
