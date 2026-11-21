import { normalizeForMode } from './prompt.ts'
import { createAdapter, getSecretForProvider } from './llm/factory.ts'
import type { ChatMessage, ProviderRow, ProviderStateRow } from './llm/types.ts'

type Mode = 'text' | 'voice'

type RouteResult = {
  stream: AsyncGenerator<{ type: 'delta'; text: string } | { type: 'done'; text: string; providerId: string; model: string; failoverCount: number; promptTokens?: number; completionTokens?: number } | { type: 'error'; message: string; retryable?: boolean; midStream?: boolean; providerId?: string; failoverCount?: number }>
  meta: { providerId?: string }
}

function nowIso() { return new Date().toISOString() }

function isInCooldown(state?: ProviderStateRow | null): boolean {
  if (!state?.cooldown_until) return false
  return new Date(state.cooldown_until).getTime() > Date.now()
}

function underLimit(state: ProviderStateRow | null | undefined, provider: ProviderRow): boolean {
  const s = state
  if (!s) return true
  const now = new Date()
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0,10)
  const minStart = new Date(now); minStart.setUTCSeconds(0,0)
  const minWindow = s.minute_window_start ? new Date(s.minute_window_start) : null
  const sameMinute = minWindow && Math.abs(minWindow.getTime() - minStart.getTime()) < 60_000
  const sameDay = s.day_window_start === dayStart
  const minuteCount = sameMinute ? (s.minute_count || 0) : 0
  const dayCount = sameDay ? (s.day_count || 0) : 0
  const minuteTokens = sameMinute ? (s.minute_token_count || 0) : 0
  if (provider.rpm_limit && minuteCount >= Math.floor(provider.rpm_limit * 0.9)) return false
  if (provider.rpd_limit && dayCount >= Math.floor(provider.rpd_limit * 0.9)) return false
  if (provider.tpm_limit && minuteTokens >= Math.floor(provider.tpm_limit * 0.9)) return false
  return true
}

function classifyError(e: any): { capacity: boolean; quotaDaily: boolean; retryAfterMs?: number; nonCapacity: boolean } {
  const status = e?.status ?? e?.code
  const msg = String(e?.message || e?.body || '').toLowerCase()
  const retryAfter = e?.retryAfter
  let retryAfterMs: number | undefined
  if (retryAfter != null) {
    const n = Number(retryAfter)
    if (Number.isFinite(n)) retryAfterMs = n * 1000
    else {
      const d = Date.parse(String(retryAfter))
      if (Number.isFinite(d)) retryAfterMs = Math.max(0, d - Date.now())
    }
  }
  const capacity = status === 429 || status === 402 || status === 503 || status === 502 || status === 504 || status === 500 || /rate.?limit|quota|too many|resource.?exhaust|overloaded|capacity|timeout/i.test(msg)
  const quotaDaily = status === 402 || /daily|per.?day|quota exceeded|insufficient_quota|resource exhausted/i.test(msg)
  const nonCapacity = !capacity && (status === 400 || status === 401 || status === 403 || status === 404 || status === 422 || /safety|blocked|invalid|bad request/i.test(msg))
  return { capacity, quotaDaily, retryAfterMs, nonCapacity }
}

function cooldownUntil(state: ProviderStateRow | null | undefined, kind: 'capacity' | 'quota', retryAfterMs?: number): string {
  if (retryAfterMs && retryAfterMs > 0) return new Date(Date.now() + Math.min(retryAfterMs, 24 * 60 * 60 * 1000)).toISOString()
  if (kind === 'quota') {
    // wait until next UTC day
    const now = new Date()
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 5))
    return next.toISOString()
  }
  const failures = Math.max(1, (state?.consecutive_failures || 0) + 1)
  const mins = failures <= 1 ? 1 : failures === 2 ? 5 : 30
  return new Date(Date.now() + mins * 60 * 1000).toISOString()
}

async function recordUsage(sb: any, payload: any) {
  try { await sb.from('ai_usage').insert(payload) } catch { /* best effort */ }
}

