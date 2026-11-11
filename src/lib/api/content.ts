import { supabase } from '../supabase/client'
import { saveMessageLocal } from './admin'

export async function fetchPublishedCourses() {
  if (!supabase) return []
  const { data, error } = await supabase.from('courses').select('*').eq('is_published', true).order('popularity', { ascending: false })
  if (error) throw error
  return data ?? []
}
export async function fetchSiteSettings() {
  if (!supabase) return []
  const { data, error } = await supabase.from('site_settings').select('*')
  if (error) throw error
  return data ?? []
}
export async function fetchPublishedNews() {
  if (!supabase) return []
  const { data, error } = await supabase.from('news_posts').select('*').eq('is_published', true).order('published_at', { ascending: false })
  if (error) throw error
  return data ?? []
}
export async function submitMessage(payload: { type: 'contact'|'partner'|'newsletter'; name?: string; email?: string; subject?: string; body?: string }) {
  if (!supabase) {
    // Browser-local backend: land the message in the admin inbox store.
    saveMessageLocal(payload)
    return
  }
  const { error } = await supabase.from('messages').insert({ ...payload, status: 'new' })
  if (error) throw error
}
