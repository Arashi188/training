import { supabase } from '../supabase/client'
import type { Course } from '../../types'
import { courses as staticCourses } from '../../data/courses'
import { catalogCourses, publishedCourses as publishedFromOverlay, readCustomCourses, readCourseEdits } from '../admin/courseCms'
import { logAudit } from '../admin/store'
import {
  type CourseWithServerMeta,
  type DbChapterRow,
  type DbCourseRow,
  type DbLessonRow,
  courseStatus,
  coursesFromLocalStoreSnapshot,
  fromDbCourse,
  isPubliclyVisibleCourse,
  slugifyCourse,
  stripServerMeta,
  toDbChapters,
  toDbCourse,
  toDbLessons,
  validateCourseForSave,
} from '../courses/mapping'

export type CourseSaveInput = Course & { expectedVersion?: number | null; _server?: { dbId?: string; dbVersion?: number } }

export class CourseConflictError extends Error {
  constructor(message = 'This course was updated by someone else. Reload the latest version, then reapply your changes.') {
    super(message)
    this.name = 'CourseConflictError'
  }
}

function ensureSupabase() {
  if (!supabase) throw new Error('Supabase is not configured')
  return supabase
}

function sortByPosition<T extends { position?: number | null; id?: string; external_id?: string | null }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.external_id || a.id || '').localeCompare(String(b.external_id || b.id || '')))
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return null
  try {
    const { data } = await supabase.auth.getUser()
    return data.user?.id ?? null
  } catch {
    return null
  }
}

async function fetchChaptersByCourseIds(courseIds: string[]): Promise<DbChapterRow[]> {
  if (!courseIds.length) return []
  const sb = ensureSupabase()
  const { data, error } = await sb.from('chapters').select('id,course_id,external_id,title,position,updated_at,updated_by').in('course_id', courseIds)
  if (error) throw error
  return (data || []) as DbChapterRow[]
}

async function fetchLessonsByCourseIds(courseIds: string[]): Promise<DbLessonRow[]> {
  if (!courseIds.length) return []
  const sb = ensureSupabase()
  const { data, error } = await sb.from('lessons').select('id,course_id,chapter_id,external_id,title,is_preview,blocks,position,updated_at,updated_by,version').in('course_id', courseIds)
  if (error) throw error
  return (data || []) as DbLessonRow[]
}

function assembleCourses(rows: DbCourseRow[], chapters: DbChapterRow[], lessons: DbLessonRow[]): CourseWithServerMeta[] {
  const chaptersByCourse = new Map<string, DbChapterRow[]>()
  for (const c of chapters) {
    const arr = chaptersByCourse.get(c.course_id) || []
    arr.push(c)
    chaptersByCourse.set(c.course_id, arr)
  }
  const lessonsByCourse = new Map<string, DbLessonRow[]>()
  for (const l of lessons) {
    const arr = lessonsByCourse.get(l.course_id) || []
    arr.push(l)
    lessonsByCourse.set(l.course_id, arr)
  }
  return rows.map(r => fromDbCourse(r, sortByPosition(chaptersByCourse.get(r.id) || []), sortByPosition(lessonsByCourse.get(r.id) || [])))
}

const COURSE_SELECT = 'id,external_id,slug,title,subtitle,description,category,level,price_ngn,is_paid,price_amount,currency,instructor,tags,outcomes,objectives,prerequisites,estimated_hours,certificate_enabled,certificate_pass_mark,credential_type,is_published,status,popularity,voice_enabled,created_at,updated_at,updated_by,version,ever_published'

function allowStaticFallback(): boolean {
  return !!import.meta.env.DEV || import.meta.env.VITE_ALLOW_STATIC_FALLBACK === 'true'
}

export class CourseDataSourceError extends Error {
  constructor(message = 'Could not load courses from the server. Please try again.') {
    super(message)
    this.name = 'CourseDataSourceError'
  }
}

export async function listServerCourses(opts?: { publishedOnly?: boolean; withContent?: boolean }): Promise<CourseWithServerMeta[]> {
  const sb = ensureSupabase()
  let q = sb.from('courses').select(COURSE_SELECT).order('updated_at', { ascending: false, nullsFirst: false }).order('slug', { ascending: true })
  if (opts?.publishedOnly) q = q.eq('status', 'published')
  const { data, error } = await q
  if (error) throw error
  const rows = ((data || []) as DbCourseRow[]).filter(r => (opts?.publishedOnly ? r.status === 'published' : true))
  if (!rows.length) return []
  if (opts?.withContent === false) {
    return assembleCourses(rows, [], [])
  }
  const ids = rows.map(r => r.id)
  const [chapters, lessons] = await Promise.all([fetchChaptersByCourseIds(ids), fetchLessonsByCourseIds(ids)])
  return assembleCourses(rows, chapters, lessons)
}