async function bumpProviderUsage(sb: any, providerId: string, tokens = 0) {
  try { await sb.rpc('llm_provider_bump_usage', { p_provider_id: providerId, p_tokens: Math.max(0, Math.round(tokens || 0)) }) } catch { /* best effort */ }
}

async function recordProviderFailure(sb: any, providerId: string, error: string, until: string | null) {
  try { await sb.rpc('llm_provider_record_failure', { p_provider_id: providerId, p_error: (error || '').slice(0, 400), p_cooldown_until: until }) } catch { /* best effort */ }
}

async function recordProviderSuccess(sb: any, providerId: string) {
  try { await sb.rpc('llm_provider_record_success', { p_provider_id: providerId }) } catch { /* best effort */ }
}

function trimMessages(messages: ChatMessage[], maxChars = 12000): ChatMessage[] {
  // simple char-based trim from the start, keep system out (system passed separately)
  const out = [...messages]
  let total = out.reduce((s, m) => s + m.content.length, 0)
  while (out.length > 2 && total > maxChars) {
    const removed = out.shift()
    total -= removed?.content.length || 0
  }
  return out
}

export async function routeAndStream(opts: {
  sb: any
  mode: Mode
  system: string
  messages: ChatMessage[]
  maxTokens: number
  temperature?: number
  allowTrainingProviders: boolean
  userId?: string | null
  conversationId?: string | null
  forceProviderId?: string | null
}): Promise<RouteResult> {
  const { sb, mode, system, allowTrainingProviders } = opts
  const firstTokenTimeoutMs = mode === 'voice' ? 5000 : 10000
  const temperature = typeof opts.temperature === 'number' ? opts.temperature : 0.4

  const [{ data: providersData }, { data: statesData }] = await Promise.all([
    sb.from('llm_providers').select('*'),
    sb.from('llm_provider_state').select('*'),
  ])
  const providers = (providersData || []) as ProviderRow[]
  const states = new Map<string, ProviderStateRow>()
  for (const s of (statesData || []) as ProviderStateRow[]) states.set(s.provider_id, s)

  let candidates = providers
    .filter(p => p.enabled)
    .filter(p => !!p.approved_at)
    .filter(p => allowTrainingProviders ? true : !p.trains_on_data)
    .filter(p => !isInCooldown(states.get(p.id)))
    .filter(p => underLimit(states.get(p.id), p))
    .sort((a, b) => (mode === 'voice' ? a.priority_voice - b.priority_voice : a.priority_text - b.priority_text))

  if (opts.forceProviderId) {
    const forced = providers.find(p => p.id === opts.forceProviderId)
    candidates = forced ? [forced] : []
  }

  // Ensure mock is last-resort candidate if available and nothing else qualifies
  if (!candidates.length) {
    const mock = providers.find(p => p.id === 'mock' || p.adapter === 'mock')
    if (mock) candidates.push(mock)
  }

  if (!candidates.length) {
    async function* none() {
      yield { type: 'error' as const, message: 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.' }
    }
    return { stream: none(), meta: {} }
  }

  async function* run(): RouteResult['stream'] {
    let failoverCount = 0
    let lastNonCapacity: any = null
    const trimmedMessages = trimMessages(opts.messages)

    for (let i = 0; i < candidates.length; i++) {
      const provider = candidates[i]
      const state = states.get(provider.id) || null
      const apiKey = getSecretForProvider(provider)
      // if non-mock provider requires key but missing, skip transparently
      if (provider.adapter !== 'mock' && provider.secret_name && !apiKey) {
        failoverCount++
        continue
      }
      const adapter = createAdapter(provider, apiKey)
      const ac = new AbortController()
      let started = false
      let firstTokenTimer: any = null
      let fullText = ''
      let promptTokens: number | undefined
      let completionTokens: number | undefined
      const startedAt = Date.now()
      try {
        const iter = adapter.stream({ system, messages: trimmedMessages, maxTokens: opts.maxTokens, temperature, signal: ac.signal })
        const first = await Promise.race([
          iter.next(),
          new Promise<{ timeout: true }>((resolve) => { firstTokenTimer = setTimeout(() => resolve({ timeout: true }), firstTokenTimeoutMs) }),
        ])
        if (firstTokenTimer) clearTimeout(firstTokenTimer)
        if ((first as any).timeout) {
          ac.abort()
          await recordProviderFailure(sb, provider.id, 'first_token_timeout', cooldownUntil(state, 'capacity'))
          await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, success: false, error_kind: 'timeout', failover_count: failoverCount })
          failoverCount++
          continue
        }
        started = true
        await bumpProviderUsage(sb, provider.id, 0)
        const handleChunk = async function* (chunk: any) {
          if (chunk?.text) {
            fullText += chunk.text
            yield { type: 'delta' as const, text: chunk.text }
          }
          if (chunk?.usage) {
            promptTokens = chunk.usage.promptTokens ?? promptTokens
            completionTokens = chunk.usage.completionTokens ?? completionTokens
          }
        }
        const firstChunk = (first as IteratorResult<any>).value
        if (firstChunk && !firstChunk.done) {
          for await (const ev of handleChunk(firstChunk)) yield ev
        } else if (firstChunk?.done) {
          // empty completion, treat as success-ish
        }
        if (!(firstChunk && firstChunk.done)) {
          for await (const chunk of iter) {
            if (chunk?.done) {
              promptTokens = chunk?.usage?.promptTokens ?? promptTokens
              completionTokens = chunk?.usage?.completionTokens ?? completionTokens
              break
            }
            for await (const ev of handleChunk(chunk)) yield ev
          }
        }
        const finalText = normalizeForMode(mode, fullText)
        await recordProviderSuccess(sb, provider.id)
        await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, prompt_tokens: promptTokens || null, completion_tokens: completionTokens || null, failover_count: failoverCount, success: true })
        yield { type: 'done' as const, text: finalText, providerId: provider.id, model: provider.model, failoverCount, promptTokens, completionTokens }
        return
      } catch (e: any) {
        if (started) {
          // Mid-stream failure: do not silently switch.
          await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, prompt_tokens: promptTokens || null, completion_tokens: completionTokens || null, failover_count: failoverCount, success: false, error_kind: 'mid_stream' })
          yield { type: 'error' as const, message: 'The tutor response was interrupted. Please try again.', retryable: true, midStream: true, providerId: provider.id, failoverCount }
          return
        }
        const cls = classifyError(e)
        if (cls.capacity) {
          await recordProviderFailure(sb, provider.id, String(e?.message || e?.status || 'capacity_error'), cooldownUntil(state, cls.quotaDaily ? 'quota' : 'capacity', cls.retryAfterMs))
          await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, success: false, error_kind: cls.quotaDaily ? 'quota' : 'capacity', failover_count: failoverCount })
          failoverCount++
          continue
        }
        if (cls.nonCapacity) {
          lastNonCapacity = e
          // do not cool down; try next provider once, then friendly error
          await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, success: false, error_kind: 'non_capacity', failover_count: failoverCount })
          // try next candidate once (continue loop)
          failoverCount++
          continue
        }
        // unknown error before start: treat as capacity-like failover
        await recordProviderFailure(sb, provider.id, String(e?.message || 'error'), cooldownUntil(state, 'capacity'))
        await recordUsage(sb, { user_id: opts.userId || null, conversation_id: opts.conversationId || null, provider_id: provider.id, model: provider.model, latency_ms: Date.now() - startedAt, success: false, error_kind: 'unknown', failover_count: failoverCount })
        failoverCount++
        continue
      }
    }

    if (lastNonCapacity) {
      yield { type: 'error' as const, message: 'I could not answer that request right now. Please try rephrasing your question about this lesson.', retryable: false }
      return
    }
    yield { type: 'error' as const, message: 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.', retryable: true }
  }

  return { stream: run(), meta: {} }
}
