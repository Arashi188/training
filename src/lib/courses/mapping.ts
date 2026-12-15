import type { Block, Chapter, Course, Lesson } from '../../types'
import { normalizeCredentialType } from '../../types'

export type DbCourseRow = {
  id: string
  external_id: string | null
  slug: string
  title: string
  subtitle: string | null
  description: string | null
  category: string | null
  level: string | null
  price_ngn: number | null
  /** Authoritative pricing columns (migration 021). Undefined ⇒ Free. */
  is_paid?: boolean | null
  price_amount?: number | null
  currency?: string | null
  instructor: string | null
  tags: string[] | null
  outcomes: string[] | null
  objectives?: string[] | null
  prerequisites?: string[] | null
  estimated_hours?: number | null
  certificate_enabled?: boolean | null
  certificate_pass_mark?: number | null
  credential_type?: string | null
  is_published: boolean | null
  status?: string | null
  popularity: number | null
  voice_enabled?: boolean | null
  created_at?: string | null
  updated_at?: string | null
  updated_by?: string | null
  version?: number | null
  ever_published?: boolean | null
}

export type DbChapterRow = {
  id: string
  course_id: string
  external_id: string | null
  title: string
  position: number | null
  updated_at?: string | null
  updated_by?: string | null
}

export type DbLessonRow = {
  id: string
  course_id: string
  chapter_id: string
  external_id: string | null
  title: string
  is_preview: boolean | null
  blocks: unknown
  position: number | null
  updated_at?: string | null
  updated_by?: string | null
  version?: number | null
}

export type ServerCourseMeta = {
  dbId: string
  dbVersion: number
  dbUpdatedAt: string | null
  dbStatus: 'draft' | 'published' | 'archived'
  everPublished?: boolean
}

export type CourseWithServerMeta = Course & {
  _server?: ServerCourseMeta
}

export const COURSE_CATEGORIES = [
  'Comparative Interfaith Ethics',
  'Christianity',
  'Islam',
  'Judaism',
  'Hinduism',
  'Buddhism',
  'Sikhism',
  'African Traditional Religions',
  'Indigenous Traditions',
  'Comparative Studies',
  'Biblical Studies',
  'Pastoral Studies',
  'Theological Studies',
  'Christian Education',
  'Mission Studies',
  'Religious Studies',
  'Church History',
  'Islamic Education',
  'African/Yoruba Traditional Education',
] as const

const CATEGORIES = new Set<string>([
  ...COURSE_CATEGORIES,
  'Programming', 'Business', 'Design', 'Productivity',
])

export const COURSE_LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const
const LEVELS = new Set<string>(COURSE_LEVELS)

/** Sensible syllabus defaults used when a course has not been edited yet. */
export function courseMetadataDefaults(course: Pick<Course, 'outcomes' | 'objectives' | 'prerequisites' | 'estimatedHours'>) {
  const objectives = Array.isArray(course.objectives) && course.objectives.length
    ? course.objectives
    : (Array.isArray(course.outcomes) && course.outcomes.length ? course.outcomes : [
        'Read each chapter carefully and note the key ideas.',
        'Complete the end-of-chapter knowledge check.',
        'Reflect on how the material applies in your own context.',
      ])
  const prerequisites = Array.isArray(course.prerequisites) && course.prerequisites.length
    ? course.prerequisites
    : ['Basic literacy and access to a web browser.']
  const estimatedHours = Number.isFinite(Number(course.estimatedHours)) && Number(course.estimatedHours) > 0
    ? Number(course.estimatedHours)
    : 2
  return { objectives, prerequisites, estimatedHours }
}

export function slugifyCourse(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'
}

export function courseStatus(course: Pick<Course, 'isPublished'> | { status?: string | null; is_published?: boolean | null }): 'draft' | 'published' | 'archived' {
  const any = course as any
  if (any.status === 'published' || any.status === 'draft' || any.status === 'archived') return any.status
  const published = 'isPublished' in any ? any.isPublished !== false : !!any.is_published
  return published ? 'published' : 'draft'
}

export function toDbCourse(course: Course, actorId?: string | null): Record<string, unknown> {
  const status = courseStatus(course)
  return {
    external_id: course.id,
    slug: slugifyCourse(course.slug || course.title),
    title: course.title,
    subtitle: course.subtitle ?? null,
    description: course.description ?? null,
    category: course.category ?? null,
    level: course.level ?? null,
    is_paid: course.isPaid === true,
    price_amount: course.isPaid === true ? Math.max(0, Number(course.priceAmount) || 0) : 0,
    currency: course.currency === 'USD' ? 'USD' : 'NGN',
    // Legacy column kept in sync for NGN paid courses only; never authoritative.
    price_ngn: course.isPaid === true && (course.currency ?? 'NGN') === 'NGN'
      ? Math.round(Math.max(0, Number(course.priceAmount) || 0))
      : 0,
    instructor: course.instructor ?? null,
    tags: Array.isArray(course.tags) ? course.tags : [],
    outcomes: Array.isArray(course.outcomes) ? course.outcomes : [],
    objectives: Array.isArray(course.objectives) ? course.objectives : [],
    prerequisites: Array.isArray(course.prerequisites) ? course.prerequisites : [],
    estimated_hours: Number.isFinite(course.estimatedHours) ? Math.max(0, Number(course.estimatedHours)) : null,
    certificate_enabled: course.certificateEnabled === true,
    certificate_pass_mark: Math.min(100, Math.max(0, Number(course.certificatePassMark ?? 80) || 80)),
    credential_type: normalizeCredentialType(course.credentialType),
    is_published: status === 'published',
    status,
    popularity: Number.isFinite(course.popularity) ? Math.round(course.popularity) : 0,
    voice_enabled: course.voice_enabled !== false,
    updated_by: actorId ?? null,
  }
}

