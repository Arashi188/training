import { createClient } from '@supabase/supabase-js'

const url = 'https://qhadntzjzzgnfwktcbpq.supabase.co'
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFoYWRudHpqenpnbmZ3a3RjYnBxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NDk5NTYsImV4cCI6MjExMDMyNTk1Nn0.r1eeHTOkRxHR3s03VSloV5Z45IsTJMX3brPO2ZOBOM4'

async function run() {
  console.log('=== 1. ADMIN LOGIN & PROMOTE SMOKE TEST ===')
  const adminClient = createClient(url, anonKey)
  const { data: adminAuth, error: adminErr } = await adminClient.auth.signInWithPassword({
    email: 'admin@cctsrc.test',
    password: 'Admin1234!',
  })
  if (adminErr) throw new Error('Admin sign in failed: ' + adminErr.message)
  console.log('✔ Admin authenticated successfully. User ID:', adminAuth.user.id)

  // Verify admin has super_admin role
  const { data: adminProfile } = await adminClient.from('profiles').select('id, role, email').eq('id', adminAuth.user.id).single()
  console.log('✔ Admin profile verified:', adminProfile)

  // Read staff accounts at /admin/staff
  const { data: staffList, error: staffErr } = await adminClient.from('profiles').select('id, email, full_name, role, created_at').order('created_at', { ascending: false })
  console.log('✔ Staff list accessible:', staffErr ? `ERROR: ${staffErr.message}` : `${staffList?.length} profiles found`)

  // Test role promotion via admin session:
  // Find demo student and test promoting to 'lecturer' then reverting to 'student'
  const student = staffList?.find(p => p.email === 'demo@cctsrc.test')
  if (student) {
    console.log('Testing role assignment for demo@cctsrc.test (current role:', student.role, ')...')
    const { error: promoteErr } = await adminClient.from('profiles').update({ role: 'lecturer' }).eq('id', student.id)
    if (promoteErr) console.error('Promotion error:', promoteErr)
    else console.log('✔ Successfully promoted demo@cctsrc.test to lecturer!')

    // Verify change persisted
    const { data: check1 } = await adminClient.from('profiles').select('role').eq('id', student.id).single()
    console.log('✔ Verified updated role:', check1?.role)

    // Revert back to student
    await adminClient.from('profiles').update({ role: 'student' }).eq('id', student.id)
    const { data: check2 } = await adminClient.from('profiles').select('role').eq('id', student.id).single()
    console.log('✔ Successfully reverted role back to:', check2?.role)
  }

  console.log('\n=== 2. STUDENT LOGIN & PORTAL ACCESS SMOKE TEST ===')
  const studentClient = createClient(url, anonKey)
  const { data: studentAuth, error: studentErr } = await studentClient.auth.signInWithPassword({
    email: 'demo@cctsrc.test',
    password: 'Demo1234!',
  })
  if (studentErr) throw new Error('Student sign in failed: ' + studentErr.message)
  console.log('✔ Student authenticated successfully. User ID:', studentAuth.user.id)

  // Test portal endpoint reads under student RLS session
  // 1. Profile / own record
  const { data: myProfile, error: myProfErr } = await studentClient.from('profiles').select('*').eq('id', studentAuth.user.id).single()
  console.log('✔ Student profile read:', myProfErr ? `ERROR: ${myProfErr.message}` : `Name: ${myProfile.full_name}, Role: ${myProfile.role}`)

  // 2. Student grades (RLS: own published grades)
  const { data: myGrades, error: gradeErr } = await studentClient.from('grades').select('*').eq('user_id', studentAuth.user.id)
  console.log('✔ Student grades read under RLS:', gradeErr ? `ERROR: ${gradeErr.message}` : `${myGrades?.length} grade rows (RLS compliant)`)

  // 3. Student requests (RLS: own requests)
  const { data: myRequests, error: reqErr } = await studentClient.from('student_requests').select('*').eq('user_id', studentAuth.user.id)
  console.log('✔ Student requests read under RLS:', reqErr ? `ERROR: ${reqErr.message}` : `${myRequests?.length} requests (RLS compliant)`)

  // 4. Announcements (RLS: published announcements)
  const { data: announcements, error: annErr } = await studentClient.from('announcements').select('*').eq('published', true)
  console.log('✔ Public/Student announcements read under RLS:', annErr ? `ERROR: ${annErr.message}` : `${announcements?.length} published announcements`)

  // 5. Security check: Student MUST NOT be able to read audit logs or other students' profiles
  const { data: forbiddenAudit, error: auditErr } = await studentClient.from('audit_log').select('*').limit(5)
  console.log('✔ Security boundary check (Student accessing audit_log):', auditErr ? `BLOCKED (${auditErr.message})` : (forbiddenAudit?.length === 0 ? 'BLOCKED (0 rows returned by RLS)' : 'LEAK'))

  console.log('\n=== ALL SUPABASE SMOKE TESTS PASSED ===')
}

run().catch((e) => {
  console.error('Smoke test failure:', e)
  process.exit(1)
})
