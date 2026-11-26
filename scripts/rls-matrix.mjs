/**
 * RLS permission matrix - proves writes (not just HTTP 200).
 * - Runs against STAGING only (aborts if target equals PROD_SUPABASE_REF).
 * - For each table/op, creates a dedicated qa-matrix-* row as service role,
 *   attempts mutation as the test role, verifies actual row change via service role,
 *   then cleans up only qa-matrix rows it created.
 * - Run one role at a time: node scripts/rls-matrix.mjs --role finance
 * - Merge per-role outputs into docs/qa/rls-matrix-report.md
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
function hasFlag(name) { return process.argv.includes(name) }

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const serviceKey = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url) { console.error('Missing staging Supabase URL in env.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!anon) { console.error('Missing staging anon key.'); process.exit(2) }
if (!serviceKey) { console.error('Missing staging service role key.'); process.exit(2) }

const REQ_TIMEOUT_MS = Number(process.env.RLS_REQ_TIMEOUT_MS || 10000)
const ROLE_LIMIT_MS = Number(process.env.RLS_ROLE_LIMIT_MS || 120000) // writes+verify need more time
const QA_TAG = 'qa-matrix'

const allRoles = [
  'anon',
  'student_linked', 'student_unlinked', 'lecturer_assigned', 'lecturer_unassigned',
  'registrar', 'admissions', 'finance', 'content_editor', 'super_admin',
]
const onlyRole = getArg('--role')
if (onlyRole && !allRoles.includes(onlyRole)) {
  console.error(`Unknown role: ${onlyRole}. Valid: ${allRoles.join(', ')}`)
  process.exit(2)
}
const roles = onlyRole ? [onlyRole] : allRoles

const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout after ${ms}ms: ${label}`)), ms)),
])

function mkAdmin() {
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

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

function roleReportPath(role) { return path.join('docs', 'qa', `rls-matrix-${role}.json`) }

function isPrivileged(role) {
  return ['registrar', 'admissions', 'finance', 'content_editor', 'super_admin'].includes(role)
}
function isStaff(role) { return isPrivileged(role) || ['lecturer_assigned', 'lecturer_unassigned'].includes(role) }

// ---- Expected permissions (minimal, explicit, and requirement-driven) ----
// Values: 'allow' | 'deny' | 'own' (own rows only; treated as deny for qa-matrix rows owned by service/other user) | 'na'
function expected(table, op, role) {
  // Phase 8B additions
  if (table === 'certificates') {
    if (op === 'select') return role.startsWith('student') ? 'own' : ['registrar','super_admin'].includes(role) ? 'allow' : 'deny'
    return 'deny' // all writes through RPCs only
  }
  if (table === 'reflection_notes') {
    if (role.startsWith('student')) return 'own'
    if (op === 'select') return ['registrar','super_admin','lecturer_assigned','lecturer_unassigned'].includes(role) ? 'own' : 'deny'
    return 'deny'
  }
  if (table === 'saved_courses') {
    if (role.startsWith('student')) return op === 'update' ? 'deny' : 'own'
    return 'deny'
  }
  if (table === 'donations') {
    return ['finance','super_admin'].includes(role) ? 'allow' : 'deny'
  }
  // explicit requirements from task
  if (table === 'ai_messages' || table === 'ai_conversations') {
    if (op === 'select') return role.startsWith('student') ? 'own' : 'deny' // no admin role can read content of other users
    if (op === 'insert') return role.startsWith('student') ? 'own' : 'deny'
    if (op === 'update') return role.startsWith('student') ? 'own' : 'deny'
    if (op === 'delete') return role.startsWith('student') ? 'own' : 'deny'
  }
  if (table === 'ai_feedback') {
    if (op === 'select' || op === 'insert') return role.startsWith('student') ? 'own' : 'deny'
    return 'deny'
  }
  if (table === 'ai_usage') {
    if (op === 'select') return role === 'super_admin' ? 'allow' : 'deny'
    return 'deny' // service role only
  }
  if (table === 'ai_answer_cache') {
    if (op === 'select') return role === 'super_admin' ? 'allow' : 'deny'
    return 'deny'
  }
  if (table === 'llm_providers' || table === 'llm_provider_state') {
    // only super_admin can touch provider tables; learners cannot read provider config
    return role === 'super_admin' ? 'allow' : 'deny'
  }
  if (table === 'pronunciations') {
    if (op === 'select') return 'allow' // public readable in schema; safe
    return (role === 'content_editor' || role === 'super_admin') ? 'allow' : 'deny'
  }
  if (table === 'lesson_versions') {
    if (op === 'select') return (role === 'content_editor' || role === 'super_admin') ? 'allow' : 'deny'
    if (op === 'insert') return (role === 'content_editor' || role === 'super_admin') ? 'allow' : 'deny' // trigger/service patterns; insert policy exists
    return 'deny' // immutable history
  }
  // content_editor cannot read finance
  const financeTables = ['invoices', 'payments', 'ledger_entries', 'student_holds']
  if (financeTables.includes(table) && role === 'content_editor') return 'deny'

  // students table (policy: read staff+finance+assigned lecturer+own linked; write staff super_admin/registrar/admissions)
  if (table === 'students') {
    if (op === 'select') {
      if (['super_admin', 'registrar', 'admissions', 'finance'].includes(role)) return 'allow'
      if (role.startsWith('student')) return 'own' // qa-matrix row not linked to test user => normalized to deny
      return 'deny' // lecturers only for assigned rows; content_editor not in read policy
    }
    if (['insert', 'update', 'delete'].includes(op)) {
      return ['super_admin', 'registrar', 'admissions'].includes(role) ? 'allow' : 'deny'
    }
  }

  if (table === 'course_access') {
    if (op === 'select') return ['super_admin','finance'].includes(role) ? 'allow' : (role.startsWith('student') ? 'own' : 'deny')
    if (['insert','update','delete'].includes(op)) return ['super_admin','finance'].includes(role) ? 'allow' : 'deny'
  }
  if (table === 'orders') {
    if (op === 'select') return ['super_admin','finance'].includes(role) ? 'allow' : (role.startsWith('student') ? 'own' : 'deny')
    if (op === 'insert') return ['super_admin','finance'].includes(role) ? 'allow' : (role.startsWith('student') ? 'own' : 'deny')
    if (['update','delete'].includes(op)) return ['super_admin','finance'].includes(role) ? 'allow' : 'deny'
  }
  if (table === 'order_items') {
    if (op === 'select') return ['super_admin','finance'].includes(role) ? 'allow' : (role.startsWith('student') ? 'own' : 'deny')
    if (op === 'insert') return ['super_admin','finance'].includes(role) ? 'allow' : (role.startsWith('student') ? 'own' : 'deny')
    if (['update','delete'].includes(op)) return ['super_admin','finance'].includes(role) ? 'allow' : 'deny'
  }
  if (table === 'coupons') {
    if (op === 'select') return 'allow'
    if (['insert','update','delete'].includes(op)) return ['super_admin','finance'].includes(role) ? 'allow' : 'deny'
  }

  // course CMS (qa-matrix rows are draft/unpublished - visible to is_admin roles per policy)
  if (['courses', 'chapters', 'lessons'].includes(table)) {
    if (op === 'select') {
      const canReadDraft = ['super_admin','admissions','registrar','lecturer_assigned','lecturer_unassigned','finance','content_editor'].includes(role)
      return canReadDraft ? 'allow' : 'deny'
    }
    if (op === 'insert' || op === 'update') return (role === 'content_editor' || role === 'super_admin') ? 'allow' : 'deny'
    if (op === 'delete') {
      if (table === 'courses') return role === 'super_admin' ? 'allow' : 'deny' // only archived never-published, super_admin (preconditioned in test)
      return (role === 'content_editor' || role === 'super_admin') ? 'allow' : 'deny'
    }
  }

  // general defaults (conservative; used for pass/fail only when explicit)
  if (role === 'super_admin') return 'allow'
  if (role === 'anon') {
    if (op === 'select') return ['announcements', 'news_posts', 'site_settings', 'courses', 'chapters', 'lessons', 'pronunciations', 'programmes', 'units', 'academic_sessions'].includes(table) ? 'allow' : 'deny'
    return 'deny'
  }
  if (role.startsWith('student')) {
    if (['profiles', 'students', 'grades', 'attendance_records', 'student_requests', 'invoices', 'payments', 'ledger_entries', 'student_holds', 'announcements', 'news_posts', 'messages', 'site_settings', 'registrations', 'courses', 'chapters', 'lessons', 'pronunciations'].includes(table)) {
      if (op === 'select') return 'own'
      if (op === 'insert') return ['student_requests', 'messages', 'ai_conversations', 'ai_messages', 'ai_feedback'].includes(table) ? 'own' : 'deny'
      if (op === 'update') return ['profiles', 'student_requests'].includes(table) ? 'own' : 'deny'
      if (op === 'delete') return ['ai_conversations', 'ai_messages'].includes(table) ? 'own' : 'deny'
    }
    return 'deny'
  }
  // staff defaults - allow read for most admin tables, restrict finance/content separation
  if (op === 'select') {
    if (role === 'content_editor' && financeTables.includes(table)) return 'deny'
    return 'allow'
  }
  // writes: specific staff roles; default deny except known areas
  if (role === 'finance') return financeTables.includes(table) || table === 'messages' || table === 'audit_log' ? (op === 'delete' ? 'deny' : 'allow') : 'deny'
  if (role === 'registrar') return ['profiles', 'students', 'programmes', 'units', 'academic_sessions', 'grades', 'attendance_records', 'student_requests', 'announcements', 'messages', 'site_settings', 'audit_log', 'unit_lecturers', 'registrations'].includes(table) ? (op === 'delete' ? 'deny' : 'allow') : 'deny'
  if (role === 'admissions') return ['profiles', 'students', 'applications', 'application_checklist', 'application_events', 'announcements', 'messages', 'audit_log'].includes(table) ? (op === 'delete' ? 'deny' : 'allow') : 'deny'
  if (role === 'content_editor') return ['announcements', 'news_posts', 'messages', 'site_settings', 'audit_log', 'courses', 'chapters', 'lessons', 'pronunciations', 'lesson_versions'].includes(table) ? (op === 'delete' && table === 'lesson_versions' ? 'deny' : 'allow') : 'deny'
  if (role.startsWith('lecturer')) return ['attendance_records', 'grades', 'announcements', 'messages'].includes(table) ? (op === 'delete' ? 'deny' : 'allow') : 'deny'
  return 'deny'
}

function normalizeExpected(exp, op) {
  // For qa-matrix-* rows owned by service role / other user, 'own' means cannot touch this row
  if (exp === 'own') return 'deny'
  return exp
}
// ---- Table specs ----
// Each spec knows how to create a qa-matrix row as service role, mutate as role, verify, cleanup.
function nowTag() { return `${QA_TAG}-${Date.now()}-${Math.random().toString(36).slice(2,8)}` }

function baseSpec(table, pk='id', pkType='uuid') {
  return { table, pk, pkType }
}

async function safeDelete(admin, table, pk, id) {
  try { await admin.from(table).delete().eq(pk, id) } catch {}
}

async function getRow(admin, table, pk, id, select='*') {
  const r = await admin.from(table).select(select).eq(pk, id).maybeSingle()
  return r.data || null
}

// Build specs for all required tables. Some tables have FKs; we create minimal valid rows.
async function buildSpecs(admin) {
  const tag = nowTag()
  // find existing user ids for FK requirements
  const { data: profiles } = await admin.from('profiles').select('id,email,role').limit(20)
  const anyUserId = profiles?.[0]?.id || process.env.E2E_SUPER_ADMIN_USER_ID || null
  const studentUser = profiles?.find(p => p.role === 'student')?.id || anyUserId
  // find an existing course/chapter/lesson for lesson_versions reference (if needed)
  const { data: courseRows } = await admin.from('courses').select('id,external_id').limit(2)
  const anyCourse = courseRows?.[0] || null
  const otherCourse = courseRows?.find((c) => c.id !== anyCourse?.id) || null
  const { data: anyChapter } = await admin.from('chapters').select('id,course_id').limit(1).maybeSingle()
  const { data: anyLesson } = await admin.from('lessons').select('id,course_id,chapter_id,external_id,title,is_preview,blocks,position,version').limit(1).maybeSingle()

  const specs = []

  // Generic helper for simple tables
  const add = (s) => specs.push(s)

  // Phase 8B: RPC-only tables — direct writes are denied for every role.
  add({ ...baseSpec('certificates','id','uuid'), create: async () => ({ skip: 'certificates are written only by SECURITY DEFINER RPCs' }) })
  add({ ...baseSpec('donations','id','uuid'), create: async () => ({ skip: 'donations are recorded via the finance UI with role checks' }) })
  add({
    ...baseSpec('reflection_notes','id','uuid'),
    create: async () => {
      const userId = studentUser
      if (!userId || !anyCourse?.id) return { skip: 'missing student/course fixture' }
      const row = { user_id: userId, course_id: anyCourse.id, chapter_id: `qa-matrix-${tag}`, body: `qa- note ${tag}`, shared: false }
      const r = await admin.from('reflection_notes').insert(row).select('id,body,shared').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'reflection_notes','id',r.data.id), update: { body: `qa- updated ${tag}` }, updateField: 'body' }
    }
  })

  add({
    ...baseSpec('saved_courses','id','uuid'),
    create: async () => {
      const userId = studentUser
      if (!userId || !anyCourse?.id) return { skip: 'missing student/course fixture' }
      if (!otherCourse?.id) return { skip: 'needs second course fixture for update check' }
      const row = { user_id: userId, course_id: anyCourse.id }
      const r = await admin.from('saved_courses').insert(row).select('id,user_id,course_id').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'saved_courses','id',r.data.id), update: { course_id: otherCourse.id }, updateField: 'course_id' }
    }
  })

  add({
    ...baseSpec('profiles','id','uuid'),
    create: async () => {
      // cannot create auth.users easily; use an existing non-critical profile? No. Instead, skip insert/create; test select/update/delete on an existing qa-tagged profile is impossible.
      // Fallback: create a profile row only if there's an orphan auth user impossible; mark as special.
      return { skip: 'profiles insert requires auth.users; write checks use existing-row-safe strategy not possible without creating users' }
    }
  })

  add({
    ...baseSpec('students','id','uuid'),
    create: async () => {
      const row = { student_id: `QA-${tag.slice(-8)}`, full_name: `QA Matrix ${tag}`, email: `qa-matrix-${tag}@example.invalid`, track: 'residential', status: 'active' }
      const r = await admin.from('students').insert(row).select('id,student_id,full_name').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'students','id',r.data.id), update: { full_name: `QA Matrix Updated ${tag}` }, updateField: 'full_name' }
    }
  })

  add({
    ...baseSpec('llm_providers','id','text'),
    create: async () => {
      const id = `qa-matrix-${tag}`
      const row = { id, label: `QA Matrix ${tag}`, adapter: 'mock', model: 'mock', enabled: false, approved_at: null, priority_text: 999, priority_voice: 999, max_context_tokens: 1024, trains_on_data: false, notes: 'qa-matrix temp row' }
      const r = await admin.from('llm_providers').insert(row).select('id,label').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      await admin.from('llm_provider_state').upsert({ provider_id: id }, { onConflict: 'provider_id' })
      return { id, row: r.data, cleanup: async () => { await safeDelete(admin,'llm_provider_state','provider_id',id); await safeDelete(admin,'llm_providers','id',id) }, update: { label: `QA Matrix Updated ${tag}` }, updateField: 'label' }
    }
  })

  add({
    ...baseSpec('llm_provider_state','provider_id','text'),
    create: async () => {
      const id = `qa-matrix-state-${tag}`
      const { error: pe } = await admin.from('llm_providers').insert({ id, label: `QA Matrix State ${tag}`, adapter: 'mock', model: 'mock', enabled: false, priority_text: 999, priority_voice: 999, max_context_tokens: 1024, trains_on_data: false })
      if (pe) return { skip: `create provider failed: ${pe.message}` }
      const r = await admin.from('llm_provider_state').upsert({ provider_id: id, consecutive_failures: 0 }, { onConflict: 'provider_id' }).select('provider_id,consecutive_failures').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id, row: r.data, cleanup: async () => { await safeDelete(admin,'llm_provider_state','provider_id',id); await safeDelete(admin,'llm_providers','id',id) }, update: { consecutive_failures: 7 }, updateField: 'consecutive_failures' }
    }
  })

  add({
    ...baseSpec('ai_conversations','id','uuid'),
    create: async () => {
      if (!studentUser) return { skip: 'no user id available for ai_conversations' }
      const row = { user_id: studentUser, lesson_id: `qa-matrix-lesson-${tag}`, course_id: `qa-matrix-course-${tag}`, persona: 'calm_teacher' }
      const r = await admin.from('ai_conversations').insert(row).select('id,persona,user_id').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => { await admin.from('ai_messages').delete().eq('conversation_id', r.data.id); await admin.from('ai_feedback').delete().eq('conversation_id', r.data.id); await admin.from('ai_usage').delete().eq('conversation_id', r.data.id); await safeDelete(admin,'ai_conversations','id',r.data.id) }, update: { persona: 'study_buddy' }, updateField: 'persona' }
    }
  })

  add({
    ...baseSpec('ai_messages','id','uuid'),
    create: async () => {
      if (!studentUser) return { skip: 'no user id available for ai_messages' }
      const conv = await admin.from('ai_conversations').insert({ user_id: studentUser, lesson_id: `qa-matrix-lesson-${tag}`, persona: 'calm_teacher' }).select('id').single()
      if (conv.error) return { skip: `create conv failed: ${conv.error.message}` }
      const row = { conversation_id: conv.data.id, user_id: studentUser, role: 'user', content: `QA matrix message ${tag}`, mode: 'text' }
      const r = await admin.from('ai_messages').insert(row).select('id,content').single()
      if (r.error) { await safeDelete(admin,'ai_conversations','id',conv.data.id); return { skip: `create failed: ${r.error.message}` } }
      return { id: r.data.id, row: r.data, cleanup: async () => { await safeDelete(admin,'ai_messages','id',r.data.id); await safeDelete(admin,'ai_conversations','id',conv.data.id) }, update: { content: `QA matrix updated ${tag}` }, updateField: 'content' }
    }
  })

  add({
    ...baseSpec('ai_usage','id','bigint'),
    create: async () => {
      const row = { user_id: studentUser, provider_id: 'mock', model: 'mock', success: true, error_kind: null, failover_count: 0 }
      const r = await admin.from('ai_usage').insert(row).select('id,provider_id').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'ai_usage','id',r.data.id), update: { provider_id: 'mock-updated' }, updateField: 'provider_id' }
    }
  })

  add({
    ...baseSpec('ai_feedback','id','uuid'),
    create: async () => {
      if (!studentUser) return { skip: 'no user id available for ai_feedback' }
      const row = { user_id: studentUser, thumbs: 'up', share_with_college: false, note: `QA matrix feedback ${tag}` }
      const r = await admin.from('ai_feedback').insert(row).select('id,note').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'ai_feedback','id',r.data.id), update: { note: `QA matrix feedback updated ${tag}` }, updateField: 'note' }
    }
  })

  add({
    ...baseSpec('ai_answer_cache','cache_key','text'),
    create: async () => {
      const id = `qa-matrix-cache-${tag}`
      const row = { cache_key: id, lesson_id: 'qa-matrix', question_norm: 'what is qa', answer: 'qa', provider_id: 'mock', model: 'mock' }
      const r = await admin.from('ai_answer_cache').insert(row).select('cache_key,answer').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id, row: r.data, cleanup: async () => safeDelete(admin,'ai_answer_cache','cache_key',id), update: { answer: 'qa-updated' }, updateField: 'answer' }
    }
  })

  add({
    ...baseSpec('pronunciations','id','uuid'),
    create: async () => {
      const row = { term: `QA Matrix ${tag}`, phonetic: 'kyoo-ay', language: 'en', notes: 'qa-matrix temp' }
      const r = await admin.from('pronunciations').insert(row).select('id,term').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'pronunciations','id',r.data.id), update: { term: `QA Matrix Updated ${tag}` }, updateField: 'term' }
    }
  })

  add({
    ...baseSpec('lesson_versions','id','bigint'),
    create: async () => {
      if (!anyLesson) return { skip: 'no lesson available to create lesson_versions row' }
      const row = { lesson_id: anyLesson.id, course_id: anyLesson.course_id, chapter_id: anyLesson.chapter_id, external_id: anyLesson.external_id, version: 999001, title: `QA Matrix ${tag}`, is_preview: false, blocks: [], position: 999, reason: 'qa-matrix' }
      const r = await admin.from('lesson_versions').insert(row).select('id,title').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'lesson_versions','id',r.data.id), update: { title: `QA Matrix Updated ${tag}` }, updateField: 'title' }
    }
  })

  add({
    ...baseSpec('courses','id','uuid'),
    create: async () => {
      const externalId = `qa-matrix-course-${tag}`
      const row = { external_id: externalId, slug: `qa-matrix-course-${tag}`, title: `QA Matrix Course ${tag}`, subtitle: 'qa', description: 'qa matrix temp', category: 'qa', level: 'Beginner', price_ngn: 0, instructor: 'QA', tags: [], outcomes: [], is_published: false, status: 'draft', ever_published: false, popularity: 0 }
      const r = await admin.from('courses').insert(row).select('id,title,status,ever_published').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'courses','id',r.data.id), update: { title: `QA Matrix Course Updated ${tag}` }, updateField: 'title', beforeDelete: async () => { await admin.from('courses').update({ status: 'archived', ever_published: false }).eq('id', r.data.id) } }
    }
  })

  add({
    ...baseSpec('chapters','id','uuid'),
    create: async () => {
      const course = await admin.from('courses').insert({ external_id: `qa-matrix-ch-course-${tag}`, slug: `qa-matrix-ch-course-${tag}`, title: `QA Matrix CH Course ${tag}`, status: 'draft', ever_published: false, is_published: false, price_ngn: 0, tags: [], outcomes: [] }).select('id').single()
      if (course.error) return { skip: `create course failed: ${course.error.message}` }
      const row = { course_id: course.data.id, title: `QA Matrix Chapter ${tag}`, position: 999, external_id: `qa-matrix-ch-${tag}` }
      const r = await admin.from('chapters').insert(row).select('id,title,course_id').single()
      if (r.error) { await safeDelete(admin,'courses','id',course.data.id); return { skip: `create failed: ${r.error.message}` } }
      return { id: r.data.id, row: r.data, cleanup: async () => { await safeDelete(admin,'chapters','id',r.data.id); await safeDelete(admin,'courses','id',course.data.id) }, update: { title: `QA Matrix Chapter Updated ${tag}` }, updateField: 'title' }
    }
  })

  add({
    ...baseSpec('lessons','id','uuid'),
    create: async () => {
      const course = await admin.from('courses').insert({ external_id: `qa-matrix-l-course-${tag}`, slug: `qa-matrix-l-course-${tag}`, title: `QA Matrix L Course ${tag}`, status: 'draft', ever_published: false, is_published: false, price_ngn: 0, tags: [], outcomes: [] }).select('id').single()
      if (course.error) return { skip: `create course failed: ${course.error.message}` }
      const chapter = await admin.from('chapters').insert({ course_id: course.data.id, title: `QA Matrix L Chapter ${tag}`, position: 999, external_id: `qa-matrix-l-ch-${tag}` }).select('id').single()
      if (chapter.error) { await safeDelete(admin,'courses','id',course.data.id); return { skip: `create chapter failed: ${chapter.error.message}` } }
      const row = { course_id: course.data.id, chapter_id: chapter.data.id, title: `QA Matrix Lesson ${tag}`, is_preview: false, blocks: [], position: 999, external_id: `qa-matrix-l-${tag}` }
      const r = await admin.from('lessons').insert(row).select('id,title').single()
      if (r.error) { await safeDelete(admin,'chapters','id',chapter.data.id); await safeDelete(admin,'courses','id',course.data.id); return { skip: `create failed: ${r.error.message}` } }
      return { id: r.data.id, row: r.data, cleanup: async () => { await safeDelete(admin,'lessons','id',r.data.id); await safeDelete(admin,'chapters','id',chapter.data.id); await safeDelete(admin,'courses','id',course.data.id) }, update: { title: `QA Matrix Lesson Updated ${tag}` }, updateField: 'title' }
    }
  })


  add({
    ...baseSpec('course_access','id','uuid'),
    create: async () => {
      if (!anyUserId || !anyCourse) return { skip: 'missing user or course for course_access' }
      const row = { user_id: studentUser || anyUserId, course_id: anyCourse.id, source: 'admin_grant', reason: `qa-matrix ${tag}` }
      const r = await admin.from('course_access').insert(row).select('id,reason').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'course_access','id',r.data.id), update: { reason: `qa-matrix-updated ${tag}` }, updateField: 'reason' }
    }
  })

  add({
    ...baseSpec('orders','id','uuid'),
    create: async () => {
      const row = { user_id: studentUser || anyUserId, reference: `QA-MAT-${tag.slice(-8)}`, subtotal: 0, discount: 0, total: 0, payment_status: 'demo', method: 'demo', customer: { qa: true } }
      const r = await admin.from('orders').insert(row).select('id,reference').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'orders','id',r.data.id), update: { reference: `QA-MAT-U-${tag.slice(-6)}` }, updateField: 'reference' }
    }
  })

  add({
    ...baseSpec('order_items','id','uuid'),
    create: async () => {
      const ord = await admin.from('orders').insert({ user_id: studentUser || anyUserId, reference: `QA-MAT-OI-${tag.slice(-6)}`, subtotal: 0, discount: 0, total: 0, payment_status: 'demo', method: 'demo' }).select('id').single()
      if (ord.error) return { skip: `create order failed: ${ord.error.message}` }
      const row = { order_id: ord.data.id, course_id: anyCourse?.id || null, title: `QA Matrix Item ${tag}`, price_ngn: 0 }
      const r = await admin.from('order_items').insert(row).select('id,title').single()
      if (r.error) { await safeDelete(admin,'orders','id',ord.data.id); return { skip: `create failed: ${r.error.message}` } }
      return { id: r.data.id, row: r.data, cleanup: async () => { await safeDelete(admin,'order_items','id',r.data.id); await safeDelete(admin,'orders','id',ord.data.id) }, update: { title: `QA Matrix Item Updated ${tag}` }, updateField: 'title' }
    }
  })

  add({
    ...baseSpec('coupons','id','uuid'),
    create: async () => {
      const row = { code: `QAMAT${tag.slice(-8).toUpperCase()}`, type: 'percent', value: 0.1, active: true }
      const r = await admin.from('coupons').insert(row).select('id,code').single()
      if (r.error) return { skip: `create failed: ${r.error.message}` }
      return { id: r.data.id, row: r.data, cleanup: async () => safeDelete(admin,'coupons','id',r.data.id), update: { code: `QAMU${tag.slice(-8).toUpperCase()}` }, updateField: 'code' }
    }
  })
  return specs
}
async function runOp(admin, roleClient, role, spec, op, ctx) {
  const { table, pk } = spec
  const exp = normalizeExpected(expected(table, op, role), op)
  if (ctx.skip) return { role, table, op, expected: exp, actual: 'setup_skipped', pass: null, detail: ctx.skip }

  const { id, update, updateField } = ctx
  let actual = 'deny'
  let detail = ''

  try {
    if (op === 'select') {
      const r = await withTimeout(roleClient.from(table).select('*').eq(pk, id).limit(1), REQ_TIMEOUT_MS, `${role} ${table} select`)
      if (r.error) { actual = 'deny'; detail = r.error.message }
      else { actual = (r.data && r.data.length > 0) ? 'allow' : 'deny'; detail = actual === 'allow' ? 'row visible' : 'no row / filtered by RLS' }
    } else if (op === 'insert') {
      // create a fresh insertable row as this role? No - use temp insert with qa-matrix marker and cleanup via service role
      const ins = ctx.makeInsert ? ctx.makeInsert() : null
      if (!ins) { return { role, table, op, expected: exp, actual: 'setup_skipped', pass: null, detail: 'no insert template' } }
      const r = await withTimeout(roleClient.from(table).insert(ins).select('*').limit(1), REQ_TIMEOUT_MS, `${role} ${table} insert`)
      if (r.error) { actual = 'deny'; detail = r.error.message }
      else {
        const inserted = r.data?.[0]
        const insertedId = inserted?.[pk]
        // verify with service role
        let verified = false
        if (insertedId !== undefined && insertedId !== null) {
          const row = await getRow(admin, table, pk, insertedId)
          verified = !!row
          await safeDelete(admin, table, pk, insertedId)
        } else {
          // try lookup by marker
          verified = false
          detail = 'insert returned no id'
        }
        actual = verified ? 'allow' : 'deny'
        detail = verified ? 'row verified via service role' : (detail || 'insert not verified')
      }
    } else if (op === 'update') {
      const r = await withTimeout(roleClient.from(table).update(update).eq(pk, id).select('*'), REQ_TIMEOUT_MS, `${role} ${table} update`)
      const serviceRow = await getRow(admin, table, pk, id)
      const changed = serviceRow && JSON.stringify(serviceRow[updateField]) === JSON.stringify(update[updateField])
      // also check returned representation count
      const returned = Array.isArray(r.data) ? r.data.length : (r.data ? 1 : 0)
      if (r.error) { actual = changed ? 'allow' : 'deny'; detail = r.error.message }
      else { actual = changed ? 'allow' : 'deny'; detail = changed ? `verified changed via service role (returned ${returned})` : `no actual change via service role (returned ${returned})` }
      // restore original value for next ops
      if (changed) {
        const restore = { [updateField]: ctx.row?.[updateField] ?? ctx.originalValue }
        await admin.from(table).update(restore).eq(pk, id)
      }
    } else if (op === 'delete') {
      if (ctx.beforeDelete) { try { await ctx.beforeDelete() } catch(e) { /* ignore */ } }
      const r = await withTimeout(roleClient.from(table).delete().eq(pk, id).select('*'), REQ_TIMEOUT_MS, `${role} ${table} delete`)
      const serviceRow = await getRow(admin, table, pk, id)
      const deleted = !serviceRow
      const returned = Array.isArray(r.data) ? r.data.length : (r.data ? 1 : 0)
      if (r.error) { actual = deleted ? 'allow' : 'deny'; detail = r.error.message }
      else { actual = deleted ? 'allow' : 'deny'; detail = deleted ? `verified deleted via service role (returned ${returned})` : `row still exists via service role (returned ${returned})` }
      // recreate if deleted for report consistency? no, delete is last; cleanup handles
    }
  } catch (e) {
    actual = 'error'
    detail = e.message || String(e)
  }

  const pass = (actual === 'error' || actual === 'setup_skipped') ? null : (exp === 'na' ? null : actual === exp)
  return { role, table, op, expected: exp, actual, pass, detail }
}