export function toDbChapters(courseDbId: string, chapters: Chapter[], actorId?: string | null): Array<Record<string, unknown>> {
  return (chapters || []).map((ch, i) => ({
    course_id: courseDbId,
    external_id: ch.id,
    title: ch.title,
    position: i,
    updated_by: actorId ?? null,
  }))
}

export function toDbLessons(courseDbId: string, chapterIdByExternal: Map<string, string>, chapters: Chapter[], actorId?: string | null): Array<Record<string, unknown>> {
  const rows: Array<Record<string, unknown>> = []
  for (const ch of chapters || []) {
    const chapterDbId = chapterIdByExternal.get(ch.id)
    if (!chapterDbId) continue
    ;(ch.lessons || []).forEach((l, i) => {
      rows.push({
        course_id: courseDbId,
        chapter_id: chapterDbId,
        external_id: l.id,
        title: l.title,
        is_preview: !!l.isPreview,
        blocks: Array.isArray(l.blocks) ? l.blocks : [],
        position: i,
        updated_by: actorId ?? null,
      })
    })
  }
  return rows
}

function normalizeBlocks(blocks: unknown): Block[] {
  if (!Array.isArray(blocks)) return []
  return blocks.filter((b): b is Block => !!b && typeof b === 'object' && typeof (b as any).type === 'string')
}

export function fromDbCourse(
  row: DbCourseRow,
  chapters: DbChapterRow[],
  lessons: DbLessonRow[],
): CourseWithServerMeta {
  const lessonsByChapterId = new Map<string, DbLessonRow[]>()
  for (const l of lessons) {
    const arr = lessonsByChapterId.get(l.chapter_id) || []
    arr.push(l)
    lessonsByChapterId.set(l.chapter_id, arr)
  }
  for (const arr of lessonsByChapterId.values()) {
    arr.sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.external_id || a.id).localeCompare(String(b.external_id || b.id)))
  }
  const sortedChapters = [...chapters].sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.external_id || a.id).localeCompare(String(b.external_id || b.id)))

  const mappedChapters: Chapter[] = sortedChapters.map((ch) => {
    const ls = lessonsByChapterId.get(ch.id) || []
    const mappedLessons: Lesson[] = ls.map((l) => ({
      id: l.external_id || l.id,
      title: l.title,
      isPreview: !!l.is_preview,
      blocks: normalizeBlocks(l.blocks),
    }))
    return { id: ch.external_id || ch.id, title: ch.title, lessons: mappedLessons }
  })

  const status = courseStatus(row)
  const fallback = courseMetadataDefaults({ outcomes: Array.isArray(row.outcomes) ? row.outcomes : [], objectives: row.objectives || [], prerequisites: row.prerequisites || [], estimatedHours: Number(row.estimated_hours) })
  return {
    id: row.external_id || row.slug || row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle || '',
    description: row.description || '',
    category: (CATEGORIES.has(String(row.category || '')) ? row.category : 'Theological Studies') as Course['category'],
    level: (LEVELS.has(String(row.level || '')) ? row.level : 'Beginner') as Course['level'],
    priceNGN: Math.max(0, Number(row.price_ngn || 0)),
    isPaid: row.is_paid === true,
    priceAmount: Math.max(0, Number(row.price_amount || 0)),
    currency: row.currency === 'USD' ? 'USD' : 'NGN',
    instructor: row.instructor || 'CCTSRC Faculty',
    tags: Array.isArray(row.tags) ? row.tags : [],
    outcomes: Array.isArray(row.outcomes) ? row.outcomes : [],
    objectives: fallback.objectives,
    prerequisites: fallback.prerequisites,
    estimatedHours: fallback.estimatedHours,
    certificateEnabled: row.certificate_enabled === true,
    certificatePassMark: Number.isFinite(Number(row.certificate_pass_mark)) ? Number(row.certificate_pass_mark) : 70,
    credentialType: normalizeCredentialType(row.credential_type),
    chapters: mappedChapters,
    createdAt: row.created_at || new Date().toISOString(),
    popularity: Number(row.popularity || 0),
    isPublished: status === 'published',
    voice_enabled: row.voice_enabled !== false,
    _server: {
      dbId: row.id,
      dbVersion: Number(row.version || 1),
      dbUpdatedAt: row.updated_at || null,
      dbStatus: status,
      everPublished: !!row.ever_published,
    },
  } as CourseWithServerMeta
}

