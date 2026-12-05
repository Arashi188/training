import { supabase } from '../supabase/client'
import { canUseCanonicalLocalFallback } from '../dataGuard'
import { readAdmin, writeAdmin, type CourseStudioMeta } from '../admin/store'
import { recordAudit } from './admin'
import { courseStatus } from '../courses/mapping'

export type { CourseStudioMeta }

export type PipelineStage = 'draft' | 'in_review' | 'published' | 'archived'

const SETTING_KEY = 'course_studio_meta'

export async function fetchCourseStudioMeta(): Promise<Record<string, CourseStudioMeta>> {
  if (supabase) {
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', SETTING_KEY)
      .maybeSingle()
    if (error) throw error
    const val = (data as any)?.value
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, CourseStudioMeta>)
      : {}
  }
  if (!canUseCanonicalLocalFallback()) return {}
  return readAdmin().courseStudioMeta || {}
}

export async function saveCourseStudioMeta(
  courseId: string,
  patch: Partial<CourseStudioMeta>,
  actor = 'admin',
  auditAction?: string,
): Promise<Record<string, CourseStudioMeta>> {
  const current = await fetchCourseStudioMeta()
  const nextEntry: CourseStudioMeta = {
    ...(current[courseId] || {}),
    ...patch,
    updatedAt: new Date().toISOString(),
  }
  const nextMap: Record<string, CourseStudioMeta> = { ...current, [courseId]: nextEntry }

  if (supabase) {
    const { error } = await supabase
      .from('site_settings')
      .upsert({ key: SETTING_KEY, value: nextMap }, { onConflict: 'key' })
    if (error) throw error
  } else {
    writeAdmin({ courseStudioMeta: nextMap })
  }

  if (auditAction) {
    recordAudit(actor, auditAction, 'course', courseId, JSON.stringify(patch))
  }
  return nextMap
}

export function resolvePipelineStage(
  course: any,
  metaMap?: Record<string, CourseStudioMeta>,
): PipelineStage {
  const baseStatus = course?._server?.dbStatus ?? courseStatus(course)
  if (baseStatus === 'published') return 'published'
  if (baseStatus === 'archived') return 'archived'
  if (metaMap?.[course?.id]?.inReview) return 'in_review'
  return 'draft'
}