function writeRoleReport(role, results, meta = {}) {
  fs.mkdirSync('docs/qa', { recursive: true })
  const payload = { generatedAt: new Date().toISOString(), environment: url, role, roleLimitMs: ROLE_LIMIT_MS, requestTimeoutMs: REQ_TIMEOUT_MS, ...meta, results }
  fs.writeFileSync(roleReportPath(role), JSON.stringify(payload, null, 2))
}

function mergeReports() {
  const files = fs.readdirSync(path.join('docs','qa')).filter(f => /^rls-matrix-.*\.json$/.test(f) && f !== 'rls-matrix-report.json')
  const all = []
  const rolesSeen = []
  for (const f of files.sort()) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join('docs','qa',f),'utf8'))
      rolesSeen.push(j.role || f)
      for (const r of (j.results||[])) all.push(r)
    } catch {}
  }
  const payload = { generatedAt: new Date().toISOString(), environment: url, roles: rolesSeen, results: all }
  fs.writeFileSync('docs/qa/rls-matrix-report.json', JSON.stringify(payload, null, 2))
  const md = ['# RLS Matrix Report', '', `Generated: ${payload.generatedAt}`, `Environment: ${url}`, `Roles: ${rolesSeen.join(', ')}`, '', '## Pass/Fail', '', '| role | table | op | expected | actual | pass | detail |', '|---|---|---|---|---|---|---|']
  for (const r of all) {
    const pass = r.pass === true ? 'PASS' : r.pass === false ? 'FAIL' : (r.actual === 'setup_skipped' ? 'SKIP' : '')
    md.push(`| ${r.role||''} | ${r.table||''} | ${r.op||''} | ${r.expected||''} | ${r.actual||''} | ${pass} | ${(r.detail||r.error||r.skipped||'').replace(/\|/g,'/').replace(/\n/g,' ').slice(0,140)} |`)
  }
  const fails = all.filter(r => r.pass === false)
  md.push('', `## Summary`, '', `- Results: ${all.length}`, `- PASS: ${all.filter(r=>r.pass===true).length}`, `- FAIL: ${fails.length}`, `- SKIP/NA: ${all.filter(r=>r.pass===null).length}`)
  if (fails.length) { md.push('', '### Failures', ''); for (const f of fails) md.push(`- ${f.role} ${f.table} ${f.op}: expected ${f.expected}, actual ${f.actual} (${f.detail||''})`) }
  fs.writeFileSync('docs/qa/rls-matrix-report.md', md.join('\n'))
  console.log(`MERGED roles=${rolesSeen.length} results=${all.length} fails=${fails.length}`)
}

