import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'
import { createAdminClient, createUserClient } from '../_shared/db.ts'
import { buildSystemPrompt, normalizeForMode, type Persona, type TutorMode } from '../_shared/prompt.ts'
import { routeAndStream } from '../_shared/router.ts'

const BodySchema = z.object({
  lessonId: z.string().min(1).max(200),
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    content: z.string().min(1).max(500),
  })).max(10),
  mode: z.enum(['text', 'voice']).default('text'),
  focus: z.string().max(200).optional(),
  persona: z.enum(['calm_teacher', 'study_buddy', 'scholar']).optional().default('calm_teacher'),
  conversationId: z.string().uuid().optional(),
})

function corsHeaders(origin: string | null) {
  const allowed = Deno.env.get('SITE_ORIGIN') || Deno.env.get('APP_ORIGIN') || ''
  const ok = origin && allowed && origin === allowed
  return {
    'Access-Control-Allow-Origin': ok ? origin! : (allowed || ''),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

function jsonResponse(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  })
}

function sseHeaders(origin: string | null) {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    ...corsHeaders(origin),
  }
}

function sendSSE(controller: ReadableStreamDefaultController, event: string, data: unknown) {
  const enc = new TextEncoder()
  controller.enqueue(enc.encode(`event: ${event}\n`))
  controller.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`))
}

function blocksToText(blocks: any[]): string {
  const lines: string[] = []
  const walk = (b: any) => {
    if (!b || typeof b !== 'object') return
    const t = b.type
    if (t === 'heading') {
      const level = b.level || 2
      const text = String(b.text || '').trim()
      if (text) lines.push(`Section: ${text}`)
    } else if (t === 'paragraph') {
      const text = String(b.text || b.content || '').trim()
      if (text) lines.push(text)
    } else if (t === 'list') {
      const items = Array.isArray(b.items) ? b.items : []
      for (const it of items) {
        const text = typeof it === 'string' ? it : String(it?.text || it?.content || '').trim()
        if (text) lines.push(`- ${text}`)
      }
    } else if (t === 'takeaway' || t === 'note') {
      const title = String(b.title || '').trim()
      const text = String(b.text || b.content || '').trim()
      if (title) lines.push(`Note: ${title}`)
      if (text) lines.push(text)
    } else if (t === 'code') {
      const caption = String(b.filename || b.caption || b.language || '').trim()
      lines.push(caption ? `Code example (${caption}) follows.` : 'A code example follows.')
    } else if (t === 'quiz') {
      const q = b.quiz || b
      const question = String(q.question || '').trim()
      const options = Array.isArray(q.options) ? q.options : []
      if (question) lines.push(`Quiz question: ${question}`)
      options.forEach((o: any, i: number) => {
        const text = typeof o === 'string' ? o : String(o?.text || o?.label || o?.content || '').trim()
        if (text) lines.push(`Option ${i + 1}: ${text}`)
      })
      lines.push('(Do not reveal the correct answer; help the learner think through it.)')
    } else if (t === 'diagram') {
      const caption = String(b.caption || '').trim()
      const alt = String(b.alt || '').trim()
      const items = Array.isArray(b.items) ? b.items.map((i: any) => `${i?.label || ''}${i?.text ? `: ${i.text}` : ''}`).join('. ') : ''
      lines.push(`Diagram${caption ? `: ${caption}` : ''}${alt ? `. ${alt}` : ''}${items ? `. ${items}` : ''}`)
    } else if (t === 'divider') {
      // skip
    } else if (typeof b.text === 'string') {
      const text = b.text.trim()
      if (text) lines.push(text)
    }
    if (Array.isArray(b.children)) b.children.forEach(walk)
  }
  for (const b of blocks || []) walk(b)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

async function loadLessonContext(sb: any, lessonId: string) {
  // lessonId may be external_id or uuid
  const byExternal = await sb.from('lessons').select('id,course_id,chapter_id,external_id,title,is_preview,blocks,position').eq('external_id', lessonId).maybeSingle()
  let lesson = byExternal.data
  if (!lesson) {
    const byId = await sb.from('lessons').select('id,course_id,chapter_id,external_id,title,is_preview,blocks,position').eq('id', lessonId).maybeSingle()
    lesson = byId.data
  }
  if (!lesson) return null
  const [{ data: course }, { data: chapter }] = await Promise.all([
    sb.from('courses').select('id,external_id,slug,title,status,is_published,price_ngn,level,category').eq('id', lesson.course_id).maybeSingle(),
    sb.from('chapters').select('id,external_id,title,position').eq('id', lesson.chapter_id).maybeSingle(),
  ])
  if (!course) return null
  return { lesson, course, chapter }
}

async function checkAccess(sb: any, userId: string, ctx: any): Promise<{ allowed: boolean; reason?: string }> {
  const { lesson, course } = ctx
  if (course.status !== 'published') return { allowed: false, reason: 'unavailable' }
  if (lesson.is_preview) return { allowed: true }
  // free course
  if (Number(course.price_ngn || 0) === 0) return { allowed: true }
  // course_access by course uuid and user id
  const { data } = await sb.from('course_access').select('id').eq('course_id', course.id).eq('user_id', userId).maybeSingle()
  if (data) return { allowed: true }
  return { allowed: false, reason: 'no_access' }
}

async function getSetting(sb: any, key: string, fallback: any) {
  try {
    const { data } = await sb.from('site_settings').select('value').eq('key', key).maybeSingle()
    if (!data) return fallback
    return (data as any).value ?? fallback
  } catch { return fallback }
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  const allowedOrigin = Deno.env.get('SITE_ORIGIN') || Deno.env.get('APP_ORIGIN') || ''
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) })
  }
  if (allowedOrigin && origin && origin !== allowedOrigin) {
    return jsonResponse({ error: 'Origin not allowed.' }, 403, origin)
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405, origin)
  }

  try {
    const authHeader = req.headers.get('Authorization') || ''
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Please sign in to use the tutor.' }, 401, origin)
    }
    const userClient = createUserClient(authHeader)
    const { data: userData, error: userErr } = await userClient.auth.getUser()
    if (userErr || !userData?.user) {
      return jsonResponse({ error: 'Please sign in to use the tutor.' }, 401, origin)
    }
    const user = userData.user
    const bodyJson = await req.json().catch(() => null)
    const parsed = BodySchema.safeParse(bodyJson)
    if (!parsed.success) {
      return jsonResponse({ error: 'Invalid request.' }, 400, origin)
    }
    const { lessonId, messages, mode, focus, persona, conversationId } = parsed.data
    if (!messages.length) return jsonResponse({ error: 'Please enter a question.' }, 400, origin)

    const sb = createAdminClient()

    const aiEnabled = await getSetting(sb, 'ai_enabled', true)
    if (aiEnabled === false) {
      return jsonResponse({ error: 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.' }, 503, origin)
    }
    const allowTraining = !!(await getSetting(sb, 'ai_allow_training_providers', false))
    const dailyCap = Number(await getSetting(sb, 'ai_daily_message_cap', 40)) || 40

    // Per-user daily cap
    try {
      const { data: count } = await sb.rpc('ai_user_message_count_today', { p_user_id: user.id })
      if (Number(count || 0) >= dailyCap) {
        return jsonResponse({ error: 'You have reached today’s tutor limit. Please try again tomorrow.' }, 429, origin)
      }
    } catch { /* allow if cap check fails */ }

    const ctx = await loadLessonContext(sb, lessonId)
    if (!ctx) return jsonResponse({ error: 'Lesson not found.' }, 404, origin)
    const access = await checkAccess(sb, user.id, ctx)
    if (!access.allowed) {
      return jsonResponse({ error: access.reason === 'no_access' ? 'You do not have access to this lesson.' : 'This lesson is not available.' }, 403, origin)
    }

    const lessonText = [
      `Course: ${ctx.course.title}`,
      ctx.chapter?.title ? `Chapter: ${ctx.chapter.title}` : null,
      `Lesson: ${ctx.lesson.title}`,
      '',
      blocksToText(Array.isArray(ctx.lesson.blocks) ? ctx.lesson.blocks : []),
    ].filter(Boolean).join('\n')
    if (!lessonText.trim()) return jsonResponse({ error: 'Lesson content is not available right now.' }, 400, origin)

    // Conversation continuity (server-side)
    let convId = conversationId || null
    if (convId) {
      const { data: conv } = await sb.from('ai_conversations').select('id,user_id,deleted_at').eq('id', convId).maybeSingle()
      if (!conv || (conv as any).user_id !== user.id || (conv as any).deleted_at) convId = null
    }
    if (!convId) {
      const { data: convIns } = await sb.from('ai_conversations').insert({
        user_id: user.id,
        lesson_id: ctx.lesson.external_id || String(ctx.lesson.id),
        course_id: ctx.course.external_id || String(ctx.course.id),
        persona: persona || 'calm_teacher',
      }).select('id').single()
      convId = convIns?.id || null
    } else {
      await sb.from('ai_conversations').update({ updated_at: new Date().toISOString() }).eq('id', convId)
    }

    // Load recent history from DB for continuity
    let history: { role: 'user'|'assistant'; content: string }[] = []
    if (convId) {
      const { data: hist } = await sb.from('ai_messages').select('role,content').eq('conversation_id', convId).order('created_at', { ascending: true }).limit(20)
      history = ((hist || []) as any[]).filter(m => m.role === 'user' || m.role === 'assistant').map(m => ({ role: m.role, content: String(m.content || '') }))
    }
    // Use provided messages as current turn; prefer client last user message as source of truth for this request
    const clientMsgs = messages.map(m => ({ role: m.role as 'user'|'assistant', content: m.content }))
    const merged = [...history]
    // append any client messages not obviously duplicated at tail
    for (const m of clientMsgs) {
      const last = merged[merged.length - 1]
      if (!last || last.role !== m.role || last.content !== m.content) merged.push(m)
    }
    const capped = merged.slice(-10)

    // Persist latest user message
    const lastUser = [...clientMsgs].reverse().find(m => m.role === 'user')
    if (convId && lastUser) {
      await sb.from('ai_messages').insert({ conversation_id: convId, user_id: user.id, role: 'user', content: lastUser.content, mode, focus: focus || null })
    }

    const system = buildSystemPrompt(mode as TutorMode, (persona || 'calm_teacher') as Persona, lessonText, focus)
    const maxTokens = mode === 'voice' ? 300 : 700

    const routed = await routeAndStream({
      sb,
      mode: mode as 'text'|'voice',
      system,
      messages: capped,
      maxTokens,
      temperature: 0.4,
      allowTrainingProviders: allowTraining,
      userId: user.id,
      conversationId: convId,
    })

    const stream = new ReadableStream({
      async start(controller) {
        let full = ''
        let doneSent = false
        try {
          sendSSE(controller, 'meta', { conversationId: convId })
          for await (const ev of routed.stream as any) {
            if (ev.type === 'delta') {
              full += ev.text || ''
              sendSSE(controller, 'delta', { text: ev.text || '' })
            } else if (ev.type === 'done') {
              const finalText = normalizeForMode(mode as TutorMode, ev.text || full)
              // persist assistant message
              if (convId) {
                await sb.from('ai_messages').insert({
                  conversation_id: convId, user_id: user.id, role: 'assistant', content: finalText,
                  mode, focus: focus || null, provider_id: ev.providerId || null, model: ev.model || null,
                  failover_count: ev.failoverCount || 0, latency_ms: null,
                  prompt_tokens: ev.promptTokens || null, completion_tokens: ev.completionTokens || null,
                })
              }
              sendSSE(controller, 'done', { text: finalText, conversationId: convId, failoverCount: ev.failoverCount || 0 })
              doneSent = true
            } else if (ev.type === 'error') {
              sendSSE(controller, 'error', { message: ev.message || 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.', retryable: !!ev.retryable, midStream: !!ev.midStream })
              doneSent = true
            }
          }
        } catch {
          if (!doneSent) sendSSE(controller, 'error', { message: 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.', retryable: true })
        } finally {
          controller.close()
        }
      },
    })

    return new Response(stream, { status: 200, headers: sseHeaders(origin) })
  } catch {
    return jsonResponse({ error: 'The tutor is busy right now. Read-aloud still works. Please try again in a few minutes.' }, 500, origin)
  }
})
