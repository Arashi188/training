import { supabase } from '../supabase/client'

export type CourseReview = {
  id: string
  course_id: string
  user_id: string
  rating: number
  review_text: string
  reported: boolean
  created_at: string
}

export type ContentReport = {
  id: string
  course_id: string
  lesson_id: string | null
  reason: string
  details: string
  status: string
  created_at: string
}

async function resolveCourseDbId(courseKey: string): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase
    .from('courses')
    .select('id')
    .or(`external_id.eq.${courseKey},slug.eq.${courseKey},id.eq.${courseKey}`)
    .limit(1)
    .maybeSingle()
  return (data as any)?.id ?? null
}

export async function fetchCourseReviews(courseKey: string): Promise<CourseReview[]> {
  if (!supabase) return []
  const courseId = await resolveCourseDbId(courseKey)
  if (!courseId) return []
  const { data, error } = await supabase
    .from('course_reviews')
    .select('id,course_id,user_id,rating,review_text,reported,created_at')
    .eq('course_id', courseId)
    .eq('is_hidden', false)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return (data || []) as CourseReview[]
}

export async function submitCourseRating(courseKey: string, rating: number, reviewText: string): Promise<void> {
  if (!supabase) throw new Error('Service not configured')
  const courseId = await resolveCourseDbId(courseKey)
  if (!courseId) throw new Error('Course not found')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Sign in required')
  const { error } = await supabase.from('course_reviews').upsert({
    user_id: userId,
    course_id: courseId,
    rating: Math.max(1, Math.min(5, Math.round(rating))),
    review_text: String(reviewText || '').slice(0, 2000),
    reported: false,
    is_hidden: false,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,course_id' })
  if (error) throw error
}

export async function reportContent(payload: { courseId: string; lessonId?: string | null; reason: string; details: string }): Promise<void> {
  if (!supabase) throw new Error('Service not configured')
  const courseId = await resolveCourseDbId(payload.courseId)
  if (!courseId) throw new Error('Course not found')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Sign in required')
  const allowed = new Set(['factual_error', 'editorial_issue', 'broken_content', 'other'])
  const reason = allowed.has(payload.reason) ? payload.reason : 'other'
  const { error } = await supabase.from('content_reports').insert({
    user_id: userId,
    course_id: courseId,
    lesson_id: payload.lessonId || null,
    reason,
    details: String(payload.details || '').slice(0, 2000),
    status: 'open',
  })
  if (error) throw error
}

export async function listContentReports(): Promise<ContentReport[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('content_reports')
    .select('id,course_id,lesson_id,reason,details,status,created_at')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data || []) as ContentReport[]
}

export async function hideCourseReview(id: string): Promise<void> {
  if (!supabase) throw new Error('Service not configured')
  const { error } = await supabase.from('course_reviews').update({ is_hidden: true, reported: true }).eq('id', id)
  if (error) throw error
}

export async function listReportedCourseReviews(): Promise<CourseReview[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('course_reviews')
    .select('id,course_id,user_id,rating,review_text,reported,created_at')
    .eq('is_hidden', false)
    .eq('reported', true)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw error
  return (data || []) as CourseReview[]
}

export async function updateContentReportStatus(
  id: string,
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed',
): Promise<void> {
  if (!supabase) throw new Error('Service not configured')
  const patch: Record<string, unknown> = { status }
  if (status === 'resolved' || status === 'dismissed') {
    patch.resolved_at = new Date().toISOString()
  }
  const { error } = await supabase.from('content_reports').update(patch).eq('id', id)
  if (error) throw error
}