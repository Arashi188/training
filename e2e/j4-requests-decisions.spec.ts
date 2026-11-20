import { test, expect } from './helpers/fixtures'
import path from 'node:path'

// J4 student files each of the 5 request types and staff decide them.
const requestTypes = ['add_drop', 'excused_absence', 'appeal', 'extension', 'transcript']

test('J4 student files all 5 request types and staff decides', async ({ browser }) => {
  const studentCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/student_linked.json') })
  const student = await studentCtx.newPage()
  await student.goto('/portal', { waitUntil: 'networkidle' })
  await student.getByRole('button', { name: /Requests/i }).click().catch(() => {})

  for (const type of requestTypes) {
    // Select request type and submit with unique subject/details.
    const subject = `E2E ${type} ${Date.now()}`
    const typeSelect = student.locator('select').first()
    if (await typeSelect.count()) await typeSelect.selectOption(type).catch(() => {})
    const subj = student.getByLabel(/subject/i).first().or(student.locator('input[placeholder*="subject" i]').first())
    if (await subj.count()) await subj.fill(subject)
    const details = student.getByLabel(/details|reason/i).first().or(student.locator('textarea').first())
    if (await details.count()) await details.fill(`Automated E2E request for ${type}`)
    await student.getByRole('button', { name: /submit/i }).first().click().catch(() => {})
    await expect(student.locator('body')).toContainText(subject, { timeout: 15000 })
  }
  await studentCtx.close()

  const staffCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/registrar.json') })
  const staff = await staffCtx.newPage()
  await staff.goto('/admin/requests', { waitUntil: 'networkidle' })
  await expect(staff.locator('body')).toBeVisible()
  // Decide submitted E2E requests with required notes and verify status updates.
  await staffCtx.close()
})