export async function getServerCourseBySlug(slug: string): Promise<CourseWithServerMeta | null> {
  const sb = ensureSupabase()
  const { data, error } = await sb.from('courses').select(COURSE_SELECT).eq('slug', slug).maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as DbCourseRow
  const [chapters, lessons] = await Promise.all([fetchChaptersByCourseIds([row.id]), fetchLessonsByCourseIds([row.id])])
  return assembleCourses([row], chapters, lessons)[0] || null
}

export async function getServerCourseByExternalId(externalId: string): Promise<CourseWithServerMeta | null> {
  const sb = ensureSupabase()
  const { data, error } = await sb.from('courses').select(COURSE_SELECT).eq('external_id', externalId).maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as DbCourseRow
  const [chapters, lessons] = await Promise.all([fetchChaptersByCourseIds([row.id]), fetchLessonsByCourseIds([row.id])])
  return assembleCourses([row], chapters, lessons)[0] || null
}

export async function checkSlugAvailable(slug: string, excludeExternalId?: string | null): Promise<boolean> {
  const sb = ensureSupabase()
  const normalized = slugifyCourse(slug)
  try {
    const { data, error } = await sb.rpc('is_course_slug_available', { p_slug: normalized, p_exclude_external_id: excludeExternalId || null })
    if (!error) return !!data
  } catch {
    // fall through to direct query
  }
  let q = sb.from('courses').select('id,external_id').ilike('slug', normalized)
  const { data, error } = await q
  if (error) throw error
  const rows = (data || []) as Array<{ id: string; external_id: string | null }>
  return !rows.some(r => (excludeExternalId ? r.external_id !== excludeExternalId : true))
}

/**
 * Replace chapters/lessons for a course to match payload (diff by external_id).
 * Hard-deleting removed lesson/chapter rows is allowed for content sync; DB preserves
 * lesson_versions history via ON DELETE SET NULL (migration 008). Snapshot triggers
 * capture create/update states.
 */
async function replaceCourseStructure(courseDbId: string, course: Course, actorId: string | null): Promise<void> {
  const sb = ensureSupabase()
  const [existingChaptersRaw, existingLessonsRaw] = await Promise.all([
    fetchChaptersByCourseIds([courseDbId]),
    fetchLessonsByCourseIds([courseDbId]),
  ])
  const existingChapters = existingChaptersRaw.filter(c => c.course_id === courseDbId)
  const existingLessons = existingLessonsRaw.filter(l => l.course_id === courseDbId)

  const payloadChapters = course.chapters || []
  const payloadChapterIds = new Set(payloadChapters.map(c => c.id))
  const payloadLessonIds = new Set(payloadChapters.flatMap(c => (c.lessons || []).map(l => l.id)))

  const chaptersToDelete = existingChapters.filter(c => !payloadChapterIds.has(c.external_id || c.id))
  const lessonsToDelete = existingLessons.filter(l => !payloadLessonIds.has(l.external_id || l.id))

  // Delete removed lessons/chapters (history kept in lesson_versions by FK SET NULL)
  if (lessonsToDelete.length) {
    const { error } = await sb.from('lessons').delete().in('id', lessonsToDelete.map(l => l.id))
    if (error) throw error
  }
  if (chaptersToDelete.length) {
    const { error } = await sb.from('chapters').delete().in('id', chaptersToDelete.map(c => c.id))
    if (error) throw error
  }

  // Upsert chapters by (course_id, external_id)
  const chapterPayload = toDbChapters(courseDbId, payloadChapters, actorId)
  for (const ch of chapterPayload) {
    const existing = existingChapters.find(e => (e.external_id || e.id) === ch.external_id)
    if (existing) {
      const { error } = await sb.from('chapters').update({ title: ch.title, position: ch.position, updated_by: actorId }).eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await sb.from('chapters').insert(ch)
      if (error) throw error
    }
  }

  // Refresh chapter id map
  const refreshedChapters = (await fetchChaptersByCourseIds([courseDbId])).filter(c => c.course_id === courseDbId)
  const chapterDbIdByExternal = new Map<string, string>()
  for (const c of refreshedChapters) {
    const key = c.external_id || c.id
    if (key) chapterDbIdByExternal.set(key, c.id)
  }

  // Upsert lessons by (course_id, external_id)
  const lessonPayload = toDbLessons(courseDbId, chapterDbIdByExternal, payloadChapters, actorId)
  const refreshedLessonsBefore = (await fetchLessonsByCourseIds([courseDbId])).filter(l => l.course_id === courseDbId)
  for (const l of lessonPayload) {
    const existing = refreshedLessonsBefore.find(e => (e.external_id || e.id) === l.external_id)
    if (existing) {
      const { error } = await sb.from('lessons').update({
        chapter_id: l.chapter_id,
        title: l.title,
        is_preview: l.is_preview,
        blocks: l.blocks,
        position: l.position,
        updated_by: actorId,
      }).eq('id', existing.id)
      if (error) throw error
    } else {
      const { error } = await sb.from('lessons').insert(l)
      if (error) throw error
    }
  }
}

