import { supabase } from '../supabase/client'

export async function fetchMyPreferences(userId: string): Promise<Record<string, any>> {
  if (!supabase) return {}
  const { data, error } = await supabase.from('profiles').select('preferences').eq('id', userId).maybeSingle()
  if (error) throw error
  const prefs = (data as any)?.preferences
  return prefs && typeof prefs === 'object' ? prefs : {}
}

export async function patchMyPreferences(userId: string, patch: Record<string, any>) {
  if (!supabase) return
  const cur = await fetchMyPreferences(userId)
  const next = { ...cur, ...patch }
  const { error } = await supabase.from('profiles').update({ preferences: next }).eq('id', userId)
  if (error) throw error
}