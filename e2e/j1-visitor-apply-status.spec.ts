import { test, expect } from './helpers/fixtures'

// J1 visitor applies and checks status (public, no storageState).
test.use({ storageState: { cookies: [], origins: [] } })

test('J1 visitor applies and checks status', async ({ monitoredPage: page, axeCheck, snap }) => {
  await page.goto('/admissions/apply', { waitUntil: 'networkidle' })
  await axeCheck('apply')
  await snap('apply')

  // Fill minimum required fields - selectors may need adjustment to match the live form.
  await page.getByLabel(/full name|name/i).first().fill('E2E QA Applicant')
  await page.getByLabel(/email/i).first().fill(`e2e.applicant+${Date.now()}@example.invalid`)
  const phone = page.getByLabel(/phone/i).first()
  if (await phone.count()) await phone.fill('08000000000')
  const programme = page.getByLabel(/programme|level/i).first()
  if (await programme.count()) await programme.selectOption({ index: 1 }).catch(() => {})

  const acknowledge = page.getByLabel(/official notice|acknowledge/i).first()
  if (await acknowledge.count()) await acknowledge.check().catch(() => {})
  const submit = page.getByRole('button', { name: /submit|apply/i }).first()
  await submit.click()

  await expect(page.getByText(/CCT-\d{4}-/i)).toBeVisible({ timeout: 30000 })
  const refText = (await page.getByText(/CCT-\d{4}-/i).first().textContent()) || ''
  const ref = (refText.match(/CCT-\d{4}-[A-Z0-9]+/i) || [])[0]
  expect(ref, 'application reference returned').toBeTruthy()
  await snap('apply-submitted')

  await page.goto('/admissions/status', { waitUntil: 'networkidle' })
  await axeCheck('status')
  if (ref) {
    await page.getByLabel(/reference/i).first().fill(ref)
    await page.getByLabel(/email/i).first().fill(`e2e.applicant@example.invalid`)
    await page.getByRole('button', { name: /check|track|status/i }).first().click().catch(() => {})
  }
  await snap('status')
})
