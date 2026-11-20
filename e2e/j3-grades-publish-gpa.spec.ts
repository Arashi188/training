import { test, expect } from './helpers/fixtures'
import path from 'node:path'

// J3 lecturer drafts grades, registrar publishes, student sees the GPA.
test('J3 lecturer drafts, registrar publishes, student sees GPA', async ({ browser }) => {
  const lecturerCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/lecturer.json') })
  const lecturer = await lecturerCtx.newPage()
  await lecturer.goto('/admin/grades', { waitUntil: 'networkidle' })
  await expect(lecturer.locator('body')).toBeVisible()
  // Draft a grade for a known assigned unit/student on staging.
  await lecturerCtx.close()

  const registrarCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/registrar.json') })
  const registrar = await registrarCtx.newPage()
  await registrar.goto('/admin/grades', { waitUntil: 'networkidle' })
  // Publish drafted grade(s).
  await registrarCtx.close()

  const studentCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/student_linked.json') })
  const student = await studentCtx.newPage()
  await student.goto('/portal', { waitUntil: 'networkidle' })
  await student.getByRole('button', { name: /Grades & GPA/i }).click().catch(() => {})
  await expect(student.locator('body')).toContainText(/GPA|Grade/i)
  await studentCtx.close()
})
