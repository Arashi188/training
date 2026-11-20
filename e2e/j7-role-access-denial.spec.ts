import { test, expect } from './helpers/fixtures'
import path from 'node:path'
import type { E2ERole } from './helpers/env'

// J7 role access denial: each role tries forbidden pages and API calls.
const cases: Array<{ role: E2ERole; forbiddenRoutes: string[]; forbiddenApi?: Array<{ method: 'GET'|'POST'|'PATCH'|'DELETE'; path: string }> }> = [
  { role: 'student_linked', forbiddenRoutes: ['/admin', '/admin/staff', '/admin/finance', '/admin/settings'] },
  { role: 'student_unlinked', forbiddenRoutes: ['/admin', '/admin/staff'] },
  { role: 'lecturer', forbiddenRoutes: ['/admin/staff', '/admin/finance', '/admin/settings'] },
  { role: 'registrar', forbiddenRoutes: ['/admin/staff', '/admin/finance'] },
  { role: 'admissions', forbiddenRoutes: ['/admin/staff', '/admin/finance', '/admin/grades'] },
  { role: 'finance', forbiddenRoutes: ['/admin/staff', '/admin/applications', '/admin/grades'] },
  { role: 'content_editor', forbiddenRoutes: ['/admin/staff', '/admin/finance', '/admin/applications'] },
  { role: 'super_admin', forbiddenRoutes: [] },
]

for (const c of cases) {
  test(`J7 access denial - ${c.role}`, async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: path.resolve(`e2e/.auth/${c.role}.json`) })
    const page = await ctx.newPage()

    for (const route of c.forbiddenRoutes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      const url = page.url()
      const body = (await page.textContent('body')) || ''
      const denied = /\/login|\/portal/.test(url) || /not authorized|no access|forbidden|permission/i.test(body)
      expect(denied, `${c.role} should be denied ${route}`).toBeTruthy()
    }

    // API denial checks (Supabase REST/RPC or app APIs as applicable on staging).
    for (const api of (c.forbiddenApi ?? [])) {
      const res = await page.request.fetch(api.path, { method: api.method })
      expect([401, 403]).toContain(res.status())
    }

    await ctx.close()
  })
}
