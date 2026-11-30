import { supabase } from '../supabase/client'

export async function fetchMyProfile(userId: string) {
  if (!supabase) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}
export async function fetchMyOrders(userId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('orders').select('*, order_items(*)').eq('user_id', userId).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}
/** Entitlement rows store DB UUIDs; the reader/catalog use external IDs. */
async function externalIdsFor(courseIds: string[]): Promise<Map<string, string>> {
  if (!supabase || !courseIds.length) return new Map()
  const { data, error } = await supabase
    .from('courses')
    .select('id,external_id,slug')
    .in('id', Array.from(new Set(courseIds)))
  if (error) throw error
  return new Map((data ?? []).map(c => [c.id, c.external_id || c.slug || c.id]))
}

export async function fetchMyCourseAccess(userId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('course_access').select('course_id, source, created_at').eq('user_id', userId)
  if (error) throw error
  const rows = data ?? []
  const byId = await externalIdsFor(rows.map(r => r.course_id))
  return rows.map(r => ({ ...r, course_id: byId.get(r.course_id) || r.course_id }))
}

async function resolveCourseDbId(courseKey: string): Promise<string | null> {
  if (!supabase) return null
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(courseKey)
  if (isUuid) return courseKey
  const { data, error } = await supabase.from('courses').select('id').or(`external_id.eq.${courseKey},slug.eq.${courseKey}`).limit(1).maybeSingle()
  if (error) throw error
  return (data as any)?.id ?? null
}

export async function enrollFreeCourse(courseId: string) {
  if (!supabase) throw new Error('Service not configured')
  const dbId = await resolveCourseDbId(courseId)
  if (!dbId) throw new Error('Course not found')
  const { data, error } = await supabase.rpc('enroll_free_course', { p_course_id: dbId })
  if (error) throw error
  return data as { ok: boolean; alreadyEnrolled?: boolean; courseId: string; courseTitle?: string }
}

export async function checkoutDemo(items: { courseId: string }[], couponCode?: string | null) {
  if (!supabase) throw new Error('Service not configured')
  const resolved = await Promise.all(items.map(async i => ({ course_id: await resolveCourseDbId(i.courseId) })))
  if (resolved.some(i => !i.course_id)) throw new Error('Course not found')
  const { data, error } = await supabase.rpc('checkout_demo', { p_items: resolved, p_coupon_code: couponCode || null })
  if (error) throw error
  return data as { ok: boolean; alreadyOwned?: boolean; orderId?: string | null; reference?: string | null; subtotal: number; discount: number; total: number; paymentStatus: string; items: any[]; grantedCourseIds?: string[]; message?: string }
}
export async function upsertLessonProgress(row: { user_id: string; course_id: string; lesson_id: string; completed: boolean; last_position?: any }) {
  if (!supabase) return
  const { error } = await supabase.from('lesson_progress').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,course_id,lesson_id' })
  if (error) throw error
}
export async function upsertQuizAttempt(row: { user_id: string; quiz_id: string; selected_ids: any; checked: boolean; correct?: boolean | null }) {
  if (!supabase) return
  const { error } = await supabase.from('quiz_attempts').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,quiz_id' })
  if (error) throw error
}
export async function upsertStudyDay(row: { user_id: string; day: string; seconds: number; lessons_completed: number }) {
  if (!supabase) return
  const { error } = await supabase.from('study_days').upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'user_id,day' })
  if (error) throw error
}

export async function fetchMySavedCourses(userId: string) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('saved_courses')
    .select('course_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  const rows = (data ?? []) as Array<{ course_id: string; created_at: string }>
  const byId = await externalIdsFor(rows.map(r => r.course_id))
  return rows.map(r => ({ ...r, db_course_id: r.course_id, course_id: byId.get(r.course_id) || r.course_id }))
}

export async function saveCourseBookmark(userId: string, courseId: string) {
  if (!supabase) throw new Error('Service not configured')
  const { error } = await supabase
    .from('saved_courses')
    .upsert({ user_id: userId, course_id: courseId }, { onConflict: 'user_id,course_id' })
  if (error) throw error
}

export async function removeCourseBookmark(userId: string, courseId: string) {
  if (!supabase) throw new Error('Service not configured')
  const { error } = await supabase
    .from('saved_courses')
    .delete()
    .eq('user_id', userId)
    .eq('course_id', courseId)
  if (error) throw error
}
