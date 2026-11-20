/**
 * Seed E2E users/roles on STAGING only.
 *
 * Usage:
 *   1. Create .env.agent and .env.e2e (gitignored) from examples.
 *   2. Set STAGING_SUPABASE_URL and STAGING_SUPABASE_SERVICE_ROLE_KEY in .env.agent.
 *   3. Set E2E_* credentials in .env.e2e.
 *   4. Run: node scripts/seed-e2e-users.mjs
 *
 * NEVER run against production. Never print or commit secrets.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}

loadEnv('.env.agent')
loadEnv('.env.e2e')

const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  console.error('Missing STAGING_SUPABASE_URL/STAGING_SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY) in .env.agent')
  process.exit(1)
}
if (/qhadntzjzzgnfwktcbpq/i.test(url)) {
  console.error('Refusing to run: target appears to be the known production Supabase project. Use staging only.')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

const roles = [
  ['student_linked', 'student', true],
  ['student_unlinked', 'student', false],
  ['lecturer', 'lecturer', false],
  ['registrar', 'registrar', false],
  ['admissions', 'admissions', false],
  ['finance', 'finance', false],
  ['content_editor', 'content_editor', false],
  ['super_admin', 'super_admin', false],
]

function getCred(prefix) {
  const email = process.env[`E2E_${prefix}_EMAIL`]
  const password = process.env[`E2E_${prefix}_PASSWORD`]
  return { email, password }
}

async function ensureUser(prefix, role, linked) {
  const { email, password } = getCred(prefix)
  if (!email || !password) {
    console.log(`skip ${prefix}: missing credentials in .env.e2e`)
    return
  }
  // Create or fetch auth user (admin API). Implementation may need adjustment per Supabase auth settings.
  let userId = null
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (createErr) {
    // Try to find existing user by listing (paged) as fallback.
    const { data: listed } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
    const found = listed?.users?.find((u) => (u.email || '').toLowerCase() === email.toLowerCase())
    if (found) userId = found.id
    else {
      console.error(`failed ${prefix}: ${createErr.message}`)
      return
    }
  } else {
    userId = created.user?.id || null
  }

  if (userId) {
    await supabase.from('profiles').upsert({ id: userId, email, role }, { onConflict: 'id' })
    if (prefix === 'STUDENT_UNLINKED') {
      // Ensure no linked student record/profile linkage as required by J2 setup.
      await supabase.from('profiles').update({ student_id: null }).eq('id', userId)
    }
    if (prefix === 'STUDENT_LINKED' && !linked) {
      // no-op; linked handled separately
    }
  }
  console.log(`ok ${prefix} (${role})`)
}

for (const [key, role, linked] of roles) {
  const prefix = key.toUpperCase()
  // best effort; staging schema may require additional steps (student records, programme linkage, etc.)
  await ensureUser(prefix, role, linked)
}

console.log('Done (best-effort). Verify roles/linked-student state on staging and adjust script if needed.')
