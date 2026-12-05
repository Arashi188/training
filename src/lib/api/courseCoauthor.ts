import { supabase, supabaseConfigured } from '../supabase/client'
import {
  generateTemplateLessonDraft,
  generateTemplateOutline,
  generateTemplateQuizQuestions,
  runTemplateBiasCheck,
  type BiasCheckInput,
  type BiasCheckResult,
  type CoauthorSource,
  type GeneratedMcq,
  type LessonDraftInput,
  type LessonDraftResult,
  type OutlineInput,
  type OutlineResult,
  type QuizGenerateInput,
  type QuizGenerateResult,
} from '../admin/coauthorTemplates'
import type { Block, Lesson } from '../../types'

export type CoauthorResponse<T> = {
  source: CoauthorSource
  warning?: string
  data: T
}

async function callCoauthorEndpoint<T>(
  payload: Record<string, unknown>,
  fallback: () => T,
): Promise<CoauthorResponse<T>> {
  if (!supabaseConfigured || !supabase) {
    return {
      source: 'template_fallback',
      warning: 'Running in local/demo mode; generated via built-in structured academic template.',
      data: fallback(),
    }
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData.session?.access_token
    if (!token) {
      return {
        source: 'template_fallback',
        warning: 'No active server session; generated via built-in structured academic template.',
        data: fallback(),
      }
    }

    const base = (import.meta.env.VITE_SUPABASE_URL as string || '').replace(/\/$/, '')
    const anon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || ''
    const res = await fetch(`${base}/functions/v1/course-coauthor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: anon,
      },
      body: JSON.stringify(payload),
    })

    if (res.status === 403 || res.status === 401) {
      const errJson = await res.json().catch(() => null)
      throw new Error(errJson?.error || 'You do not have permission to use AI Course Co-Author.')
    }

    if (!res.ok) {
      return {
        source: 'template_fallback',
        warning: 'Server AI co-author endpoint unavailable; used built-in structured academic template.',
        data: fallback(),
      }
    }

    const body = await res.json().catch(() => null)
    if (!body || !body.data) {
      return {
        source: 'template_fallback',
        warning: 'Received incomplete server AI payload; used built-in structured academic template.',
        data: fallback(),
      }
    }

    return {
      source: body.source === 'live_ai' ? 'live_ai' : 'template_fallback',
      warning: typeof body.warning === 'string' ? body.warning : undefined,
      data: body.data as T,
    }
  } catch (err: any) {
    if (err?.message && /permission|super_admin|content_editor/i.test(String(err.message))) {
      throw err
    }
    return {
      source: 'template_fallback',
      warning: 'Server AI co-author unreachable; used built-in structured academic template.',
      data: fallback(),
    }
  }
}

export async function coauthorGenerateOutline(input: OutlineInput): Promise<CoauthorResponse<OutlineResult>> {
  const res = await callCoauthorEndpoint<OutlineResult>(
    { action: 'outline', ...input },
    () => generateTemplateOutline(input),
  )
  const fallback = generateTemplateOutline(input)
  const d = res.data || fallback
  const modules = Array.isArray(d.modules) && d.modules.length
    ? d.modules.map((m, mi) => ({
        title: String(m?.title || `Module ${mi + 1}`),
        lessons: Array.isArray(m?.lessons) && m.lessons.length
          ? m.lessons.map((l, li) => ({
              title: String(l?.title || `Lesson ${li + 1}`),
              summary: String(l?.summary || ''),
              isPreview: !!l?.isPreview,
            }))
          : [{ title: `Lesson 1`, summary: '', isPreview: mi === 0 }],
      }))
    : fallback.modules

  return {
    ...res,
    data: {
      title: String(d.title || fallback.title),
      subtitle: String(d.subtitle || fallback.subtitle),
      slug: String(d.slug || fallback.slug),
      description: String(d.description || fallback.description),
      category: String(d.category || fallback.category),
      studyPathway: String(d.studyPathway || fallback.studyPathway),
      level: d.level === 'Intermediate' || d.level === 'Advanced' ? d.level : 'Beginner',
      credentialType: d.credentialType === 'diploma' ? 'diploma' : 'certificate',
      estimatedDuration: String(d.estimatedDuration || fallback.estimatedDuration),
      estimatedHours: Number.isFinite(Number(d.estimatedHours)) && Number(d.estimatedHours) > 0
        ? Number(d.estimatedHours)
        : fallback.estimatedHours,
      outcomes: Array.isArray(d.outcomes) && d.outcomes.length
        ? d.outcomes.map(o => String(o).trim()).filter(Boolean)
        : fallback.outcomes,
      modules,
    },
  }
}

export async function coauthorDraftLesson(input: LessonDraftInput): Promise<CoauthorResponse<LessonDraftResult>> {
  const res = await callCoauthorEndpoint<LessonDraftResult>(
    { action: 'lesson_draft', ...input },
    () => generateTemplateLessonDraft(input),
  )
  const fallback = generateTemplateLessonDraft(input)
  const blocks = Array.isArray(res.data?.blocks) && res.data.blocks.length
    ? (res.data.blocks.filter((b): b is Block => !!b && typeof b === 'object' && typeof b.type === 'string'))
    : fallback.blocks
  return { ...res, data: { blocks: blocks.length ? blocks : fallback.blocks } }
}

export async function coauthorGenerateQuiz(input: QuizGenerateInput): Promise<CoauthorResponse<QuizGenerateResult>> {
  const res = await callCoauthorEndpoint<QuizGenerateResult>(
    { action: 'quiz_questions', ...input },
    () => generateTemplateQuizQuestions(input),
  )
  const fallback = generateTemplateQuizQuestions(input)
  const rawList = Array.isArray(res.data?.questions) ? res.data.questions : []
  const normalized: GeneratedMcq[] = rawList
    .filter((q: any) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length >= 4)
    .slice(0, 6)
    .map((q: any) => {
      const idx = Number(q.correctIndex)
      const correctIndex: 0 | 1 | 2 | 3 = idx === 1 || idx === 2 || idx === 3 ? idx : 0
      return {
        question: String(q.question).trim(),
        options: [
          String(q.options[0] || 'Option A'),
          String(q.options[1] || 'Option B'),
          String(q.options[2] || 'Option C'),
          String(q.options[3] || 'Option D'),
        ],
        correctIndex,
        explanation: String(q.explanation || 'Review the lesson context and primary sources.').trim(),
      }
    })
  return {
    ...res,
    data: { questions: normalized.length >= 4 ? normalized : fallback.questions },
  }
}

export async function coauthorBiasCheck(input: BiasCheckInput): Promise<CoauthorResponse<BiasCheckResult>> {
  const res = await callCoauthorEndpoint<BiasCheckResult>(
    { action: 'bias_check', ...input },
    () => runTemplateBiasCheck(input),
  )
  const fallback = runTemplateBiasCheck(input)
  const d = res.data || fallback
  return {
    ...res,
    data: {
      status: d.status === 'needs_review' ? 'needs_review' : 'pass',
      summary: String(d.summary || fallback.summary),
      issues: Array.isArray(d.issues) ? d.issues : fallback.issues,
    },
  }
}

export function extractLessonPlainText(lesson: Lesson | null | undefined): string {
  if (!lesson) return ''
  const parts: string[] = [lesson.title]
  for (const b of lesson.blocks || []) {
    if (b.type === 'heading' || b.type === 'paragraph' || b.type === 'takeaway') parts.push(b.text)
    else if (b.type === 'note') parts.push([b.title, b.text].filter(Boolean).join(': '))
    else if (b.type === 'list') parts.push((b.items || []).join(' '))
    else if (b.type === 'diagram') {
      parts.push([b.caption, b.alt, ...(b.items || []).map(i => `${i.label}: ${i.text || ''}`)].filter(Boolean).join(' '))
    }
  }
  return parts.join('\n').trim()
}