export function isPubliclyVisibleCourse(course: CourseWithServerMeta | Course): boolean {
  const status = (course as any)?._server?.dbStatus ?? courseStatus(course as any)
  return status === 'published' && course.isPublished !== false
}

export function validateCourseForSave(course: Course): string[] {
  const errs: string[] = []
  if (!String(course.title || '').trim()) errs.push('Course title is required.')
  if (!String(course.slug || '').trim()) errs.push('Course slug is required.')
  if (!Array.isArray(course.chapters) || course.chapters.length === 0) errs.push('Add at least one chapter.')
  const seenChapterIds = new Set<string>()
  const seenLessonIds = new Set<string>()
  ;(course.chapters || []).forEach((ch, ci) => {
    const chId = String(ch.id || '').trim()
    if (!chId) errs.push(`Chapter ${ci + 1} needs an id.`)
    else if (seenChapterIds.has(chId)) errs.push(`Duplicate chapter id "${chId}".`)
    else seenChapterIds.add(chId)
    if (!String(ch.title || '').trim()) errs.push(`Chapter ${ci + 1} needs a title.`)
    if (!Array.isArray(ch.lessons) || ch.lessons.length === 0) errs.push(`Chapter ${ci + 1} needs at least one lesson.`)
    ;(ch.lessons || []).forEach((l, li) => {
      const lId = String(l.id || '').trim()
      if (!lId) errs.push(`Chapter ${ci + 1}, lesson ${li + 1} needs an id.`)
      else if (seenLessonIds.has(lId)) errs.push(`Duplicate lesson id "${lId}".`)
      else seenLessonIds.add(lId)
      if (!String(l.title || '').trim()) errs.push(`Chapter ${ci + 1}, lesson ${li + 1} needs a title.`)
      if (!Array.isArray(l.blocks) || l.blocks.length === 0) errs.push(`Chapter ${ci + 1}, lesson ${li + 1} needs at least one block.`)
      ;(l.blocks || []).forEach((b: any, bi) => {
        if (b?.type === 'quiz') {
          const q = b.quiz || {}
          if (!String(q.question || '').trim()) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1}, block ${bi + 1} needs a question.`)
          if (!Array.isArray(q.options) || q.options.length < 2) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1} needs at least 2 options.`)
          if (!Array.isArray(q.correctIds) || q.correctIds.length === 0) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1} needs a correct answer.`)
        }
        if (b?.type === 'diagram') {
          if (!String(b.caption || '').trim() && !b.imageUrl) errs.push(`Diagram in chapter ${ci + 1}, lesson ${li + 1}, block ${bi + 1} needs a caption or an image.`)
          if (!String(b.alt || '').trim()) errs.push(`Diagram in chapter ${ci + 1}, lesson ${li + 1}, block ${bi + 1} needs alt text.`)
          if (!b.template && !b.imageUrl) errs.push(`Diagram in chapter ${ci + 1}, lesson ${li + 1}, block ${bi + 1} needs a template or an image.`)
          if (b.imageUrl && !/^https?:\/\//i.test(String(b.imageUrl)) && !String(b.imageUrl).startsWith('/')) errs.push(`Diagram image URL must be a Storage URL in block ${bi + 1}.`)
        }
      })
    })
  })
  return errs
}

export function stripServerMeta(course: CourseWithServerMeta): Course {
  const { _server, ...rest } = course as any
  return rest as Course
}

/**
 * Build a browser-local -> server import payload from the admin store's
 * customCourses/courseEdits overlay. Used by migration tooling/tests.
 */
export function coursesFromLocalStoreSnapshot(input: {
  baseCourses: Course[]
  customCourses?: Course[]
  courseEdits?: Record<string, Partial<Course>>
}): Course[] {
  const custom = input.customCourses || []
  const edits = input.courseEdits || {}
  const byId = new Map(custom.map(c => [c.id, c]))
  const merged = input.baseCourses.map(c => ({ ...(byId.get(c.id) || c) }))
  const baseIds = new Set(input.baseCourses.map(c => c.id))
  for (const c of custom) if (!baseIds.has(c.id)) merged.push({ ...c })
  const seen = new Set<string>()
  return merged
    .filter(c => (seen.has(c.id) ? false : (seen.add(c.id), true)))
    .map(c => {
      const merged = (edits[c.id] ? ({ ...c, ...edits[c.id] } as Course) : c)
      const meta = courseMetadataDefaults(merged)
      return {
        ...merged,
        ...meta,
        certificateEnabled: merged.certificateEnabled === true,
        certificatePassMark: merged.certificatePassMark ?? 80,
        credentialType: normalizeCredentialType(merged.credentialType),
      }
    })
}
