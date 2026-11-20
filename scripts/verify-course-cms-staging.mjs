#!/usr/bin/env node
/**
 * API-level staging verification for server-backed short-course CMS.
 * Checks (with test accounts): editor can create/save draft, student/anon cannot
 * read draft by slug, editor can publish, student/anon can read published catalog
 * entry and preview lessons (RLS), then cleans up only the test course created here.
 *
 * Safety: targets staging only (aborts if PROD_SUPABASE_REF matches). Does not
 * modify seeded courses or any H6-suspect records.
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
for (const f of ['.env.agent', '.env.e2e', '.env.local']) loadEnv(f)

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const editorEmail = process.env.E2E_CONTENT_EDITOR_EMAIL || process.env.E2E_SUPER_ADMIN_EMAIL
const editorPassword = process.env.E2E_CONTENT_EDITOR_PASSWORD || process.env.E2E_SUPER_ADMIN_PASSWORD
const studentEmail = process.env.E2E_STUDENT_LINKED_EMAIL || process.env.E2E_STUDENT_UNLINKED_EMAIL
const studentPassword = process.env.E2E_STUDENT_LINKED_PASSWORD || process.env.E2E_STUDENT_UNLINKED_PASSWORD

if (!url || !anon) { console.error('Missing staging Supabase URL/anon key.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!editorEmail || !editorPassword) { console.error('Missing editor credentials.'); process.exit(2) }
if (!studentEmail || !studentPassword) { console.error('Missing student credentials.'); process.exit(2) }

const now = Date.now()
const testId = `qa-cms-verify-${now}`
const testSlug = `qa-cms-verify-${now}`
const stamp = new Date().toISOString()

const results = []
const ok = (name, detail = '') => { results.push({ name, ok: true, detail }); console.log(`PASS ${name}${detail ? ' - ' + detail : ''}`) }
const fail = (name, detail = '') => { results.push({ name, ok: false, detail }); console.error(`FAIL ${name}${detail ? ' - ' + detail : ''}`) }

async function main() {
  const anonClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const editor = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const student = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })

  const eIn = await editor.auth.signInWithPassword({ email: editorEmail, password: editorPassword })
  if (eIn.error) { fail('editor_sign_in', eIn.error.message); return summarize(1) }
  const sIn = await student.auth.signInWithPassword({ email: studentEmail, password: studentPassword })
  if (sIn.error) { fail('student_sign_in', sIn.error.message); return summarize(1) }
  ok('sign_in', 'editor and student sessions established')

  // Create draft course as editor
  const courseRow = {
    external_id: testId,
    slug: testSlug,
    title: `QA CMS Verify ${stamp}`,
    subtitle: 'Temporary verification draft',
    description: 'Temporary API-level verification record; safe to remove.',
    category: 'Theological Studies',
    level: 'Beginner',
    price_ngn: 0,
    instructor: 'QA',
    tags: ['qa'],
    outcomes: ['Verify CMS RLS'],
    status: 'draft',
    is_published: false,
    popularity: 0,
    voice_enabled: true,
    updated_by: eIn.data.user?.id || null,
  }
  const ins = await editor.from('courses').insert(courseRow).select('id,slug,status').single()
  if (ins.error || !ins.data) { fail('editor_create_draft', ins.error?.message || 'no data'); return summarize(1) }
  const courseDbId = ins.data.id
  ok('editor_create_draft', `course id ${courseDbId}`)

  const ch = await editor.from('chapters').insert({ course_id: courseDbId, external_id: `${testId}-ch1`, title: 'Chapter 1', position: 0, updated_by: eIn.data.user?.id || null }).select('id').single()
  if (ch.error || !ch.data) { fail('editor_create_chapter', ch.error?.message || 'no data'); return cleanup(editor, courseDbId, 1) }
  const lesson = await editor.from('lessons').insert({
    course_id: courseDbId,
    chapter_id: ch.data.id,
    external_id: `${testId}-l1`,
    title: 'Preview lesson',
    is_preview: true,
    blocks: [{ type: 'paragraph', text: 'Hello verification.' }],
    position: 0,
    updated_by: eIn.data.user?.id || null,
  }).select('id').single()
  if (lesson.error) { fail('editor_create_lesson', lesson.error.message); return cleanup(editor, courseDbId, 1) }
  ok('editor_create_content', 'chapter + preview lesson created')

  // Draft must be invisible to anon and student
  const anonDraft = await anonClient.from('courses').select('id,slug,status').eq('slug', testSlug).maybeSingle()
  if (anonDraft.error) fail('anon_draft_hidden', `query error: ${anonDraft.error.message}`)
  else if (anonDraft.data) fail('anon_draft_hidden', 'anon can read draft course')
  else ok('anon_draft_hidden')

  const studentDraft = await student.from('courses').select('id,slug,status').eq('slug', testSlug).maybeSingle()
  if (studentDraft.error) fail('student_draft_hidden', `query error: ${studentDraft.error.message}`)
  else if (studentDraft.data) fail('student_draft_hidden', 'student can read draft course')
  else ok('student_draft_hidden')

  // Editor can read draft
  const editorDraft = await editor.from('courses').select('id,slug,status').eq('slug', testSlug).maybeSingle()
  if (editorDraft.error || !editorDraft.data) fail('editor_reads_draft', editorDraft.error?.message || 'not found')
  else ok('editor_reads_draft', `status=${editorDraft.data.status}`)

  // Publish
  const pub = await editor.from('courses').update({ status: 'published', is_published: true, updated_by: eIn.data.user?.id || null }).eq('id', courseDbId).select('id,status,is_published').single()
  if (pub.error || pub.data?.status !== 'published') { fail('editor_publish', pub.error?.message || JSON.stringify(pub.data)); return cleanup(editor, courseDbId, 1) }
  ok('editor_publish')

  // Published must be visible to student and anon (catalog row)
  const studentPub = await student.from('courses').select('id,slug,status').eq('slug', testSlug).maybeSingle()
  if (studentPub.error || !studentPub.data) fail('student_sees_published', studentPub.error?.message || 'not found')
  else ok('student_sees_published')

  const anonPub = await anonClient.from('courses').select('id,slug,status').eq('slug', testSlug).maybeSingle()
  if (anonPub.error || !anonPub.data) fail('anon_sees_published_catalog', anonPub.error?.message || 'not found')
  else ok('anon_sees_published_catalog')

  // Preview lesson visibility for anon/student (published + is_preview)
  const studentLesson = await student.from('lessons').select('id,external_id,is_preview').eq('course_id', courseDbId)
  if (studentLesson.error) fail('student_sees_preview_lesson', studentLesson.error.message)
  else if ((studentLesson.data || []).some(l => l.is_preview)) ok('student_sees_preview_lesson', `visible=${(studentLesson.data||[]).length}`)
  else fail('student_sees_preview_lesson', `no preview lessons visible (rows=${(studentLesson.data||[]).length})`)

  const anonLesson = await anonClient.from('lessons').select('id,external_id,is_preview').eq('course_id', courseDbId)
  if (anonLesson.error) fail('anon_sees_preview_lesson', anonLesson.error.message)
  else if ((anonLesson.data || []).some(l => l.is_preview)) ok('anon_sees_preview_lesson', `visible=${(anonLesson.data||[]).length}`)
  else fail('anon_sees_preview_lesson', `no preview lessons visible (rows=${(anonLesson.data||[]).length})`)

  return cleanup(editor, courseDbId, results.some(r => !r.ok) ? 1 : 0)
}

async function cleanup(editor, courseDbId, code) {
  // Cleanup only the temporary test course created by this script.
  const { error } = await editor.from('courses').delete().eq('id', courseDbId)
  if (error) fail('cleanup_test_course', error.message)
  else ok('cleanup_test_course', 'removed temporary verification course')
  return summarize(code || (results.some(r => !r.ok) ? 1 : 0))
}

function summarize(code) {
  const payload = { at: new Date().toISOString(), url: url.replace(/^(https?:\/\/[^.]+).*/, '$1…'), results }
  fs.mkdirSync('docs/qa/logs', { recursive: true })
  fs.writeFileSync('docs/qa/logs/verify-course-cms-staging.json', JSON.stringify(payload, null, 2))
  const failed = results.filter(r => !r.ok).length
  console.log(`SUMMARY total=${results.length} failed=${failed}`)
  process.exit(code || (failed ? 1 : 0))
}

main().catch((e) => { console.error(e?.stack || e?.message || e); process.exit(1) })
