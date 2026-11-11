// Applies admin CMS edits (stored in the admin store) on top of the static
// short-course catalogue in src/data/courses.ts. The catalogue itself is code;
// this overlay lets the admin panel retitle, reprice, recategorise, publish or
// unpublish courses without a rebuild.

import type { Course } from '../../types'
import { readAdmin, writeAdmin, type CourseEdit } from './store'

export function readCourseEdits(): Record<string, CourseEdit> {
  return readAdmin().courseEdits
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

/** Catalogue with admin edits applied. */
export function catalogCourses(all: Course[]): Course[] {
  const edits = readCourseEdits()
  return all.map(c => (edits[c.id] ? { ...c, ...edits[c.id] } : c))
}

/** Published catalogue (unpublished courses stay visible to already-enrolled learners). */
export function publishedCourses(all: Course[]): Course[] {
  return catalogCourses(all).filter(c => c.isPublished !== false)
}

export function findCourseBySlug(all: Course[], slug: string): Course | undefined {
  return catalogCourses(all).find(c => c.slug === slug)
}
