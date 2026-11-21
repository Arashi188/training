// Deno tests for Phase 4A router (mocked providers and Supabase client).
// Run: deno test --allow-env supabase/functions/_shared/router_test.ts

import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { routeAndStream } from './router.ts'

// Minimal mock Supabase client
function mockSb({ providers, states, settings }: any) {
  const usage: any[] = []
  const failures: any[] = []
  const successes: any[] = []
  const bumps: any[] = []
  return {
    _usage: usage, _failures: failures, _successes: successes, _bumps: bumps,
    from(table: string) {
      return {
        select() {
          return {
            async then(resolve: any) { resolve({ data: table === 'llm_providers' ? providers : table === 'llm_provider_state' ? states : [], error: null }) },
          } as any
        },
        insert(row: any) { if (table === 'ai_usage') usage.push(row); return Promise.resolve({ error: null }) },
      }
    },
    rpc(fn: string, args: any) {
      if (fn === 'llm_provider_record_failure') failures.push(args)
      if (fn === 'llm_provider_record_success') successes.push(args)
      if (fn === 'llm_provider_bump_usage') bumps.push(args)
      return Promise.resolve({ data: null, error: null })
    },
  }
}

// Mock adapter factory by monkey-patching global behavior is hard; instead test with mock provider rows.
// The real router uses createAdapter/getSecretForProvider which reads Deno.env and returns mock adapter for adapter='mock'.
// So we can rely on mock providers for most scenarios.

Deno.test('all providers down/unavailable returns friendly busy message', async () => {
  const sb = mockSb({ providers: [], states: [], settings: {} })
  const res = await routeAndStream({ sb, mode: 'text', system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 100, allowTrainingProviders: false })
  let msg = ''
  for await (const ev of res.stream as any) { if (ev.type === 'error') msg = ev.message }
  assert(msg.includes('tutor is busy'), `expected busy message, got: ${msg}`)
})

Deno.test('mock provider answers when no real providers qualify', async () => {
  const providers = [
    { id: 'mock', label: 'Mock', adapter: 'mock', base_url: null, model: 'mock', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 999, priority_voice: 999, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
  ]
  const sb = mockSb({ providers, states: [], settings: {} })
  const res = await routeAndStream({ sb, mode: 'text', system: '<<<LESSON_START>>>Lesson about chaplaincy.<<<LESSON_END>>>', messages: [{ role: 'user', content: 'What is this about?' }], maxTokens: 200, allowTrainingProviders: false })
  let text = ''
  let done = false
  for await (const ev of res.stream as any) { if (ev.type === 'delta') text += ev.text; if (ev.type === 'done') { done = true; text = ev.text || text } }
  assert(done, 'expected done')
  assert(text.length > 0, 'expected answer text')
})

Deno.test('unapproved provider is skipped (mock answers)', async () => {
  const providers = [
    { id: 'real1', label: 'Real', adapter: 'mock', base_url: null, model: 'm', secret_name: null, enabled: true, approved_at: null, priority_text: 1, priority_voice: 1, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
    { id: 'mock', label: 'Mock', adapter: 'mock', base_url: null, model: 'mock', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 999, priority_voice: 999, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
  ]
  const sb = mockSb({ providers, states: [], settings: {} })
  const res = await routeAndStream({ sb, mode: 'text', system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 100, allowTrainingProviders: false })
  let providerId = ''
  for await (const ev of res.stream as any) { if (ev.type === 'done') providerId = ev.providerId }
  assertEquals(providerId, 'mock')
})

Deno.test('training provider disallowed when ai_allow_training_providers is false', async () => {
  const providers = [
    { id: 'trainy', label: 'Trainy', adapter: 'mock', base_url: null, model: 'm', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 1, priority_voice: 1, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: true, notes: null },
    { id: 'mock', label: 'Mock', adapter: 'mock', base_url: null, model: 'mock', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 999, priority_voice: 999, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
  ]
  const sb = mockSb({ providers, states: [], settings: {} })
  const res = await routeAndStream({ sb, mode: 'text', system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 100, allowTrainingProviders: false })
  let providerId = ''
  for await (const ev of res.stream as any) { if (ev.type === 'done') providerId = ev.providerId }
  assertEquals(providerId, 'mock')
})

Deno.test('provider in cooldown is skipped', async () => {
  const future = new Date(Date.now() + 60_000).toISOString()
  const providers = [
    { id: 'cool', label: 'Cool', adapter: 'mock', base_url: null, model: 'm', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 1, priority_voice: 1, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
    { id: 'mock', label: 'Mock', adapter: 'mock', base_url: null, model: 'mock', secret_name: null, enabled: true, approved_at: new Date().toISOString(), priority_text: 999, priority_voice: 999, rpm_limit: null, rpd_limit: null, tpm_limit: null, max_context_tokens: 8192, trains_on_data: false, notes: null },
  ]
  const states = [{ provider_id: 'cool', cooldown_until: future, minute_count: 0, day_count: 0, minute_token_count: 0, consecutive_failures: 1, last_error: 'x', last_success_at: null, minute_window_start: null, day_window_start: null, updated_at: new Date().toISOString() }]
  const sb = mockSb({ providers, states, settings: {} })
  const res = await routeAndStream({ sb, mode: 'text', system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 100, allowTrainingProviders: false })
  let providerId = ''
  for await (const ev of res.stream as any) { if (ev.type === 'done') providerId = ev.providerId }
  assertEquals(providerId, 'mock')
})