export async function saveServerCourse(input: CourseSaveInput, actorLabel = 'admin'): Promise<CourseWithServerMeta> {
  const sb = ensureSupabase()
  const actorId = await currentUserId()
  const course: Course = { ...stripServerMeta(input as any), slug: slugifyCourse(input.slug || input.title) }
  const errs = validateCourseForSave(course)
  if (errs.length) throw new Error(errs[0])

  const slugOk = await checkSlugAvailable(course.slug, course.id)
  if (!slugOk) throw new Error('That slug is already in use. Choose a different slug.')

  // Resolve existing row by external_id, then slug
  let existing: DbCourseRow | null = null
  {
    const { data } = await sb.from('courses').select(COURSE_SELECT).eq('external_id', course.id).maybeSingle()
    if (data) existing = data as DbCourseRow
  }
  if (!existing) {
    const { data } = await sb.from('courses').select(COURSE_SELECT).eq('slug', course.slug).maybeSingle()
    if (data) existing = data as DbCourseRow
  }

  const payload = toDbCourse(course, actorId)
  let courseDbId: string
  let expectedVersion = input.expectedVersion ?? input._server?.dbVersion ?? existing?.version ?? null

  if (existing) {
    // Optimistic locking: if caller provided an expected version, enforce it
    if (expectedVersion != null && Number(existing.version || 1) !== Number(expectedVersion)) {
      throw new CourseConflictError()
    }
    let uq = sb.from('courses').update(payload).eq('id', existing.id)
    // extra guard when expectedVersion provided
    if (expectedVersion != null) uq = uq.eq('version', Number(expectedVersion))
    const { data, error } = await uq.select(COURSE_SELECT).maybeSingle()
    if (error) throw error
    if (!data) {
      // if guarded update matched nothing, treat as conflict
      throw new CourseConflictError()
    }
    courseDbId = (data as DbCourseRow).id
    expectedVersion = (data as any).version
  } else {
    const { data, error } = await sb.from('courses').insert(payload).select(COURSE_SELECT).single()
    if (error) {
      if ((error as any).code === '23505') throw new Error('That slug or course ID is already in use.')
      throw error
    }
    courseDbId = (data as DbCourseRow).id
  }

  await replaceCourseStructure(courseDbId, course, actorId)

  const saved = await getServerCourseByExternalId(course.id) || await getServerCourseBySlug(course.slug)
  if (!saved) throw new Error('Course saved but could not be reloaded.')
  logAudit(actorLabel, existing ? 'course.cms_save' : 'course.cms_create', 'course', course.id, `${course.title} (${saved._server?.dbStatus || courseStatus(course)}) v${saved._server?.dbVersion || 1}`)
  return saved
}

export async function setServerCourseStatus(
  course: CourseWithServerMeta | Course,
  status: 'draft' | 'published' | 'archived',
  actorLabel = 'admin',
): Promise<CourseWithServerMeta> {
  const sb = ensureSupabase()
  const actorId = await currentUserId()
  const externalId = course.id
  const dbId = (course as CourseWithServerMeta)._server?.dbId
  const patch: Record<string, any> = { status, is_published: status === 'published', updated_by: actorId }
  if (status === 'published') patch.ever_published = true
  let q = sb.from('courses').update(patch).select(COURSE_SELECT)
  if (dbId) q = q.eq('id', dbId)
  else q = q.eq('external_id', externalId)
  const { data, error } = await q.maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Course not found.')
  const saved = await getServerCourseByExternalId(externalId) || await getServerCourseBySlug(course.slug)
  if (!saved) throw new Error('Course status updated but could not be reloaded.')
  const action =
    status === 'published' ? 'course.publish'
      : status === 'archived' ? 'course.archive'
        : (course as any)?._server?.dbStatus === 'archived' ? 'course.restore' : 'course.unpublish'
  logAudit(actorLabel, action, 'course', externalId, `${course.title} → ${status}`)
  return saved
}

