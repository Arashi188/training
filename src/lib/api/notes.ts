/** Learner-private reflection notes — server-backed with a demo/local cache. */
import { supabase, supabaseConfigured } from '../supabase/client'
import { enqueue } from '../offlineQueue'

export type ReflectionNote = {
  id: string
  courseKey: string
  chapterId: string
  lessonId?: string | null
  body: string
  shared: boolean
  updatedAt: string
}

const localKey = (courseKey: string) => `cct:notes:${courseKey}`

function readLocal(courseKey: string): ReflectionNote[] {
  try { return JSON.parse(localStorage.getItem(localKey(courseKey)) || '[]') } catch { return [] }
}
function writeLocal(courseKey: string, notes: ReflectionNote[]) {
  try { localStorage.setItem(localKey(courseKey), JSON.stringify(notes)) } catch {}
}

async function currentUserId(): Promise<string | null> {
  if (!supabase) return 'local'
  const { data } = await supabase.auth.getUser()
  return data.user?.id ?? null
}

async function resolveCourseDbId(courseKey: string): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.from('courses').select('id').or(`external_id.eq.${courseKey},slug.eq.${courseKey}`).limit(1).maybeSingle()
  return data?.id ?? null
}

export async function listNotes(courseKey: string, chapterId?: string): Promise<ReflectionNote[]> {
  if (!supabaseConfigured || !supabase) {
    const all = readLocal(courseKey)
    return chapterId ? all.filter(n => n.chapterId === chapterId) : all
  }
  const courseId = await resolveCourseDbId(courseKey)
  if (!courseId) return []
  const { data, error } = await supabase.from('reflection_notes')
    .select('id,course_id,chapter_id,lesson_id,body,shared,updated_at')
    .eq('course_id', courseId)
    .order('updated_at', { ascending: false })
  if (error) throw error
  return (data || []).filter(n => !chapterId || n.chapter_id === chapterId).map(n => ({
    id: n.id, courseKey, chapterId: n.chapter_id, lessonId: n.lesson_id ?? null,
    body: n.body, shared: !!n.shared, updatedAt: n.updated_at,
  }))
}

export async function saveNote(input: Omit<ReflectionNote, 'id' | 'updatedAt'> & { id?: string }): Promise<ReflectionNote> {
  const now = new Date().toISOString()
  const note: ReflectionNote = { ...input, id: input.id || `local-${Date.now().toString(36)}`, updatedAt: now }
  if (!supabaseConfigured || !supabase) {
    const all = readLocal(input.courseKey).filter(n => !(n.chapterId === input.chapterId))
    const next = [...all, note]
    writeLocal(input.courseKey, next)
    return note
  }
  const userId = await currentUserId()
  const courseId = await resolveCourseDbId(input.courseKey)
  if (!userId || !courseId) throw new Error('Sign in to save reflection notes.')
  const payload = {
    user_id: userId, course_id: courseId, chapter_id: input.chapterId,
    lesson_id: input.lessonId ?? null, body: input.body, shared: !!input.shared,
  }
  const { data, error } = await supabase.from('reflection_notes')
    .upsert(payload, { onConflict: 'user_id,course_id,chapter_id' })
    .select('id,updated_at').single()
  if (error) {
    enqueue({ kind: 'reflection_note', payload })
    const all = readLocal(input.courseKey).filter(n => n.chapterId !== input.chapterId)
    writeLocal(input.courseKey, [...all, note])
    return note
  }
  return { ...note, id: data.id, updatedAt: data.updated_at || now }
}

export async function setNoteShared(courseKey: string, id: string, shared: boolean): Promise<void> {
  if (!supabaseConfigured || !supabase) {
    writeLocal(courseKey, readLocal(courseKey).map(n => n.id === id ? { ...n, shared, updatedAt: new Date().toISOString() } : n))
    return
  }
  const { error } = await supabase.from('reflection_notes').update({ shared }).eq('id', id)
  if (error) throw error
}

export async function deleteNote(courseKey: string, id: string): Promise<void> {
  if (!supabaseConfigured || !supabase) {
    writeLocal(courseKey, readLocal(courseKey).filter(n => n.id !== id))
    return
  }
  const { error } = await supabase.from('reflection_notes').delete().eq('id', id)
  if (error) throw error
}

/** Staff see counts only — no note text unless the learner shared it. */
export async function noteStats(courseKey: string): Promise<{ total: number; shared: number; learners: number }> {
  if (!supabaseConfigured || !supabase) return { total: 0, shared: 0, learners: 0 }
  const courseId = await resolveCourseDbId(courseKey)
  if (!courseId) return { total: 0, shared: 0, learners: 0 }
  const { data, error } = await supabase.rpc('reflection_note_stats', { p_course_id: courseId })
  if (error) throw error
  return (data as any) || { total: 0, shared: 0, learners: 0 }
}

/** Replay a queued note write. */
export async function replayQueuedNote(payload: any): Promise<void> {
  if (!supabase) throw new Error('Supabase unavailable')
  const { error } = await supabase.from('reflection_notes').upsert(payload, { onConflict: 'user_id,course_id,chapter_id' })
  if (error) throw error
}