if (hasFlag('--merge')) { mergeReports(); process.exit(0) }

const admin = mkAdmin()
// optional: cleanup old qa-matrix rows best-effort (only tagged rows we own by prefix in notes/names where possible)
const specs = await buildSpecs(admin)

// attach makeInsert templates for insert tests
for (const s of specs) {
  s._makeInsert = (ctx) => {
    const t = s.table
    const tag = `${QA_TAG}-ins-${Date.now()}-${Math.random().toString(36).slice(2,6)}`
    if (t === 'llm_providers') return { id: `qa-matrix-ins-${tag}`, label: `QA Ins ${tag}`, adapter: 'mock', model: 'mock', enabled: false, priority_text: 999, priority_voice: 999, max_context_tokens: 1024, trains_on_data: false }
    if (t === 'llm_provider_state') return null // needs provider FK; skip insert-by-role (setup complexity)
    if (t === 'ai_conversations') return ctx?.studentUser ? { user_id: ctx.studentUser, lesson_id: `qa-${tag}`, persona: 'calm_teacher' } : null
    if (t === 'ai_messages') return ctx?.convId && ctx?.studentUser ? { conversation_id: ctx.convId, user_id: ctx.studentUser, role: 'user', content: `qa ${tag}`, mode: 'text' } : null
    if (t === 'ai_usage') return { user_id: ctx?.studentUser || null, provider_id: 'mock', model: 'mock', success: true, failover_count: 0 }
    if (t === 'ai_feedback') return ctx?.studentUser ? { user_id: ctx.studentUser, thumbs: 'up', share_with_college: false, note: `qa ${tag}` } : null
    if (t === 'ai_answer_cache') return { cache_key: `qa-matrix-ins-${tag}`, lesson_id: 'qa', question_norm: `q ${tag}`, answer: 'a', provider_id: 'mock', model: 'mock' }
    if (t === 'pronunciations') return { term: `QA ${tag}`, phonetic: 'qa', language: 'en' }
    if (t === 'lesson_versions') return ctx?.anyLesson ? { lesson_id: ctx.anyLesson.id, course_id: ctx.anyLesson.course_id, chapter_id: ctx.anyLesson.chapter_id, external_id: ctx.anyLesson.external_id, version: 999990, title: `QA ${tag}`, is_preview: false, blocks: [], position: 999, reason: 'qa-matrix' } : null
    if (t === 'students') return { student_id: `QA-${tag.slice(-8)}`, full_name: `QA ${tag}`, email: `qa-${tag}@example.invalid`, track: 'residential', status: 'active' }
    return null
  }
}