export async function archiveServerCourse(course: CourseWithServerMeta | Course, actorLabel = 'admin'): Promise<CourseWithServerMeta> {
  return setServerCourseStatus(course, 'archived', actorLabel)
}

export async function restoreServerCourse(course: CourseWithServerMeta | Course, actorLabel = 'admin'): Promise<CourseWithServerMeta> {
  // Restore as draft; editor can publish explicitly.
  return setServerCourseStatus(course, 'draft', actorLabel)
}

export async function permanentlyDeleteServerCourse(course: CourseWithServerMeta | Course, actorLabel = 'admin'): Promise<void> {
  const sb = ensureSupabase()
  const externalId = course.id
  const dbId = (course as CourseWithServerMeta)._server?.dbId
  const actorId = await currentUserId()

  // Enforce: super_admin only, archived, never-published
  let role: string | null = null
  if (actorId) {
    const { data } = await sb.from('profiles').select('role').eq('id', actorId).maybeSingle()
    role = (data as any)?.role ?? null
  }
  if (role !== 'super_admin') {
    throw new Error('Only a super admin can permanently delete a course.')
  }
  const status = (course as any)?._server?.dbStatus ?? courseStatus(course as any)
  const everPublished = !!(course as any)?._server?.everPublished
  if (status !== 'archived' || everPublished) {
    throw new Error('Permanent deletion is allowed only for archived, never-published courses.')
  }

  let q = sb.from('courses').delete()
  if (dbId) q = q.eq('id', dbId)
  else q = q.eq('external_id', externalId)
  const { error } = await q
  if (error) {
    if ((error as any)?.code === '42501' || /permission|policy/i.test(String(error.message || ''))) {
      throw new Error('Permanent deletion is allowed only for archived, never-published courses by a super admin.')
    }
    throw error
  }
  logAudit(actorLabel, 'course.delete_permanent', 'course', externalId, `${course.title} (permanent, archived never-published)`)
}

/** Backward-compatible alias (now archive-only in server mode callers should prefer archive). */
export async function deleteServerCourse(course: CourseWithServerMeta | Course, actorLabel = 'admin'): Promise<CourseWithServerMeta> {
  return archiveServerCourse(course, actorLabel)
}

/** Public catalog source: server (published, with content) when configured. */
export async function fetchPublicCatalogCourses(): Promise<Course[]> {
  if (supabase) {
    try {
      const rows = await listServerCourses({ publishedOnly: true, withContent: true })
      return rows.filter(isPubliclyVisibleCourse).map(stripServerMeta)
    } catch (e) {
      if (!allowStaticFallback()) {
        throw new CourseDataSourceError('Could not load the course catalog from the server. Please try again.')
      }
      // dev/offline explicit fallback
    }
  }
  return publishedFromOverlay(staticCourses)
}

/** Catalog for readers/admin-like contexts: server rows visible by RLS (published for learners, more for editors). */
export async function fetchCatalogCoursesForReader(): Promise<Course[]> {
  if (supabase) {
    try {
      const rows = await listServerCourses({ withContent: true })
      return rows.map(stripServerMeta)
    } catch {
      if (!allowStaticFallback()) {
        throw new CourseDataSourceError('Could not load courses from the server. Please try again.')
      }
    }
  }
  return catalogCourses(staticCourses)
}

export async function fetchCourseBySlug(slug: string): Promise<Course | null> {
  if (supabase) {
    try {
      const row = await getServerCourseBySlug(slug)
      return row ? stripServerMeta(row) : null
    } catch {
      if (!allowStaticFallback()) {
        throw new CourseDataSourceError('Could not load this course from the server. Please try again.')
      }
    }
  }
  const local = catalogCourses(staticCourses)
  return local.find(c => c.slug === slug) || null
}

/** Local browser-store migration payload for courses (custom/edits over static). */
export function buildLocalCourseMigrationPayload(): Course[] {
  return coursesFromLocalStoreSnapshot({
    baseCourses: staticCourses,
    customCourses: readCustomCourses(),
    courseEdits: readCourseEdits(),
  })
}
