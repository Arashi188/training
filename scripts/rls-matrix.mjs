/**
 * RLS permission matrix (section 6), hang-resistant.
 * - Runs against STAGING only (aborts if target equals PROD_SUPABASE_REF).
 * - Signs in once per role and reuses session.
 * - Per-request timeout (default 10s) and per-role limit (default 60s).
 * Usage:
 *   node scripts/rls-matrix.mjs
 *   node scripts/rls-matrix.mjs --role finance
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

function getArg(name) {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : null
}

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
if (!url) { console.error('Missing staging Supabase URL in env.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!anon) { console.error('Missing staging anon key.'); process.exit(2) }

const REQ_TIMEOUT_MS = Number(process.env.RLS_REQ_TIMEOUT_MS || 10000)
const ROLE_LIMIT_MS = Number(process.env.RLS_ROLE_LIMIT_MS || 60000)
const tables = [
  'profiles','students','applications','application_checklist','application_events','programmes','units','academic_sessions',
  'grades','attendance_records','student_requests','invoices','payments','ledger_entries','student_holds',
  'announcements','news_posts','messages','site_settings','audit_log','unit_lecturers','registrations',
  'courses','chapters','lessons','lesson_versions'
]
const ops = ['select','insert','update','delete']
const allRoles = [
  'anon',
  'student_linked','student_unlinked','lecturer_assigned','lecturer_unassigned',
  'registrar','admissions','finance','content_editor','super_admin'
]
const onlyRole = getArg('--role')
if (onlyRole && !allRoles.includes(onlyRole)) {
  console.error(`Unknown role: ${onlyRole}. Valid: ${allRoles.join(', ')}`)
  process.exit(2)
}
const roles = onlyRole ? [onlyRole] : allRoles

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

function roleReportPath(role) {
  return path.join('docs', 'qa', `rls-matrix-${role}.json`)
}

function writeRoleReport(role, results, meta = {}) {
  fs.mkdirSync('docs/qa', { recursive: true })
  const payload = {
    generatedAt: new Date().toISOString(),
    environment: url,
    role,
    roleLimitMs: ROLE_LIMIT_MS,
    requestTimeoutMs: REQ_TIMEOUT_MS,
    tables,
    ...meta,
    results,
  }
  fs.writeFileSync(roleReportPath(role), JSON.stringify(payload, null, 2))
}

function writeCombinedReports(allResults, meta = {}) {
  fs.mkdirSync('docs/qa', { recursive: true })
  const payload = { generatedAt: new Date().toISOString(), environment: url, rolesRun: roles, ...meta, results: allResults }
  fs.writeFileSync('docs/qa/rls-matrix-report.json', JSON.stringify(payload, null, 2))
  const md = ['# RLS Matrix Report', '', `Generated: ${payload.generatedAt}`, `Environment: ${url}`, `Roles: ${roles.join(', ')}`, '', '| role | table | op | ok | status | error |', '|---|---|---|---|---|---|']
  for (const r of allResults) md.push(`| ${r.role} | ${r.table||''} | ${r.op||''} | ${r.ok ?? ''} | ${r.status ?? ''} | ${(r.error||r.skipped||'').replace(/\|/g,'/').replace(/\n/g,' ').slice(0,120)} |`)
  fs.writeFileSync('docs/qa/rls-matrix-report.md', md.join('\n'))
}

const allResults = []
let hadTimeout = false

for (const role of roles) {
  const roleResults = []
  const roleStarted = Date.now()
  let roleTimedOut = false
  writeRoleReport(role, roleResults, { status: 'running' })

  const c = await clientForRole(role)
  if (!c || c.skipped) {
    const row = { role, skipped: c?.skipped || 'missing client' }
    roleResults.push(row); allResults.push(row)
    writeRoleReport(role, roleResults, { status: 'skipped', durationMs: Date.now() - roleStarted })
    writeCombinedReports(allResults, { status: 'running', lastRole: role })
    console.log(`SKIP ${role}: ${c?.skipped || 'missing client'}`)
    continue
  }

  console.log(`ROLE ${role}`)
  outer: for (const table of tables) {
    for (const op of ops) {
      if (Date.now() - roleStarted > ROLE_LIMIT_MS) {
        roleTimedOut = true
        hadTimeout = true
        const row = { role, skipped: `role limit exceeded (${ROLE_LIMIT_MS}ms)` }
        roleResults.push(row); allResults.push(row)
        console.log(`TIMEOUT ${role}: role limit exceeded (${ROLE_LIMIT_MS}ms)`)
        break outer
      }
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
      } catch (e) {
        error = e.message
        if (/timeout/i.test(String(e.message || ''))) hadTimeout = true
      }
      const row = { role, table, op, ok, status, error }
      roleResults.push(row); allResults.push(row)
    }
  }

  writeRoleReport(role, roleResults, { status: roleTimedOut ? 'incomplete_timeout' : 'complete', durationMs: Date.now() - roleStarted, resultCount: roleResults.length })
  writeCombinedReports(allResults, { status: 'running', lastRole: role })
  console.log(`DONE_ROLE ${role} results=${roleResults.length} status=${roleTimedOut ? 'incomplete_timeout' : 'complete'} file=${roleReportPath(role)}`)
}

writeCombinedReports(allResults, { status: 'complete', hadTimeout })
const timeouts = allResults.filter(r => r.error && /timeout/i.test(String(r.error))).length
console.log(`DONE roles=${roles.length} results=${allResults.length} timeouts=${timeouts} files=${roles.map(roleReportPath).join(', ')}`)
process.exit(hadTimeout ? 1 : 0)
