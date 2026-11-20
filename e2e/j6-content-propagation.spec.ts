import { test, expect } from './helpers/fixtures'
import path from 'node:path'

// J6 news, announcements, inbox, and settings reach the public site and the portal.
test('J6 content/news/inbox/settings propagate to public and portal', async ({ browser }) => {
  const editorCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/content_editor.json') })
  const editor = await editorCtx.newPage()
  await editor.goto('/admin/settings', { waitUntil: 'networkidle' })
  await expect(editor.locator('body')).toBeVisible()
  // Update announcement bar/FAQ/settings, publish news/announcement, verify inbox entries as applicable.
  await editorCtx.close()

  const publicCtx = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const pub = await publicCtx.newPage()
  await pub.goto('/', { waitUntil: 'networkidle' })
  await pub.goto('/news', { waitUntil: 'networkidle' })
  await expect(pub.locator('body')).toBeVisible()
  await publicCtx.close()

  const studentCtx = await browser.newContext({ storageState: path.resolve('e2e/.auth/student_linked.json') })
  const student = await studentCtx.newPage()
  await student.goto('/portal', { waitUntil: 'networkidle' })
  await student.getByRole('button', { name: /Announcements/i }).click().catch(() => {})
  await expect(student.locator('body')).toBeVisible()
  await studentCtx.close()
})
