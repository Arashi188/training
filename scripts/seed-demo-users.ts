/**
 * Create demo student and demo admin users (only when ALLOW_DEMO_SEED=true).
 * Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Credentials come from env vars, never hardcoded.
 *
 * Usage:
 *   ALLOW_DEMO_SEED=true npx tsx scripts/seed-demo-users.ts
 *
 * README must warn to delete demo users before launch.
 */
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

if (process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error('Refusing to seed demo users: set ALLOW_DEMO_SEED=true')
  process.exit(1)
}
const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY'); process.exit(1) }
const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })

async function ensureUser(email: string, password: string, fullName: string, role: 'student'|'admin') {
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } })
  if (error && !/already/i.test(error.message)) throw error
  const userId = data?.user?.id
  if (userId) {
    await supabase.from('profiles').upsert({ id: userId, email, full_name: fullName, role }, { onConflict: 'id' })
  }
  console.log('Ensured', role, email)
}

async function main() {
  const adminEmail = process.env.DEMO_ADMIN_EMAIL!
  const adminPass = process.env.DEMO_ADMIN_PASSWORD!
  const studentEmail = process.env.DEMO_STUDENT_EMAIL!
  const studentPass = process.env.DEMO_STUDENT_PASSWORD!
  if (!adminEmail || !adminPass || !studentEmail || !studentPass) throw new Error('Missing demo credentials in env')
  await ensureUser(adminEmail, adminPass, 'Demo Admin', 'admin')
  await ensureUser(studentEmail, studentPass, 'Demo Student', 'student')
  console.log('Demo users seeded. Add sample grades/attendance/enrollments/progress as needed. DELETE before launch.')
}

main().catch((e) => { console.error(e); process.exit(1) })
