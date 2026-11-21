import { expect, test } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

/**
 * Self-contained registrar grade-publish journey against the preview.
 *
 * Setup (supabase-js, lecturer test account) creates a qa- marked unit, assigns
 * it to the lecturer, and enters a draft grade for the linked test student.
 * The registrar publishes it in the UI; the linked student then verifies the
 * published grade and GPA. Only records created by this test are cleaned up.
 */
test.describe('Preview registrar journey (seeded)', () => {
  test.use({ actionTimeout: 45_000, navigationTimeout: 45_000 })
  test.setTimeout(180_000)

  test('seeded draft grade is published by registrar and visible to student', async ({ page, browser }) => {
    const url = process.env.STAGING_SUPABASE_URL
    const anon = process.env.STAGING_SUPABASE_ANON_KEY
    const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY
    const lecturerEmail = process.env.E2E_LECTURER_ASSIGNED_EMAIL
    const lecturerPassword = process.env.E2E_LECTURER_ASSIGNED_PASSWORD
    const studentEmail = process.env.E2E_STUDENT_LINKED_EMAIL
    const studentPassword = process.env.E2E_STUDENT_LINKED_PASSWORD
    const registrarEmail = process.env.E2E_REGISTRAR_EMAIL
    const registrarPassword = process.env.E2E_REGISTRAR_PASSWORD
    for (const [name, value] of Object.entries({ url, anon, serviceKey, lecturerEmail, lecturerPassword, studentEmail, studentPassword, registrarEmail, registrarPassword })) {
      expect(value, `${name} must be set`).toBeTruthy()
    }

    // Guard: staging only, never production.
    expect(process.env.PROD_SUPABASE_REF || '', 'PROD_SUPABASE_REF must be empty').toBe('')

    const admin = createClient(url!, serviceKey!, { auth: { persistSession: false, autoRefreshToken: false } })
    const marker = `qa-${Date.now().toString(36)}`
    let unitId: string | undefined
    let assignmentId: string | undefined
    let gradeId: string | undefined

    try {
      const { data: profiles, error: profileErr } = await admin
        .from('profiles').select('id,email').in('email', [lecturerEmail!, studentEmail!])
      expect(profileErr, profileErr?.message).toBeFalsy()
      const lecturerId = profiles?.find(p => p.email === lecturerEmail)?.id
      const studentAuthId = profiles?.find(p => p.email === studentEmail)?.id
      expect(lecturerId, 'lecturer profile must exist').toBeTruthy()
      expect(studentAuthId, 'student profile must exist').toBeTruthy()

      const { data: sessions } = await admin
        .from('academic_sessions').select('id,name,start_date').order('start_date', { ascending: false })
      const session = sessions?.[0]
      expect(session, 'a session must exist').toBeTruthy()

      // Fixture: qa- marked unit + lecturer assignment (canonical student grade uses auth id).
      const { data: unit, error: unitErr } = await admin
        .from('units').insert({ code: marker, title: 'QA Registrar Journey Unit', credit_units: 3 })
        .select('id').single()
      expect(unitErr, unitErr?.message).toBeFalsy()
      unitId = unit?.id
      const { data: assignment, error: assignErr } = await admin
        .from('unit_lecturers').insert({ unit_id: unitId!, lecturer_id: lecturerId!, session_id: session!.id })
        .select('id').single()
      expect(assignErr, assignErr?.message).toBeFalsy()
      assignmentId = assignment?.id

      // Draft grade entered by the lecturer test account (RLS: assigned unit, draft only).
      const lecturer = createClient(url!, anon!, { auth: { persistSession: false, autoRefreshToken: false } })
      const { error: signInErr } = await lecturer.auth.signInWithPassword({ email: lecturerEmail!, password: lecturerPassword! })
      expect(signInErr, signInErr?.message).toBeFalsy()
      const { data: grade, error: gradeErr } = await lecturer.from('grades').insert({
        unit_id: unitId!, user_id: studentAuthId!, session_id: session!.id,
        ca_score: 28, exam_score: 52, status: 'draft',
      }).select('id').single()
      expect(gradeErr, `lecturer draft insert failed: ${gradeErr?.message}`).toBeFalsy()
      gradeId = grade?.id

      // Registrar UI: open grades and publish the seeded draft.
      page.on('dialog', (dialog) => { void dialog.accept() })
      await page.goto('/login')
      await page.getByTestId('login-email').fill(registrarEmail!)
      await page.getByTestId('login-password').fill(registrarPassword!)
      await page.getByTestId('login-submit').click()
      await expect(page).toHaveURL(/\/admin/, { timeout: 45_000 })

      await page.goto('/admin/grades')
      await expect(page.getByTestId('admin-grades-table')).toBeVisible({ timeout: 45_000 })
      const row = page.getByRole('row', { name: new RegExp(marker) })
      await expect(row).toBeVisible({ timeout: 45_000 })
      await row.getByRole('button', { name: 'Publish' }).click()
      await expect(row).toContainText('Published', { timeout: 45_000 })

      // Student verification via supabase-js (RLS) — published grade + GPA view.
      const student = createClient(url!, anon!, { auth: { persistSession: false, autoRefreshToken: false } })
      const { error: studentSignInErr } = await student.auth.signInWithPassword({ email: studentEmail!, password: studentPassword! })
      expect(studentSignInErr, studentSignInErr?.message).toBeFalsy()
      await expect.poll(async () => {
        const { data } = await student.from('grades').select('id,status').eq('id', gradeId!)
        return data?.[0]?.status
      }, { timeout: 45_000 }).toBe('published')
      await expect.poll(async () => {
        const { data } = await student.from('student_gpa').select('gpa').eq('user_id', studentAuthId!)
        return data?.length ?? 0
      }, { timeout: 45_000 }).toBeGreaterThan(0)

      // Student UI: portal grades section shows the published unit and GPA.
      const ctx = await browser.newContext()
      const studentPage = await ctx.newPage()
      await studentPage.goto('/login')
      await studentPage.getByTestId('login-email').fill(studentEmail!)
      await studentPage.getByTestId('login-password').fill(studentPassword!)
      await studentPage.getByTestId('login-submit').click()
      await expect(studentPage).toHaveURL(/\/portal/, { timeout: 45_000 })
      await studentPage.getByTestId('portal-tab-grades-gpa').click()
      const grades = studentPage.getByTestId('portal-grades')
      await expect(grades).toBeVisible()
      await expect(grades).toContainText(marker, { timeout: 45_000 })
      await expect(grades).toContainText('GPA')
      await ctx.close()
    } finally {
      if (gradeId) await admin.from('grades').delete().eq('id', gradeId)
      if (assignmentId) await admin.from('unit_lecturers').delete().eq('id', assignmentId)
      if (unitId) await admin.from('units').delete().eq('id', unitId)
    }
  })
})
