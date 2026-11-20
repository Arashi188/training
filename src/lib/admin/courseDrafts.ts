import type { Course } from '../../types'

const PREFIX = 'cct:course-draft:'

type DraftEnvelope = {
  savedAt: string
  course: Course
}

function key(courseId: string) {
  return `${PREFIX}${courseId}`
}

export function loadCourseDraft(courseId: string): DraftEnvelope | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key(courseId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || !parsed.course) return null
    return parsed as DraftEnvelope
  } catch {
    return null
  }
}

export function saveCourseDraft(course: Course): void {
  if (typeof window === 'undefined') return
  try {
    const env: DraftEnvelope = { savedAt: new Date().toISOString(), course }
    window.localStorage.setItem(key(course.id), JSON.stringify(env))
  } catch {
    // ignore quota/private mode failures
  }
}

export function clearCourseDraft(courseId: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(key(courseId))
  } catch {
    // ignore
  }
}

export function hasCourseDraft(courseId: string): boolean {
  return !!loadCourseDraft(courseId)
}