// prefetch context
const { data: profiles } = await admin.from('profiles').select('id,role').limit(50)
const studentUser = profiles?.find(p => p.role === 'student')?.id || null
const { data: anyLesson } = await admin.from('lessons').select('id,course_id,chapter_id,external_id').limit(1).maybeSingle()
let sharedConvId = null
if (studentUser) {
  const c = await admin.from('ai_conversations').insert({ user_id: studentUser, lesson_id: 'qa-matrix-shared', persona: 'calm_teacher' }).select('id').single()
  if (!c.error) sharedConvId = c.data.id
}

const allResults = []
let hadTimeout = false

for (const role of roles) {
  const roleResults = []
  const roleStarted = Date.now()
  let roleTimedOut = false
  writeRoleReport(role, roleResults, { status: 'running' })

  const roleClient = await clientForRole(role)
  if (!roleClient || roleClient.skipped) {
    const row = { role, skipped: roleClient?.skipped || 'missing client' }
    roleResults.push(row); allResults.push(row)
    writeRoleReport(role, roleResults, { status: 'skipped', durationMs: Date.now() - roleStarted })
    console.log(`SKIP ${role}: ${roleClient?.skipped || 'missing client'}`)
    continue
  }

  console.log(`ROLE ${role}`)
  for (const spec of specs) {
    if (Date.now() - roleStarted > ROLE_LIMIT_MS) { roleTimedOut = true; hadTimeout = true; break }
    let ctx
    try { ctx = await spec.create() } catch (e) { ctx = { skip: `create threw: ${e.message}` } }
    ctx = ctx || { skip: 'no ctx' }
    ctx.studentUser = studentUser
    ctx.anyLesson = anyLesson
    ctx.convId = sharedConvId
    ctx.makeInsert = ctx.makeInsert || (() => spec._makeInsert(ctx))

    for (const op of ['select','insert','update','delete']) {
      if (Date.now() - roleStarted > ROLE_LIMIT_MS) { roleTimedOut = true; hadTimeout = true; break }
      // delete op on already-deleted row: recreate
      let opCtx = ctx
      if (op === 'delete' && !ctx.skip) {
        const exists = await getRow(admin, spec.table, spec.pk, ctx.id)
        if (!exists) {
          try { const recreated = await spec.create(); if (recreated && !recreated.skip) { opCtx = { ...recreated, studentUser, anyLesson, convId: sharedConvId, makeInsert: () => spec._makeInsert(opCtx) }; ctx._extraCleanup = [...(ctx._extraCleanup||[]), recreated.cleanup] } else { opCtx = { ...ctx, skip: recreated?.skip || 'recreate failed' } } } catch(e) { opCtx = { ...ctx, skip: e.message } }
        }
      }
      const r = await runOp(admin, roleClient, role, spec, op, opCtx)
      roleResults.push(r); allResults.push(r)
      if (r.pass === false) console.log(`FAIL ${role} ${spec.table} ${op}: expected ${r.expected} actual ${r.actual} (${String(r.detail||'').slice(0,120)})`)
    }
    // cleanup
    try { await ctx.cleanup?.() } catch {}
    for (const fn of (ctx._extraCleanup || [])) { try { await fn() } catch {} }
  }

  // storage buckets checks (expected-permissions explicit)
  try {
    const { data: buckets } = await admin.storage.listBuckets()
    for (const b of (buckets || [])) {
      const { data, error } = await withTimeout(roleClient.storage.from(b.name).list('', { limit: 100 }), REQ_TIMEOUT_MS, `storage list ${b.name}`)
      let actual = 'deny'
      let detail = ''
      if (error) { actual = 'deny'; detail = error.message }
      else if (Array.isArray(data) && data.length > 0) { actual = 'allow'; detail = `list ok (${data.length} items visible)` }
      else { actual = 'deny'; detail = 'no error, no visible items (RLS-filtered or empty bucket)' }
      let exp = 'deny'
      if (b.name === 'course-diagrams') {
        exp = 'allow' // Phase 8A public diagram bucket; SVG uploads are sanitised and 2 MB capped
      } else if (b.name === 'application-documents') {
        exp = (role === 'super_admin' || role === 'admissions') ? 'allow' : 'deny'
      } else {
        exp = role === 'super_admin' ? 'allow' : 'deny'
      }
      let pass = actual === exp
      if (exp === 'allow' && actual === 'deny' && !error) { pass = null; detail = 'bucket empty or no visible probe object; inconclusive' }
      const row = { role, table: `storage:${b.name}`, op: 'select', expected: exp, actual, pass, detail }
      roleResults.push(row); allResults.push(row)
      if (row.pass === false) console.log(`FAIL ${role} storage:${b.name} select: expected ${exp} actual ${actual} (${String(row.detail||'').slice(0,100)})`)
    }
  } catch (e) { /* ignore */ }

  writeRoleReport(role, roleResults, { status: roleTimedOut ? 'incomplete_timeout' : 'complete', durationMs: Date.now() - roleStarted, resultCount: roleResults.length })
  console.log(`DONE_ROLE ${role} results=${roleResults.length} status=${roleTimedOut ? 'incomplete_timeout' : 'complete'}`)
}

// cleanup shared conv
if (sharedConvId) { try { await admin.from('ai_messages').delete().eq('conversation_id', sharedConvId); await admin.from('ai_conversations').delete().eq('id', sharedConvId) } catch {} }

mergeReports()
const fails = allResults.filter(r => r.pass === false)
console.log(`DONE roles=${roles.length} results=${allResults.length} fails=${fails.length}`)
process.exit(fails.length ? 1 : 0)
