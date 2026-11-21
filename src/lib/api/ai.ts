import { supabase } from '../supabase/client'

export type LlmProviderRow = {
  id: string
  label: string
  adapter: string
  base_url: string | null
  model: string
  secret_name: string | null
  enabled: boolean
  approved_at: string | null
  priority_text: number
  priority_voice: number
  rpm_limit: number | null
  rpd_limit: number | null
  tpm_limit: number | null
  max_context_tokens: number
  trains_on_data: boolean
  notes: string | null
}

export type LlmProviderStateRow = {
  provider_id: string
  cooldown_until: string | null
  last_error: string | null
  last_success_at: string | null
  consecutive_failures: number
  day_count: number
  minute_count: number
}

export type AiUsageRow = {
  id: number
  created_at: string
  provider_id: string | null
  model: string | null
  latency_ms: number | null
  prompt_tokens: number | null
  completion_tokens: number | null
  failover_count: number
  success: boolean
  error_kind: string | null
}

export type AiFeedbackRow = {
  id: string
  created_at: string
  thumbs: 'up' | 'down' | null
  share_with_college: boolean
  note: string | null
  conversation_id: string | null
  message_id: string | null
  // NEVER include conversation text
}

function requireSb() {
  if (!supabase) throw new Error('Service not configured')
  return supabase
}

export async function listAiProviders() {
  const sb = requireSb()
  const [{ data: providers, error: pErr }, { data: states, error: sErr }] = await Promise.all([
    sb.from('llm_providers').select('id,label,adapter,base_url,model,secret_name,enabled,approved_at,priority_text,priority_voice,rpm_limit,rpd_limit,tpm_limit,max_context_tokens,trains_on_data,notes').order('priority_text', { ascending: true }),
    sb.from('llm_provider_state').select('provider_id,cooldown_until,last_error,last_success_at,consecutive_failures,day_count,minute_count'),
  ])
  if (pErr) throw pErr
  if (sErr) throw sErr
  const stateMap = new Map<string, LlmProviderStateRow>()
  for (const s of (states || []) as any[]) stateMap.set(s.provider_id, s as LlmProviderStateRow)
  return ((providers || []) as LlmProviderRow[]).map(p => ({ ...p, state: stateMap.get(p.id) || null }))
}

export async function updateAiProvider(id: string, patch: Partial<Pick<LlmProviderRow, 'enabled' | 'approved_at' | 'priority_text' | 'priority_voice' | 'rpm_limit' | 'rpd_limit' | 'tpm_limit' | 'model' | 'base_url' | 'notes' | 'trains_on_data'>>) {
  const sb = requireSb()
  const { error } = await sb.from('llm_providers').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

export async function getAiSettings() {
  const sb = requireSb()
  const keys = ['ai_enabled', 'ai_allow_training_providers', 'ai_daily_message_cap', 'ai_daily_token_cap', 'ai_answer_cache_enabled']
  const { data, error } = await sb.from('site_settings').select('key,value').in('key', keys)
  if (error) throw error
  const map: Record<string, any> = {}
  for (const r of (data || []) as any[]) map[r.key] = r.value
  return {
    ai_enabled: map.ai_enabled !== false,
    ai_allow_training_providers: map.ai_allow_training_providers === true,
    ai_daily_message_cap: Number(map.ai_daily_message_cap ?? 40),
    ai_daily_token_cap: Number(map.ai_daily_token_cap ?? 20000),
    ai_answer_cache_enabled: map.ai_answer_cache_enabled === true,
  }
}

export async function saveAiSettings(patch: Record<string, any>) {
  const sb = requireSb()
  const rows = Object.entries(patch).map(([key, value]) => ({ key, value }))
  if (!rows.length) return
  const { error } = await sb.from('site_settings').upsert(rows, { onConflict: 'key' })
  if (error) throw error
}

export async function listAiUsage(days = 30) {
  const sb = requireSb()
  const since = new Date(Date.now() - days * 86400000).toISOString()
  const { data, error } = await sb.from('ai_usage').select('id,created_at,provider_id,model,latency_ms,prompt_tokens,completion_tokens,failover_count,success,error_kind').gte('created_at', since).order('created_at', { ascending: false }).limit(500)
  if (error) throw error
  return (data || []) as AiUsageRow[]
}

export async function listAiFeedback(limit = 100) {
  const sb = requireSb()
  // Admins cannot read conversation text. Only metadata + optional note/share flag.
  const { data, error } = await sb.from('ai_feedback').select('id,created_at,thumbs,share_with_college,note,conversation_id,message_id').order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return (data || []) as AiFeedbackRow[]
}

export async function testAiProviderConnection(providerId: string) {
  const sb = requireSb()
  // Best-effort: call lesson-tutor style health via a harmless prompt through a dedicated edge function if present.
  // If not present, report clearly.
  try {
    const { data, error } = await sb.functions.invoke('ai-test', { body: { providerId } })
    if (error) throw error
    return data as { ok: boolean; message?: string }
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Test connection endpoint unavailable. Provider config saved; run server-side eval before approval.' }
  }
}
