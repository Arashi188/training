// Applies admin CMS edits and admin-created custom courses (stored in the admin
// store) on top of the static short-course catalogue in src/data/courses.ts.
// This overlay lets the admin panel create, retitle, reprice, recategorise,
// publish or unpublish courses without a rebuild.

import type { Course } from '../../types'
import { canUseCanonicalLocalFallback } from '../dataGuard'
import { readAdmin, writeAdmin, type CourseEdit } from './store'

export function readCourseEdits(): Record<string, CourseEdit> {
  if (!canUseCanonicalLocalFallback()) return {}
  return readAdmin().courseEdits
}

export function readCustomCourses(): Course[] {
  if (!canUseCanonicalLocalFallback()) return []
  return readAdmin().customCourses || []
}

export function applyCourseEdit(id: string, patch: CourseEdit) {
  const data = readAdmin()
  const merged = { ...(data.courseEdits[id] || {}), ...patch }
  // Drop keys set back to undefined so the overlay stays tidy
  Object.keys(merged).forEach(k => { if (merged[k as keyof CourseEdit] === undefined) delete merged[k as keyof CourseEdit] })
  const courseEdits = { ...data.courseEdits, [id]: merged }
  if (Object.keys(merged).length === 0) delete courseEdits[id]
  writeAdmin({ courseEdits })
}

export function saveCustomCourse(course: Course) {
  const data = readAdmin()
  const existing = data.customCourses || []
  const idx = existing.findIndex(c => c.id === course.id)
  const customCourses = idx >= 0 ? existing.map(c => (c.id === course.id ? course : c)) : [...existing, course]
  // Full course saves are authoritative for content/metadata; drop stale field-only overlay.
  const courseEdits = { ...(data.courseEdits || {}) }
  delete courseEdits[course.id]
  writeAdmin({ customCourses, courseEdits })
}

export function deleteCustomCourse(id: string) {
  const data = readAdmin()
  const customCourses = (data.customCourses || []).filter(c => c.id !== id)
  const courseEdits = { ...(data.courseEdits || {}) }
  delete courseEdits[id]
  writeAdmin({ customCourses, courseEdits })
}

export function slugifyCourse(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'
}

export function isCustomCourse(id: string): boolean {
  if (!canUseCanonicalLocalFallback()) return false
  return (readAdmin().customCourses || []).some(c => c.id === id)
}

/** Base + admin-created/overridden courses (before edit overlays), de-duped by id.
 *  A stored custom course with the same id as a base course fully overrides it. */
export function mergedBaseCourses(all: Course[]): Course[] {
  const custom = readCustomCourses()
  const byId = new Map(custom.map(c => [c.id, c]))
  const merged = all.map(c => byId.get(c.id) || c)
  const baseIds = new Set(all.map(c => c.id))
  for (const c of custom) {
    if (!baseIds.has(c.id)) merged.push(c)
  }
  return merged
}

/** Catalogue with admin-created/overridden courses and edits applied. */
export function catalogCourses(all: Course[]): Course[] {
  const edits = readCourseEdits()
  const merged = mergedBaseCourses(all)
  const seen = new Set<string>()
  const deduped = merged.filter(c => (seen.has(c.id) ? false : (seen.add(c.id), true)))
  return deduped.map(c => (edits[c.id] ? { ...c, ...edits[c.id] } : c))
}

/** Published catalogue (unpublished courses stay visible to already-enrolled learners). */
export function publishedCourses(all: Course[]): Course[] {
  return catalogCourses(all).filter(c => c.isPublished !== false)
}

export function findCourseBySlug(all: Course[], slug: string): Course | undefined {
  return catalogCourses(all).find(c => c.slug === slug)
}
