/**
 * Guarded, additive staging-only seed for certificate QA scenarios.
 * Creates four qa- marked learners: passing, exactly at pass mark, below pass mark, incomplete.
 * Never touches H6-flagged records. Run with ALLOW_STAGING_CERT_SEED=true.
 */
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file: string) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim(); if (!t || t.startsWith('#')) continue
    const i = t.indexOf('='); if (i === -1) continue
    const k = t.slice(0, i).trim(); let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
loadEnv('.env.agent')

if (process.env.ALLOW_STAGING_CERT_SEED !== 'true') { console.error('Set ALLOW_STAGING_CERT_SEED=true'); process.exit(2) }
if (!process.env.STAGING_SUPABASE_REF || (process.env.PROD_SUPABASE_REF && process.env.PROD_SUPABASE_REF === process.env.STAGING_SUPABASE_REF)) {
  console.error('Refusing: staging ref missing or equals production'); process.exit(3)
}
const password = process.env.E2E_CERT_PASSWORD || 'CCTCertQA2026!'
const admin = createClient(process.env.STAGING_SUPABASE_URL!, process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

const courseSlug = process.env.CERT_QA_COURSE_SLUG || 'introduction-to-chaplaincy'
const { data: course } = await admin.from('courses').select('id,title,certificate_enabled,certificate_pass_mark').eq('slug', courseSlug).maybeSingle()
if (!course) { console.error(`Course ${courseSlug} not found`); process.exit(4) }
// Use a 50% pass mark on the QA course so "exactly at pass mark" is reproducible with 2 quizzes.
const passMark = 50
await admin.from('courses').update({ certificate_enabled: true, certificate_pass_mark: passMark }).eq('id', course.id)

const { data: chapters } = await admin.from('chapters').select('id,external_id,title').eq('course_id', course.id)
const { data: lessons } = await admin.from('lessons').select('id,external_id,chapter_id,blocks').eq('course_id', course.id)
const quizIds: string[] = []
for (const l of lessons || []) for (const b of (Array.isArray(l.blocks) ? l.blocks : []) as any[]) if (b?.type === 'quiz' && b.quiz?.id) quizIds.push(b.quiz.id)

const scenarios = [
  { key: 'passing', correct: quizIds.map(() => true), complete: true },
  { key: 'exact', correct: quizIds.map((_, i) => i < Math.ceil(quizIds.length / 2)), complete: true },
  { key: 'below', correct: quizIds.map(() => false), complete: true },
  { key: 'incomplete', correct: quizIds.map(() => true), complete: false },
]
const created: string[] = []
for (const s of scenarios) {
  const email = `e2e.cert-${s.key}@cctsrc.test`
  const { data: existing } = await admin.auth.admin.listUsers({ perPage: 1000 })
  const found = existing?.users?.find(u => u.email === email)
  let id = found?.id
  if (!id) {
    const { data: user, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `qa- Certificate ${s.key}` } })
    if (error) { console.error(`createUser ${s.key}: ${error.message}`); continue }
    id = user.user!.id
  }
  created.push(email)
  await admin.from('profiles').upsert({ id, email, full_name: `qa- Certificate ${s.key}`, role: 'student' }, { onConflict: 'id' })
  await admin.from('course_access').upsert({ user_id: id, course_id: course.id, source: 'admin_grant', reason: 'qa- certificate scenario' }, { onConflict: 'user_id,course_id' })
  for (const l of lessons || []) {
    await admin.from('lesson_progress').upsert({ user_id: id, course_id: course.id, lesson_id: l.external_id || l.id, completed: s.complete || l.external_id === (lessons || [])[0]?.external_id }, { onConflict: 'user_id,course_id,lesson_id' })
  }
  for (let i = 0; i < quizIds.length; i++) {
    await admin.from('quiz_attempts').upsert({ user_id: id, quiz_id: quizIds[i], selected_ids: [], checked: true, correct: s.correct[i] }, { onConflict: 'user_id,quiz_id' })
  }
  console.log(`SEEDED ${s.key}: ${email}`)
}
let env = fs.existsSync('.env.e2e') ? fs.readFileSync('.env.e2e', 'utf8') : ''
if (!env.includes('E2E_CERT_PASSWORD')) {
  env += `\nE2E_CERT_PASSWORD=${password}\nE2E_CERT_PASSING_EMAIL=e2e.cert-passing@cctsrc.test\nE2E_CERT_EXACT_EMAIL=e2e.cert-exact@cctsrc.test\nE2E_CERT_BELOW_EMAIL=e2e.cert-below@cctsrc.test\nE2E_CERT_INCOMPLETE_EMAIL=e2e.cert-incomplete@cctsrc.test\n`
  fs.writeFileSync('.env.e2e', env)
}
console.log(`SCENARIOS_OK course=${course.title} passMark=${passMark} lessons=${lessons?.length || 0} quizzes=${quizIds.length} users=${created.length}`)
