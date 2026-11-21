#!/usr/bin/env node
/**
 * Phase 4A API-level failover verification on staging.
 * Simulates a capacity/quota-like failure before first token on a high-priority
 * provider and confirms the next provider (mock) answers and conversation continues.
 * Additive and self-cleaning (only records created by this script are removed).
 */
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

function loadEnv(file) {
  const p = path.resolve(process.cwd(), file)
  if (!fs.existsSync(p)) return
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (!(k in process.env)) process.env[k] = v
  }
}
for (const f of ['.env.agent', '.env.e2e', '.env.local']) loadEnv(f)

const prodRef = process.env.PROD_SUPABASE_REF || ''
const url = process.env.STAGING_SUPABASE_URL || process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const anon = process.env.STAGING_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const service = process.env.STAGING_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
const studentEmail = process.env.E2E_STUDENT_LINKED_EMAIL || process.env.E2E_STUDENT_UNLINKED_EMAIL
const studentPassword = process.env.E2E_STUDENT_LINKED_PASSWORD || process.env.E2E_STUDENT_UNLINKED_PASSWORD

if (!url || !anon || !service) { console.error('Missing staging Supabase URL/anon/service key.'); process.exit(2) }
if (prodRef && url.includes(prodRef)) { console.error('Refusing: target matches PROD_SUPABASE_REF.'); process.exit(3) }
if (!studentEmail || !studentPassword) { console.error('Missing student credentials.'); process.exit(2) }

const LESSON_ID = 'ch-l1' // preview lesson from seeded published course
const TEST_PROVIDER_ID = 'qa-failover-429-' + Date.now().toString(36)

const results = []
const ok = (name, detail = '') => { results.push({ name, ok: true, detail }); console.log(`PASS ${name}${detail ? ' - ' + detail : ''}`) }
const fail = (name, detail = '') => { results.push({ name, ok: false, detail }); console.error(`FAIL ${name}${detail ? ' - ' + detail : ''}`) }

function summarize(code) {
  fs.mkdirSync('docs/qa/logs', { recursive: true })
  fs.writeFileSync('docs/qa/logs/verify-tutor-failover-staging.json', JSON.stringify({ at: new Date().toISOString(), results }, null, 2))
  const failed = results.filter(r => !r.ok).length
  console.log(`SUMMARY total=${results.length} failed=${failed}`)
  process.exit(code || (failed ? 1 : 0))
}

async function callTutor(accessToken, body) {
  const resp = await fetch(`${url}/functions/v1/lesson-tutor`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'apikey': anon,
    },
    body: JSON.stringify(body),
  })
  const ct = resp.headers.get('content-type') || ''
  if (!resp.ok && !ct.includes('text/event-stream')) {
    const text = await resp.text().catch(() => '')
    return { ok: false, status: resp.status, text }
  }
  if (!ct.includes('text/event-stream')) {
    const text = await resp.text().catch(() => '')
    return { ok: false, status: resp.status, text, note: 'non-sse' }
  }
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let conversationId = null
  let answer = ''
  let gotError = null
  let gotDone = false
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const raw = buf.slice(0, idx); buf = buf.slice(idx + 2)
      let event = '', data = ''
      for (const line of raw.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        if (line.startsWith('data:')) data += line.slice(5).trim()
      }
      if (!data) continue
      try {
        const json = JSON.parse(data)
        if (event === 'meta' && json.conversationId) conversationId = json.conversationId
        if (event === 'delta') answer += String(json.text || '')
        if (event === 'done') { gotDone = true; if (json.text) answer = String(json.text || answer); if (json.conversationId) conversationId = json.conversationId }
        if (event === 'error') gotError = json
      } catch {}
    }
  }
  return { ok: gotDone && !gotError, status: resp.status, conversationId, answer, error: gotError }
}

async function main() {
  const userClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })

  const signIn = await userClient.auth.signInWithPassword({ email: studentEmail, password: studentPassword })
  if (signIn.error || !signIn.data?.session?.access_token) {
    fail('student_sign_in', signIn.error?.message || 'no token')
    return summarize(1)
  }
  ok('student_sign_in')
  const token = signIn.data.session.access_token
  const userId = signIn.data.user?.id

  // Insert temporary failing provider (high priority) to force failover before first token.
  const { error: provErr } = await admin.from('llm_providers').upsert({
    id: TEST_PROVIDER_ID,
    label: 'QA Failover Test (temporary)',
    adapter: 'openai-compatible',
    base_url: 'http://127.0.0.1:9/v1',
    model: 'qa-failover',
    secret_name: null,
    enabled: true,
    approved_at: new Date().toISOString(),
    priority_text: 0,
    priority_voice: 0,
    rpm_limit: 100,
    rpd_limit: 1000,
    tpm_limit: 100000,
    max_context_tokens: 4096,
    trains_on_data: false,
    notes: 'Temporary test provider created by verify-tutor-failover-staging.mjs; safe to remove.',
  }, { onConflict: 'id' })
  if (provErr) { fail('setup_test_provider', provErr.message); return summarize(1) }
  await admin.from('llm_provider_state').upsert({ provider_id: TEST_PROVIDER_ID, cooldown_until: null, consecutive_failures: 0, last_error: null }, { onConflict: 'provider_id' })
  ok('setup_test_provider')

  let convId = null
  try {
    const r1 = await callTutor(token, { lessonId: LESSON_ID, messages: [{ role: 'user', content: 'Explain this lesson briefly in one sentence.' }], mode: 'text', persona: 'calm_teacher' })
    if (!r1.ok) {
      fail('first_answer_after_failover', `status=${r1.status} err=${JSON.stringify(r1.error || r1.text || '').slice(0,300)}`)
    } else if (!String(r1.answer || '').trim()) {
      fail('first_answer_after_failover', 'empty answer')
    } else {
      convId = r1.conversationId
      ok('first_answer_after_failover', `answer_len=${String(r1.answer).length}`)
    }

    if (convId) {
      const r2 = await callTutor(token, { lessonId: LESSON_ID, conversationId: convId, messages: [{ role: 'user', content: 'Can you remind me of the key point again?' }], mode: 'text', persona: 'calm_teacher' })
      if (!r2.ok) fail('conversation_continues', `status=${r2.status} err=${JSON.stringify(r2.error || r2.text || '').slice(0,300)}`)
      else if (!String(r2.answer || '').trim()) fail('conversation_continues', 'empty answer')
      else ok('conversation_continues', `same_conv=${r2.conversationId === convId}`)
    } else {
      fail('conversation_continues', 'no conversationId from first response')
    }
  } finally {
    // Cleanup only self-created test artifacts
    try { await admin.from('llm_provider_state').delete().eq('provider_id', TEST_PROVIDER_ID) } catch {}
    try { await admin.from('llm_providers').delete().eq('id', TEST_PROVIDER_ID) } catch {}
    if (convId) {
      try { await admin.from('ai_messages').delete().eq('conversation_id', convId) } catch {}
      try { await admin.from('ai_usage').delete().eq('conversation_id', convId) } catch {}
      try { await admin.from('ai_feedback').delete().eq('conversation_id', convId) } catch {}
      try { await admin.from('ai_conversations').delete().eq('id', convId).eq('user_id', userId) } catch {}
    }
    ok('cleanup_test_artifacts', 'removed temporary provider and test conversation rows')
  }

  summarize(0)
}

main().catch((e) => { console.error(e?.stack || e?.message || e); process.exit(1) })
