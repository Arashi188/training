import { supabase } from '../supabase/client'

export type Announcement = {
  id: string
  title: string
  body: string
  created_at: string
  read: boolean
}

export type StudyReminder = {
  enabled: boolean
  time: string
}

export async function fetchMyAnnouncements(userId: string): Promise<Announcement[]> {
  if (!supabase) return []
  const [annRes, readRes] = await Promise.all([
    supabase.from('announcements').select('id,title,body,created_at,is_published').eq('is_published', true).order('created_at', { ascending: false }).limit(30),
    supabase.from('announcement_reads').select('announcement_id').eq('user_id', userId),
  ])
  if (annRes.error) throw annRes.error
  const readIds = new Set(((readRes.data || []) as any[]).map(r => String(r.announcement_id)))
  return ((annRes.data || []) as any[]).map(a => ({
    id: String(a.id),
    title: String(a.title || ''),
    body: String(a.body || ''),
    created_at: String(a.created_at || ''),
    read: readIds.has(String(a.id)),
  }))
}

export async function markAnnouncementRead(userId: string, announcementId: string) {
  if (!supabase) return
  const { error } = await supabase.from('announcement_reads').upsert({ user_id: userId, announcement_id: announcementId }, { onConflict: 'user_id,announcement_id' })
  if (error) throw error
}

export function readLocalReminder(): StudyReminder {
  try {
    const raw = localStorage.getItem('lms:study-reminder')
    if (!raw) return { enabled: false, time: '18:00' }
    const v = JSON.parse(raw)
    return { enabled: !!v.enabled, time: typeof v.time === 'string' ? v.time : '18:00' }
  } catch { return { enabled: false, time: '18:00' } }
}

export function writeLocalReminder(r: StudyReminder) {
  localStorage.setItem('lms:study-reminder', JSON.stringify(r))
}