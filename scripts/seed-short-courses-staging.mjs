#!/usr/bin/env node
/**
 * Seed/upsert static short courses (src/data/courses.ts) into staging Supabase
 * as server-backed CMS content. Additive/idempotent: matches by external_id/slug.
 *
 * Safety:
 * - Aborts if target equals PROD_SUPABASE_REF when set.
 * - Requires staging URL + anon key and editor credentials (service role not required).
 *
 * Usage:
 *   node scripts/run-with-timeout.mjs --timeout-ms 180000 --log docs/qa/logs/seed-short-courses.log -- node scripts/seed-short-courses-staging.mjs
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
loadEnv('.env.local')

const prodRef = process.env.PROD_SUPABASE_REF || ''
const stagingRef = process.env.STAGING_SUPABASE_REF || process.env.SUPABASE_PROJECT_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const editorEmail = process.env.E2E_CONTENT_EDITOR_EMAIL || process.env.E2E_SUPER_ADMIN_EMAIL
const editorPassword = process.env.E2E_CONTENT_EDITOR_PASSWORD || process.env.E2E_SUPER_ADMIN_PASSWORD

if (!url || !anon) { console.error('Missing staging Supabase URL/anon key in env.'); process.exit(2) }
if (prodRef && (url.includes(prodRef) || stagingRef === prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!editorEmail || !editorPassword) { console.error('Missing editor credentials (E2E_CONTENT_EDITOR_* or E2E_SUPER_ADMIN_*).'); process.exit(2) }

const slugify = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'
const statusOf = (c) => (c.isPublished === false ? 'draft' : 'published')

async function loadStaticCourses() {
  try {
    // Node 22+ with ts/tsx loaders in some envs may fail; try dynamic import of TS via tsx if available
    const mod = await import('../src/data/courses.ts')
    return mod.courses || mod.default || []
  } catch (e) {
    console.error('Could not import src/data/courses.ts directly:', e?.message || e)
    console.error('Fallback: provide a pre-generated JSON array via --json <file>.')
    const idx = process.argv.indexOf('--json')
    if (idx >= 0 && process.argv[idx + 1]) {
      return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), process.argv[idx + 1]), 'utf8'))
    }
    throw e
  }
}

async function upsertCourse(sb, course, actorId) {
  const slug = slugify(course.slug || course.title)
  const base = {
    external_id: course.id,
    slug,
    title: course.title,
    subtitle: course.subtitle ?? null,
    description: course.description ?? null,
    category: course.category ?? null,
    level: course.level ?? null,
    price_ngn: Math.max(0, Math.round(Number(course.priceNGN) || 0)),
    instructor: course.instructor ?? null,
    tags: Array.isArray(course.tags) ? course.tags : [],
    outcomes: Array.isArray(course.outcomes) ? course.outcomes : [],
    status: statusOf(course),
    is_published: statusOf(course) === 'published',
    popularity: Number.isFinite(course.popularity) ? Math.round(course.popularity) : 0,
    voice_enabled: course.voice_enabled !== false,
    updated_by: actorId,
  }

  let existing = null
  {
    const { data } = await sb.from('courses').select('id,external_id,slug,version').eq('external_id', course.id).maybeSingle()
    if (data) existing = data
  }
  if (!existing) {
    const { data } = await sb.from('courses').select('id,external_id,slug,version').eq('slug', slug).maybeSingle()
    if (data) existing = data
  }

  let courseId
  if (existing) {
    const { data, error } = await sb.from('courses').update(base).eq('id', existing.id).select('id').single()
    if (error) throw error
    courseId = data.id
  } else {
    const { data, error } = await sb.from('courses').insert(base).select('id').single()
    if (error) throw error
    courseId = data.id
  }

  // replace chapters/lessons by external_id diff
  const { data: existingChapters, error: chErr } = await sb.from('chapters').select('id,external_id').eq('course_id', courseId)
  if (chErr) throw chErr
  const { data: existingLessons, error: lErr } = await sb.from('lessons').select('id,external_id').eq('course_id', courseId)
  if (lErr) throw lErr

  const payloadChapters = Array.isArray(course.chapters) ? course.chapters : []
  const payloadChapterIds = new Set(payloadChapters.map(c => c.id))
  const payloadLessonIds = new Set(payloadChapters.flatMap(c => (c.lessons || []).map(l => l.id)))

  const lessonsToDelete = (existingLessons || []).filter(l => !payloadLessonIds.has(l.external_id || l.id))
  if (lessonsToDelete.length) {
    const { error } = await sb.from('lessons').delete().in('id', lessonsToDelete.map(l => l.id))
    if (error) throw error
  }
  const chaptersToDelete = (existingChapters || []).filter(c => !payloadChapterIds.has(c.external_id || c.id))
  if (chaptersToDelete.length) {
    const { error } = await sb.from('chapters').delete().in('id', chaptersToDelete.map(c => c.id))
    if (error) throw error
  }

  for (let i = 0; i < payloadChapters.length; i++) {
    const ch = payloadChapters[i]
    const existingCh = (existingChapters || []).find(e => (e.external_id || e.id) === ch.id)
    let chapterId
    if (existingCh) {
      const { data, error } = await sb.from('chapters').update({ title: ch.title, position: i, updated_by: actorId }).eq('id', existingCh.id).select('id').single()
      if (error) throw error
      chapterId = data.id
    } else {
      const { data, error } = await sb.from('chapters').insert({ course_id: courseId, external_id: ch.id, title: ch.title, position: i, updated_by: actorId }).select('id').single()
      if (error) throw error
      chapterId = data.id
    }
    const lessons = Array.isArray(ch.lessons) ? ch.lessons : []
    const { data: refreshedLessons } = await sb.from('lessons').select('id,external_id').eq('course_id', courseId)
    for (let j = 0; j < lessons.length; j++) {
      const l = lessons[j]
      const existingL = (refreshedLessons || []).find(e => (e.external_id || e.id) === l.id)
      const row = {
        course_id: courseId,
        chapter_id: chapterId,
        external_id: l.id,
        title: l.title,
        is_preview: !!l.isPreview,
        blocks: Array.isArray(l.blocks) ? l.blocks : [],
        position: j,
        updated_by: actorId,
      }
      if (existingL) {
        const { error } = await sb.from('lessons').update(row).eq('id', existingL.id)
        if (error) throw error
      } else {
        const { error } = await sb.from('lessons').insert(row)
        if (error) throw error
      }
    }
  }
  return { slug, external_id: course.id }
}

async function main() {
  const courses = await loadStaticCourses()
  if (!Array.isArray(courses) || !courses.length) { console.error('No courses found to seed.'); process.exit(1) }
  const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: signIn, error: signInErr } = await sb.auth.signInWithPassword({ email: editorEmail, password: editorPassword })
  if (signInErr) { console.error('Sign-in failed:', signInErr.message); process.exit(1) }
  const actorId = signIn.user?.id || null
  const results = []
  for (const course of courses) {
    const r = await upsertCourse(sb, course, actorId)
    results.push(r)
    console.log(`SEEDED ${r.external_id} (${r.slug})`)
  }
  console.log(`DONE count=${results.length}`)
}

main().catch((e) => { console.error(e?.stack || e?.message || e); process.exit(1) })
