import { supabase } from '../supabase/client'

export async function fetchActiveLearnerCount(): Promise<number | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('active_learner_count')
  if (error) return null
  const n = Number(data)
  return Number.isFinite(n) ? n : null
}

export async function fetchLeaderboardThreshold(): Promise<number> {
  if (!supabase) return 50
  try {
    const { data } = await supabase.from('site_settings').select('value').eq('key', 'leaderboard_min_active_users').maybeSingle()
    const raw = (data as any)?.value
    const n = Number(typeof raw === 'object' && raw !== null && 'value' in raw ? raw.value : raw)
    return Number.isFinite(n) && n > 0 ? n : 50
  } catch { return 50 }
}