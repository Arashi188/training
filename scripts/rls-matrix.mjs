/**
 * RLS permission matrix (section 6), hang-resistant.
 * - Runs against STAGING only (aborts if target equals PROD_SUPABASE_REF).
 * - Signs in once per role and reuses session.
 * - Per-request timeout (default 10s), incremental report writes.
 * Usage: node scripts/rls-matrix.mjs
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

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
if (!url) { console.error('Missing staging Supabase URL in env.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!anon) { console.error('Missing staging anon key.'); process.exit(2) }

const REQ_TIMEOUT_MS = Number(process.env.RLS_REQ_TIMEOUT_MS || 10000)
const tables = [
  'profiles','students','applications','application_checklist','application_events','programmes','units','academic_sessions',
  'grades','attendance_records','student_requests','invoices','payments','ledger_entries','student_holds',
  'announcements','news_posts','messages','site_settings','audit_log','unit_lecturers','registrations',
  'courses','chapters','lessons','lesson_versions'
]
const ops = ['select','insert','update','delete']
const roles = [
  'anon',
  'student_linked','student_unlinked','lecturer_assigned','lecturer_unassigned',
  'registrar','admissions','finance','content_editor','super_admin'
]

const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout after ${ms}ms: ${label}`)), ms))
])

async function clientForRole(role) {
  if (role === 'anon') return createClient(url, anon, { auth: { persistSession: false } })
  const email = process.env[`E2E_${role.toUpperCase()}_EMAIL`]
  const password = process.env[`E2E_${role.toUpperCase()}_PASSWORD`]
  if (!email || !password) return { skipped: 'missing credentials' }
  const c = createClient(url, anon, { auth: { persistSession: false } })
  try {
    const { error } = await withTimeout(c.auth.signInWithPassword({ email, password }), REQ_TIMEOUT_MS, `signin ${role}`)
    if (error) return { skipped: `signin: ${error.message}` }
    return c
  } catch (e) {
    return { skipped: e.message }
  }
}

function writeReports(results, meta = {}) {
  fs.mkdirSync('docs/qa', { recursive: true })
  const payload = { generatedAt: new Date().toISOString(), environment: url, ...meta, results }
  fs.writeFileSync('docs/qa/rls-matrix-report.json', JSON.stringify(payload, null, 2))
  const md = ['# RLS Matrix Report', '', `Generated: ${payload.generatedAt}`, `Environment: ${url}`, '', '| role | table | op | ok | status | error |', '|---|---|---|---|---|---|']
  for (const r of results) md.push(`| ${r.role} | ${r.table||''} | ${r.op||''} | ${r.ok ?? ''} | ${r.status ?? ''} | ${(r.error||r.skipped||'').replace(/\|/g,'/').replace(/\n/g,' ').slice(0,120)} |`)
  fs.writeFileSync('docs/qa/rls-matrix-report.md', md.join('\n'))
}

const results = []
writeReports(results, { status: 'running' })

for (const role of roles) {
  const c = await clientForRole(role)
  if (!c || c.skipped) {
    results.push({ role, skipped: c?.skipped || 'missing client' })
    writeReports(results, { status: 'running', lastRole: role })
    console.log(`SKIP ${role}: ${c?.skipped || 'missing client'}`)
    continue
  }
  console.log(`ROLE ${role}`)
  for (const table of tables) {
    for (const op of ops) {
      let ok = false, status = null, error = null
      try {
        if (op === 'select') {
          const r = await withTimeout(c.from(table).select('*').limit(1), REQ_TIMEOUT_MS, `${role} ${table} select`)
          ok = !r.error; error = r.error?.message || null; status = r.status
        } else if (op === 'insert') {
          const r = await withTimeout(c.from(table).insert({}).select().limit(1), REQ_TIMEOUT_MS, `${role} ${table} insert`)
          ok = !r.error; error = r.error?.message || null; status = r.status
        } else if (op === 'update') {
          const r = await withTimeout(c.from(table).update({}).eq('id', '00000000-0000-0000-0000-000000000000').select().limit(1), REQ_TIMEOUT_MS, `${role} ${table} update`)
          ok = !r.error; error = r.error?.message || null; status = r.status
        } else if (op === 'delete') {
          const r = await withTimeout(c.from(table).delete().eq('id', '00000000-0000-0000-0000-000000000000').select().limit(1), REQ_TIMEOUT_MS, `${role} ${table} delete`)
          ok = !r.error; error = r.error?.message || null; status = r.status
        }
      } catch (e) { error = e.message }
      results.push({ role, table, op, ok, status, error })
    }
  }
  writeReports(results, { status: 'running', lastRole: role })
}

writeReports(results, { status: 'complete' })
const failures = results.filter(r => r.error && /timeout/i.test(r.error)).length
console.log(`DONE roles=${roles.length} results=${results.length} timeouts=${failures}`)
console.log('Wrote docs/qa/rls-matrix-report.json and docs/qa/rls-matrix-report.md')
