import { supabase, supabaseConfigured } from '../supabase/client'

export type TutorMode = 'text' | 'voice'
export type TutorPersona = 'calm_teacher' | 'study_buddy' | 'scholar'

export type TutorSSEEvent =
  | { type: 'meta'; conversationId: string | null }
  | { type: 'delta'; text: string }
  | { type: 'done'; text: string; conversationId: string | null; failoverCount?: number }
  | { type: 'error'; message: string; retryable?: boolean; midStream?: boolean }

export function tutorMockEnabled() {
  const v = String(import.meta.env.VITE_TUTOR_MOCK || '').toLowerCase()
  return v === 'true' || v === '1'
}

async function* mockTutorStream(question: string, mode: TutorMode): AsyncGenerator<TutorSSEEvent> {
  const convId = crypto.randomUUID()
  yield { type: 'meta', conversationId: convId }
  const answer = mode === 'voice'
    ? `Good question. Based on this lesson, ${question.toLowerCase().includes('quiz') ? 'let us try a quick check. What is the main idea of this lesson? Answer in your own words.' : 'here is a simple explanation. Focus on the key idea in this section and try to say it back in your own words.'}`
    : `Here is a lesson-grounded answer (mock mode):\n\n${question.toLowerCase().includes('quiz') ? 'Quiz me:\n1) What is the main idea of this lesson?\n2) Give one example from the lesson.\n3) What would you apply first?\n\nReply with your answers and I will check them.' : 'I can explain this from the lesson content. The key point is to focus on what the lesson says, break it into simple steps, and connect it to an example. If you want, ask me to explain simply, give an example, summarise, or quiz you.'}`
  const chunks = answer.match(/.{1,24}(\s|$)/g) || [answer]
  let full = ''
  for (const c of chunks) {
    full += c
    yield { type: 'delta', text: c }
    await new Promise(r => setTimeout(r, 15))
  }
  yield { type: 'done', text: full, conversationId: convId, failoverCount: 0 }
}

export async function* streamTutorResponse(params: {
  lessonId: string
  messages: { role: 'user' | 'assistant'; content: string }[]
  mode?: TutorMode
  focus?: string
  persona?: TutorPersona
  conversationId?: string | null
  signal?: AbortSignal
}): AsyncGenerator<TutorSSEEvent> {
  const mode = params.mode || 'text'

  // If not explicitly mocked, we still try the real endpoint; on missing-key/provider-unapproved
  // backend behavior, the server returns a friendly error. VITE_TUTOR_MOCK forces mock.
  if (tutorMockEnabled()) {
    for await (const ev of mockTutorStream(params.messages.filter(m=>m.role==='user').slice(-1)[0]?.content || 'this lesson', mode)) yield ev
    return
  }

  if (!supabaseConfigured || !supabase) {
    for await (const ev of mockTutorStream(params.messages.filter(m=>m.role==='user').slice(-1)[0]?.content || 'this lesson', mode)) yield ev
    return
  }

  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) {
    yield { type: 'error', message: 'Please sign in to use the tutor.', retryable: false }
    return
  }

  const base = (import.meta.env.VITE_SUPABASE_URL as string || '').replace(/\/$/, '')
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string || ''
  const res = await fetch(`${base}/functions/v1/lesson-tutor`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'apikey': anon,
    },
    body: JSON.stringify({
      lessonId: params.lessonId,
      messages: params.messages.slice(-10),
      mode,
      focus: params.focus || undefined,
      persona: params.persona || 'calm_teacher',
      conversationId: params.conversationId || undefined,
    }),
    signal: params.signal,
  })

  if (!res.ok) {
    let msg = 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.'
    try { const j = await res.json(); if (j?.error) msg = String(j.error) } catch {}
    yield { type: 'error', message: msg, retryable: res.status >= 500 || res.status === 429 }
    return
  }

  if (!res.body) { yield { type: 'error', message: 'No response from tutor.', retryable: true }; return }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let eventName = 'message'
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const chunk = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      const lines = chunk.split(/\r?\n/)
      let dataLines: string[] = []
      eventName = 'message'
      for (const line of lines) {
        if (line.startsWith('event:')) eventName = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart())
      }
      const dataStr = dataLines.join('\n')
      if (!dataStr) continue
      try {
        const data = JSON.parse(dataStr)
        if (eventName === 'meta') yield { type: 'meta', conversationId: data.conversationId ?? null }
        else if (eventName === 'delta') yield { type: 'delta', text: String(data.text || '') }
        else if (eventName === 'done') yield { type: 'done', text: String(data.text || ''), conversationId: data.conversationId ?? null, failoverCount: Number(data.failoverCount || 0) }
        else if (eventName === 'error') yield { type: 'error', message: String(data.message || 'Tutor error'), retryable: !!data.retryable, midStream: !!data.midStream }
      } catch { /* ignore bad chunk */ }
    }
  }
}

export async function deleteTutorConversation(conversationId: string) {
  if (!supabase) throw new Error('Service not configured')
  // Soft-delete for privacy/retention model; RLS must allow own-row update/delete.
  const { error } = await supabase.from('ai_conversations').update({ deleted_at: new Date().toISOString() }).eq('id', conversationId)
  if (error) throw error
}

export async function submitTutorFeedback(input: { conversationId?: string | null; messageId?: string | null; thumbs: 'up' | 'down'; note?: string; shareWithCollege?: boolean }) {
  if (!supabase) throw new Error('Service not configured')
  const { data: sess } = await supabase.auth.getSession()
  const userId = sess.session?.user?.id
  if (!userId) throw new Error('Please sign in')
  const { error } = await supabase.from('ai_feedback').insert({
    user_id: userId,
    conversation_id: input.conversationId || null,
    message_id: input.messageId || null,
    thumbs: input.thumbs,
    note: input.note || null,
    share_with_college: !!input.shareWithCollege,
  })
  if (error) throw error
}
