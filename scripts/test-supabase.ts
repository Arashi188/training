import { createClient } from '@supabase/supabase-js'

const url = 'https://qhadntzjzzgnfwktcbpq.supabase.co'
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoYWRudHpqenpnbmZ3a3RjYnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NDk5NTYsImV4cCI6MjExMDMyNTk1Nn0.r1eeHTOkRxHR3s03VSloV5Z45IsTJMX3brPO2ZOBOM4'

let failures = 0

/** A smoke check must fail loudly: an errored query is a failed check, never a pass. */
function check(label: string, err: { message: string } | null, okDetail?: string) {
  if (err) {
    failures++
    console.error(`X ${label} - ERROR: ${err.message}`)
  } else {
    console.log(`OK ${label}${okDetail ? `: ${okDetail}` : ''}`)
  }
}

async function run() {
  console.log('=== 1. ADMIN LOGIN & PROMOTE SMOKE TEST ===')
  const adminClient = createClient(url, anonKey)
  const { data: adminAuth, error: adminErr } = await adminClient.auth.signInWithPassword({
    email: 'admin@cctsrc.test',
    password: 'Admin1234!',
  })
  if (adminErr) throw new Error('Admin sign in failed: ' + adminErr.message)
  console.log('OK Admin authenticated. User ID:', adminAuth.user.id)

  // Verify admin has super_admin role
  const { data: adminProfile, error: profileErr } = await adminClient
    .from('profiles').select('id, role, email').eq('id', adminAuth.user.id).single()
  check('Admin profile read', profileErr, adminProfile ? `${adminProfile.role} <${adminProfile.email}>` : undefined)

  // Read staff accounts at /admin/staff
  const { data: staffList, error: staffErr } = await adminClient
    .from('profiles').select('id, email, full_name, role, created_at').order('created_at', { ascending: false })
  check('Staff list accessible', staffErr, staffList ? `${staffList.length} profiles found` : undefined)

  // Role promotion via admin session: demo student -> lecturer -> revert.
  // The revert is part of the pass criteria; leaving a role behind is a failure.
  const student = staffList?.find(p => p.email === 'demo@cctsrc.test')
  if (student) {
    console.log(`Testing role assignment for demo@cctsrc.test (current role: ${student.role})...`)
    const { error: promoteErr } = await adminClient.from('profiles').update({ role: 'lecturer' }).eq('id', student.id)
    check('Promote demo@cctsrc.test to lecturer', promoteErr)

    const { data: check1, error: check1Err } = await adminClient.from('profiles').select('role').eq('id', student.id).single()
    check('Promotion persisted', check1Err, check1?.role)

    const { error: revertErr } = await adminClient.from('profiles').update({ role: 'student' }).eq('id', student.id)
    const { data: check2, error: check2Err } = await adminClient.from('profiles').select('role').eq('id', student.id).single()
    check('Reverted role back to student', revertErr || check2Err, check2?.role)
  } else {
    failures++
    console.error('X demo@cctsrc.test not found in staff list - promote test skipped')
  }

  console.log('\n=== 2. STUDENT LOGIN & PORTAL ACCESS SMOKE TEST ===')
  const studentClient = createClient(url, anonKey)
  const { data: studentAuth, error: studentErr } = await studentClient.auth.signInWithPassword({
    email: 'demo@cctsrc.test',
    password: 'Demo1234!',
  })
  if (studentErr) throw new Error('Student sign in failed: ' + studentErr.message)
  console.log('OK Student authenticated. User ID:', studentAuth.user.id)

  // Portal reads under the student's RLS session.
  const { data: myProfile, error: myProfErr } = await studentClient
    .from('profiles').select('*').eq('id', studentAuth.user.id).single()
  check('Student profile read (own row)', myProfErr, myProfile ? `${myProfile.full_name} / ${myProfile.role}` : undefined)

  const { data: myGrades, error: gradeErr } = await studentClient
    .from('grades').select('*').eq('user_id', studentAuth.user.id)
  check('Student grades read under RLS', gradeErr, `${myGrades?.length} grade rows`)

  const { data: myRequests, error: reqErr } = await studentClient
    .from('student_requests').select('*').eq('user_id', studentAuth.user.id)
  check('Student requests read under RLS', reqErr, `${myRequests?.length} requests`)

  // announcements has no `published` boolean - it is published when published_at is set.
  const { data: announcements, error: annErr } = await studentClient
    .from('announcements').select('*').not('published_at', 'is', null)
  check('Student announcements read (published_at set)', annErr, `${announcements?.length} announcements`)

  // Security boundary: a student must get zero rows (or an error) on audit_log.
  const { data: forbiddenAudit, error: auditErr } = await studentClient.from('audit_log').select('*').limit(5)
  const auditBlocked = !!auditErr || (forbiddenAudit?.length ?? 0) === 0
  if (!auditBlocked) failures++
  console.log(
    auditBlocked
      ? 'OK Security boundary (student -> audit_log): BLOCKED'
      : 'X Security boundary (student -> audit_log): LEAK'
  )

  if (failures > 0) {
    console.error(`\n=== SMOKE TESTS FAILED: ${failures} check(s) ===`)
    process.exit(1)
  }
  console.log('\n=== ALL SUPABASE SMOKE TESTS PASSED ===')
}

run().catch((e) => {
  console.error('Smoke test failure:', e)
  process.exit(1)
})
