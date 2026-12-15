import { describe, expect, it } from 'vitest'
import type { Course } from '../../types'
import {
  coursesFromLocalStoreSnapshot,
  fromDbCourse,
  slugifyCourse,
  stripServerMeta,
  toDbChapters,
  toDbCourse,
  toDbLessons,
  validateCourseForSave,
} from './mapping'

const sample: Course = {
  id: 'c-test',
  slug: 'test-course',
  title: 'Test Course',
  subtitle: 'Sub',
  description: 'Desc',
  category: 'Biblical Studies',
  level: 'Beginner',
  priceNGN: 5000,
  instructor: 'Tester',
  tags: ['a'],
  outcomes: ['o1'],
  isPublished: true,
  voice_enabled: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  popularity: 7,
  chapters: [
    {
      id: 'ch1',
      title: 'Chapter 1',
      lessons: [
        { id: 'l1', title: 'Lesson 1', isPreview: true, blocks: [{ type: 'paragraph', text: 'Hello' }] },
        { id: 'l2', title: 'Lesson 2', isPreview: false, blocks: [{ type: 'heading', level: 2, text: 'H' }] },
      ],
    },
  ],
}

describe('course mapping', () => {
  it('slugifyCourse normalizes text', () => {
    expect(slugifyCourse('  Foundations of Biblical Interpretation! ')).toBe('foundations-of-biblical-interpretation')
    expect(slugifyCourse('')).toBe('course')
  })

  it('maps app course to DB course row fields', () => {
    const row = toDbCourse(sample, 'user-1') as any
    expect(row.external_id).toBe('c-test')
    expect(row.slug).toBe('test-course')
    // New pricing fields are authoritative: no isPaid ⇒ Free (price 0).
    expect(row.is_paid).toBe(false)
    expect(row.price_amount).toBe(0)
    expect(row.currency).toBe('NGN')
    expect(row.price_ngn).toBe(0)
    expect(row.status).toBe('published')
    expect(row.is_published).toBe(true)
    expect(row.voice_enabled).toBe(false)
    expect(row.updated_by).toBe('user-1')
  })

  it('maps paid NGN courses and keeps the legacy price_ngn in sync', () => {
    const paid: Course = { ...sample, isPaid: true, priceAmount: 15000, currency: 'NGN' }
    const row = toDbCourse(paid, 'user-1') as any
    expect(row.is_paid).toBe(true)
    expect(row.price_amount).toBe(15000)
    expect(row.currency).toBe('NGN')
    expect(row.price_ngn).toBe(15000)
  })

  it('does not write legacy price_ngn for USD paid courses', () => {
    const usd: Course = { ...sample, isPaid: true, priceAmount: 19, currency: 'USD' }
    const row = toDbCourse(usd, 'user-1') as any
    expect(row.is_paid).toBe(true)
    expect(row.price_amount).toBe(19)
    expect(row.currency).toBe('USD')
    expect(row.price_ngn).toBe(0)
  })

  it('maps chapters/lessons with positions and external ids', () => {
    const chapters = toDbChapters('db-course', sample.chapters) as any[]
    expect(chapters).toHaveLength(1)
    expect(chapters[0]).toMatchObject({ course_id: 'db-course', external_id: 'ch1', position: 0, title: 'Chapter 1' })
    const map = new Map([['ch1', 'db-ch1']])
    const lessons = toDbLessons('db-course', map, sample.chapters) as any[]
    expect(lessons).toHaveLength(2)
    expect(lessons[0]).toMatchObject({ course_id: 'db-course', chapter_id: 'db-ch1', external_id: 'l1', position: 0, is_preview: true })
    expect(lessons[1]).toMatchObject({ external_id: 'l2', position: 1, is_preview: false })
    expect(Array.isArray(lessons[0].blocks)).toBe(true)
  })

  it('maps DB rows back to app course with server meta', () => {
    const course = fromDbCourse(
      {
        id: 'db-1', external_id: 'c-test', slug: 'test-course', title: 'Test Course', subtitle: 'Sub', description: 'Desc',
        category: 'Biblical Studies', level: 'Beginner', price_ngn: 5000, instructor: 'Tester', tags: ['a'], outcomes: ['o1'],
        is_published: false, status: 'draft', popularity: 7, voice_enabled: false, created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-02T00:00:00.000Z', updated_by: 'u1', version: 3,
      },
      [{ id: 'db-ch1', course_id: 'db-1', external_id: 'ch1', title: 'Chapter 1', position: 0 }],
      [
        { id: 'db-l2', course_id: 'db-1', chapter_id: 'db-ch1', external_id: 'l2', title: 'Lesson 2', is_preview: false, blocks: [{ type: 'paragraph', text: 'b' }], position: 1, version: 2 },
        { id: 'db-l1', course_id: 'db-1', chapter_id: 'db-ch1', external_id: 'l1', title: 'Lesson 1', is_preview: true, blocks: [{ type: 'paragraph', text: 'a' }], position: 0, version: 1 },
      ],
    )
    expect(course.id).toBe('c-test')
    expect(course.isPublished).toBe(false)
    expect(course.isPaid).toBe(false)
    expect(course.chapters[0].lessons.map(l => l.id)).toEqual(['l1', 'l2'])
    expect(course._server).toMatchObject({ dbId: 'db-1', dbVersion: 3, dbStatus: 'draft' })
    const stripped = stripServerMeta(course)
    expect((stripped as any)._server).toBeUndefined()
    expect(stripped.id).toBe('c-test')
  })

  it('validates required course structure', () => {
    expect(validateCourseForSave(sample)).toEqual([])
    const bad: Course = { ...sample, title: '', chapters: [] }
    const errs = validateCourseForSave(bad)
    expect(errs.some(e => /title/i.test(e))).toBe(true)
    expect(errs.some(e => /chapter/i.test(e))).toBe(true)
  })

  it('builds migration payload from local store snapshot (custom overrides win)', () => {
    const base: Course = { ...sample, id: 'base', title: 'Base' }
    const custom: Course = { ...sample, id: 'base', title: 'Custom Override' }
    const extra: Course = { ...sample, id: 'extra', slug: 'extra', title: 'Extra' }
    const out = coursesFromLocalStoreSnapshot({ baseCourses: [base], customCourses: [custom, extra], courseEdits: { extra: { title: 'Edited Extra' } } })
    expect(out.find(c => c.id === 'base')?.title).toBe('Custom Override')
    expect(out.find(c => c.id === 'extra')?.title).toBe('Edited Extra')
  })
})
