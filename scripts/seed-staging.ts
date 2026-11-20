/**
 * Seed staging/test project with E2E users and minimal additive data.
 * - Guarded: aborts unless URL matches STAGING_SUPABASE_REF and ALLOW_STAGING_SEED=true.
 * - Additive only (safe during H6 safety hold): creates NEW users/rows with is_qa where possible.
 * - NEVER modifies or deletes the 7 flagged records (see docs/HUMAN_ACTIONS.md / docs/qa/safety-check.json).
 * - Writes credentials only to gitignored .env.e2e.
 *
 * Run:
 *   $env:ALLOW_STAGING_SEED='true'; npx tsx scripts/seed-staging.ts
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file: string) {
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

const prodRef = process.env.PROD_SUPABASE_REF || ''
const stagingRef = process.env.STAGING_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || ''
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
if (process.env.ALLOW_STAGING_SEED !== 'true') { console.error('Refusing: set ALLOW_STAGING_SEED=true for staging/test only.'); process.exit(2) }
if (!url || !serviceKey) { console.error('Missing staging Supabase URL/service key.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (stagingRef && !url.includes(stagingRef)) { console.error('Refusing: URL does not match STAGING_SUPABASE_REF.'); process.exit(3) }

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

type RoleKey =
  | 'STUDENT_LINKED' | 'STUDENT_UNLINKED'
  | 'LECTURER' | 'LECTURER_ASSIGNED' | 'LECTURER_UNASSIGNED'
  | 'REGISTRAR' | 'ADMISSIONS' | 'FINANCE' | 'CONTENT_EDITOR' | 'SUPER_ADMIN'

const roleDefs: Array<{ key: RoleKey; email: string; profileRole: string; fullName: string }> = [
  { key: 'STUDENT_LINKED',    email: 'e2e.student_linked@cctsrc.test',    profileRole: 'student',       fullName: 'E2E Student Linked' },
  { key: 'STUDENT_UNLINKED',  email: 'e2e.student_unlinked@cctsrc.test',  profileRole: 'student',       fullName: 'E2E Student Unlinked' },
  { key: 'LECTURER',          email: 'e2e.lecturer@cctsrc.test',          profileRole: 'lecturer',      fullName: 'E2E Lecturer' },
  { key: 'LECTURER_ASSIGNED', email: 'e2e.lecturer_assigned@cctsrc.test', profileRole: 'lecturer',      fullName: 'E2E Lecturer Assigned' },
  { key: 'LECTURER_UNASSIGNED', email: 'e2e.lecturer_unassigned@cctsrc.test', profileRole: 'lecturer',  fullName: 'E2E Lecturer Unassigned' },
  { key: 'REGISTRAR',         email: 'e2e.registrar@cctsrc.test',         profileRole: 'registrar',     fullName: 'E2E Registrar' },
  { key: 'ADMISSIONS',        email: 'e2e.admissions@cctsrc.test',        profileRole: 'admissions',    fullName: 'E2E Admissions' },
  { key: 'FINANCE',           email: 'e2e.finance@cctsrc.test',           profileRole: 'finance',       fullName: 'E2E Finance' },
  { key: 'CONTENT_EDITOR',    email: 'e2e.content_editor@cctsrc.test',    profileRole: 'content_editor',fullName: 'E2E Content Editor' },
  { key: 'SUPER_ADMIN',       email: 'e2e.super_admin@cctsrc.test',       profileRole: 'super_admin',   fullName: 'E2E Super Admin' },
]

function randPass() { return crypto.randomBytes(18).toString('base64url') + '!A1' }

let e2e = fs.existsSync('.env.e2e') ? fs.readFileSync('.env.e2e','utf8') : ''
function upsertEnv(k: string, v: string) {
  const re = new RegExp(`^${k}=.*$`, 'm')
  if (re.test(e2e)) e2e = e2e.replace(re, `${k}=${v}`); else e2e += `\n${k}=${v}`
}

async function ensureAuthUser(email: string, password: string) {
  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (!error && created?.user?.id) return created.user.id
  // if exists, find and (optionally) update password to known value for e2e determinism on test users only
  const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
  const existing = listed?.users?.find(u => (u.email||'').toLowerCase() === email.toLowerCase())
  if (existing?.id) {
    await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true })
    return existing.id
  }
  throw new Error(`Could not create/find user ${email}: ${error?.message || 'unknown'}`)
}

async function upsertProfile(uid: string, email: string, role: string, fullName: string) {
  // Try with is_qa if column exists; fall back if not.
  const base: any = { id: uid, email, role, full_name: fullName }
  const withQa = { ...base, is_qa: true }
  let { error } = await admin.from('profiles').upsert(withQa, { onConflict: 'id' })
  if (error && /is_qa/i.test(error.message)) {
    ;({ error } = await admin.from('profiles').upsert(base, { onConflict: 'id' }))
  }
  if (error) throw error
}

;(async () => {
  const created: Record<string,string> = {}
  for (const def of roleDefs) {
    const emailKey = `E2E_${def.key}_EMAIL`
    const passKey = `E2E_${def.key}_PASSWORD`
    // Force deterministic e2e emails/prefixes as requested; regenerate passwords to keep secret/random in .env.e2e
    const email = def.email
    const password = randPass()
    upsertEnv(emailKey, email)
    upsertEnv(passKey, password)
    const uid = await ensureAuthUser(email, password)
    created[def.key] = uid
    await upsertProfile(uid, email, def.profileRole, def.fullName)
    console.log(`seeded ${def.key} (${email})`)
  }

  // Minimal additive data for linked/unlinked student states (never touch flagged records)
  try {
    const linkedUid = created['STUDENT_LINKED']
    const linkedProfile = await admin.from('profiles').select('id,email,student_id').eq('id', linkedUid).maybeSingle()
    // Ensure linked student has a student_id/profile linkage marker if possible (additive update on E2E profile only)
    if (linkedUid && !linkedProfile.data?.student_id) {
      const sid = 'CCT/E2E/0001'
      await admin.from('profiles').update({ student_id: sid }).eq('id', linkedUid).is('student_id', null)
      // if students table exists, ensure a linked student row for journeys (additive upsert by student_id/application-less)
      const st = await admin.from('students').upsert({
        student_id: sid,
        full_name: 'E2E Student Linked',
        email: roleDefs.find(r=>r.key==='STUDENT_LINKED')!.email,
        level: 'certificate',
        track: 'residential',
        status: 'active',
        linked_user_id: linkedUid,
      } as any, { onConflict: 'student_id' } as any)
      if (st.error && !/relation .*students/i.test(st.error.message)) {
        console.log(`students upsert note: ${st.error.message}`)
      }
    }
    // Unlinked student: keep profile unlinked (no student_id, no students.linked_user_id). Optionally create an unlinked student record for claim flow if table exists.
    const unlinked = await admin.from('students').select('id,student_id').ilike('full_name','E2E Student Unlinked').maybeSingle()
    if (!unlinked.data) {
      const sid = 'CCT/E2E/UNLINKED'
      const ins = await admin.from('students').insert({
        student_id: sid,
        full_name: 'E2E Student Unlinked',
        email: roleDefs.find(r=>r.key==='STUDENT_UNLINKED')!.email,
        level: 'certificate',
        track: 'residential',
        status: 'active',
        linked_user_id: null,
      } as any).select('id').maybeSingle()
      if (!ins.error && ins.data?.id) {
        // issue claim code via RPC if available (additive)
        const claim = await admin.rpc('issue_student_claim_code', { p_student: ins.data.id, p_regenerate: false })
        if (!claim.error && claim.data?.claim_code) {
          upsertEnv('E2E_STUDENT_UNLINKED_STUDENT_ID', sid)
          upsertEnv('E2E_STUDENT_UNLINKED_CLAIM_CODE', String(claim.data.claim_code))
        }
      }
    }
  } catch (e: any) {
    console.log(`Additive student-link setup note: ${e?.message || e}`)
  }

  fs.writeFileSync('.env.e2e', e2e.replace(/^\n+/, ''), 'utf8')
  console.log('Wrote credentials/data hints to .env.e2e (gitignored).')
})().catch((e) => { console.error(`SEED_FAILED: ${e?.message || e}`); process.exit(1) })
