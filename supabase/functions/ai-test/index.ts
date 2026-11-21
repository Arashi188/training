import { createAdminClient, createUserClient } from '../_shared/db.ts'
import { routeAndStream } from '../_shared/router.ts'

function corsHeaders(origin: string | null) {
  const allowed = Deno.env.get('SITE_ORIGIN') || Deno.env.get('APP_ORIGIN') || ''
  const ok = origin && allowed && origin === allowed
  return {
    'Access-Control-Allow-Origin': ok ? origin! : (allowed || '*'),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}
function json(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) } })
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json({ ok: false, message: 'Method not allowed.' }, 405, origin)

  try {
    const authHeader = req.headers.get('Authorization') || ''
    if (!authHeader.startsWith('Bearer ')) return json({ ok: false, message: 'Please sign in.' }, 401, origin)
    const userClient = createUserClient(authHeader)
    const { data: ud, error: ue } = await userClient.auth.getUser()
    if (ue || !ud?.user) return json({ ok: false, message: 'Please sign in.' }, 401, origin)

    const sb = createAdminClient()
    const { data: profile } = await sb.from('profiles').select('role').eq('id', ud.user.id).maybeSingle()
    const role = (profile as any)?.role
    if (role !== 'super_admin') return json({ ok: false, message: 'Super admin access required.' }, 403, origin)

    const body = await req.json().catch(() => ({}))
    const providerId = typeof body?.providerId === 'string' ? body.providerId : null

    const started = Date.now()
    // Harmless prompt through router; force selected provider by temporarily preferring it via env? Easier: call router normally and report.
    // We try a tiny prompt and report status/latency only.
    const routed = await routeAndStream({
      sb,
      mode: 'text',
      system: 'You are a helpful assistant. Reply briefly.',
      messages: [{ role: 'user', content: 'Reply with the word OK.' }],
      maxTokens: 16,
      temperature: 0,
      allowTrainingProviders: true,
      userId: ud.user.id,
      conversationId: null,
      forceProviderId: providerId || undefined,
    } as any)

    let text = ''
    for await (const ev of routed.stream as any) {
      if (ev.type === 'delta') text += ev.text || ''
      if (ev.type === 'done') text = ev.text || text
      if (ev.type === 'error') return json({ ok: false, latencyMs: Date.now() - started, message: 'Provider test failed. Check provider configuration.' }, 200, origin)
    }
    return json({ ok: true, latencyMs: Date.now() - started, message: text.trim() ? 'Connection OK.' : 'Connection OK (empty response).' }, 200, origin)
  } catch {
    return json({ ok: false, message: 'Provider test failed. Check provider configuration.' }, 200, origin)
  }
})
