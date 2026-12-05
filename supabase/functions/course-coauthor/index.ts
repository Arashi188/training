import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts'
import { createAdminClient, createUserClient } from '../_shared/db.ts'

const OutlineSchema = z.object({
  action: z.literal('outline'),
  topic: z.string().min(2).max(200),
  traditions: z.string().min(2).max(200),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Beginner'),
  credentialType: z.enum(['certificate', 'diploma']).default('certificate'),
  moduleCount: z.number().int().min(2).max(5).optional().default(3),
})

const LessonDraftSchema = z.object({
  action: z.literal('lesson_draft'),
  courseTitle: z.string().min(1).max(200),
  category: z.string().max(120).default('Comparative Interfaith Ethics'),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Beginner'),
  moduleTitle: z.string().min(1).max(200),
  lessonTitle: z.string().min(1).max(200),
  outcomes: z.array(z.string().max(300)).max(12).optional().default([]),
  diagramPreference: z.enum(['comparison', 'timeline', 'concept-map']).optional().default('comparison'),
})

const QuizSchema = z.object({
  action: z.literal('quiz_questions'),
  courseTitle: z.string().min(1).max(200),
  outcomes: z.array(z.string().max(300)).max(12).optional().default([]),
  lessonTitle: z.string().min(1).max(200),
  lessonText: z.string().min(10).max(12000),
  count: z.number().int().min(4).max(6).optional().default(4),
})

const BiasCheckSchema = z.object({
  action: z.literal('bias_check'),
  courseTitle: z.string().max(200).optional(),
  lessonTitle: z.string().min(1).max(200),
  lessonText: z.string().min(1).max(12000),
})

const RequestSchema = z.discriminatedUnion('action', [
  OutlineSchema,
  LessonDraftSchema,
  QuizSchema,
  BiasCheckSchema,
])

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
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  })
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'interfaith-course'
}

function templateFallback(req: z.infer<typeof RequestSchema>) {
  if (req.action === 'outline') {
    const count = req.moduleCount || 3
    const title = req.credentialType === 'diploma'
      ? `${req.topic}: Comparative Study (${req.traditions})`
      : `Foundations of ${req.topic}`
    const hours = req.credentialType === 'diploma' ? count * 2 : Math.max(2, count * 1.5)
    return {
      title,
      subtitle: `Explore ${req.topic.toLowerCase()} across ${req.traditions} in a respectful, non-confessional ${req.level.toLowerCase()} track.`,
      slug: slugify(title),
      description: `This ${req.level.toLowerCase()}-level ${req.credentialType} course examines ${req.topic} across ${req.traditions} with historical context, primary concepts, and plural ethical analysis. Credential completion requires an 80%+ pass mark.`,
      category: 'Comparative Interfaith Ethics',
      studyPathway: 'Comparative Interfaith Ethics',
      level: req.level,
      credentialType: req.credentialType,
      estimatedDuration: req.credentialType === 'diploma' ? `${hours}-${hours + 2} hours` : `${hours} hours`,
      estimatedHours: hours,
      outcomes: [
        `Explain core concepts and key terminology of ${req.topic} in ${req.traditions}.`,
        'Compare similarities and real differences with historical and cultural context.',
        'Distinguish descriptive academic study from confessional or sectarian claims.',
        'Apply respectful dialogue principles to plural community scenarios.',
      ],
      modules: Array.from({ length: count }, (_, i) => ({
        title: `Module ${i + 1}: ${i === 0 ? 'Foundations & Context' : i === count - 1 ? 'Applied Ethics & Synthesis' : `Sources & Lived Diversity (${i})`}`,
        lessons: [
          {
            title: i === 0 ? `Defining ${req.topic} Across Traditions` : `Core Perspectives in Module ${i + 1}`,
            summary: `Structured academic introduction to key terms, context, and diverse perspectives in ${req.traditions}.`,
            isPreview: i === 0,
          },
          {
            title: `Practice, Ethics, and Dialogue (${i + 1})`,
            summary: `Applies comparative understanding to lived community and civic questions.`,
            isPreview: false,
          },
        ],
      })),
    }
  }

  if (req.action === 'lesson_draft') {
    return {
      blocks: [
        { type: 'heading', level: 2, text: `Understanding ${req.lessonTitle} in Context` },
        {
          type: 'paragraph',
          text: `Within ${req.courseTitle} (${req.moduleTitle}), "${req.lessonTitle}" examines ${req.category} using a respectful, non-confessional academic lens. Learners attend closely to how communities themselves describe their sources, values, and practices.`,
        },
        {
          type: 'paragraph',
          text: `By situating ideas in their historical and cultural settings and recognizing internal diversity, students avoid caricatures and identify both shared civic values and genuine distinctions across traditions.`,
        },
        {
          type: 'diagram',
          template: req.diagramPreference,
          caption: `${req.diagramPreference === 'timeline' ? 'Study progression' : req.diagramPreference === 'concept-map' ? 'Concept map' : 'Comparative framework'} for ${req.lessonTitle}`,
          alt: `Structured academic ${req.diagramPreference} diagram for ${req.lessonTitle}.`,
          items: [
            { label: 'Context', text: 'Historical, linguistic, and communal setting.' },
            { label: 'Sources', text: 'Primary texts, oral memory, and scholarly commentary.' },
            { label: 'Diversity', text: 'Regional and denominational variation within traditions.' },
            { label: 'Ethics', text: 'Human dignity, mutual respect, and civic responsibility.' },
          ],
        },
        {
          type: 'takeaway',
          text: `Key takeaway: Careful study of ${req.lessonTitle} pairs contextual accuracy with respect for internal diversity.`,
        },
        {
          type: 'note',
          variant: 'tip',
          title: 'Reference Note',
          text: 'Verify terminology against primary sources and note both points of convergence and meaningful distinction.',
        },
      ],
    }
  }

  if (req.action === 'quiz_questions') {
    const count = req.count || 4
    const base = [
      {
        question: `What is central to a non-confessional academic study of "${req.lessonTitle}"?`,
        options: [
          'Declaring one tradition superior to all others',
          'Describing texts and practices accurately in historical and cultural context',
          'Ignoring differences across communities',
          'Relying on unverified stereotypes',
        ] as [string, string, string, string],
        correctIndex: 1 as const,
        explanation: 'Academic interfaith study prioritizes accurate, contextual description before comparison.',
      },
      {
        question: `Why must learners attend to internal diversity in "${req.lessonTitle}"?`,
        options: [
          'Because expressions vary across regions, schools, and communities',
          'Because primary texts have no role in lived traditions',
          'Because only a single perspective exists in each tradition',
          'Because context makes comparison impossible',
        ] as [string, string, string, string],
        correctIndex: 0 as const,
        explanation: 'Recognizing internal diversity prevents generalizations and stereotypes.',
      },
      {
        question: 'Which approach best supports respectful comparison across traditions?',
        options: [
          'Quoting isolated phrases out of context',
          'Using practitioner-recognized terms while noting both shared values and real distinctions',
          'Assuming every tradition defines core terms identically',
          'Avoiding engagement with primary sources',
        ] as [string, string, string, string],
        correctIndex: 1 as const,
        explanation: 'Respectful precision honors both common civic commitments and genuine differences.',
      },
      {
        question: `How can insights from "${req.lessonTitle}" be applied in plural communities?`,
        options: [
          'By refusing dialogue across differences',
          'By supporting fair representation, active listening, and shared civic cooperation',
          'By erasing minority viewpoints',
          'By replacing contextual evidence with assumptions',
        ] as [string, string, string, string],
        correctIndex: 1 as const,
        explanation: 'Informed understanding strengthens fair representation and constructive civic collaboration.',
      },
    ]
    return { questions: base.slice(0, count) }
  }

  // bias_check
  const issues: any[] = []
  if (req.lessonText.trim().length < 180) {
    issues.push({
      severity: 'medium',
      category: 'missing_context',
      excerpt: req.lessonText.slice(0, 120),
      reason: 'Draft text is brief and may lack sufficient historical or cultural context.',
      suggestion: 'Expand with 2–3 structured paragraphs covering context and internal diversity.',
    })
  }
  if (/\b(only true|false religion|heathen|primitive belief|obviously superior)\b/i.test(req.lessonText)) {
    issues.push({
      severity: 'high',
      category: 'sectarian_bias',
      excerpt: req.lessonText.slice(0, 140),
      reason: 'Contains sectarian or pejorative phrasing inconsistent with non-confessional academic tone.',
      suggestion: 'Use neutral scholarly language and attribute theological claims to specific traditions.',
    })
  }
  return {
    status: issues.length ? 'needs_review' : 'pass',
    summary: issues.length
      ? `Found ${issues.length} editorial item(s) in "${req.lessonTitle}" to review.`
      : `"${req.lessonTitle}" reads clearly with a neutral, non-confessional academic tone.`,
    issues,
  }
}

function buildSystemAndUserPrompt(req: z.infer<typeof RequestSchema>): { system: string; user: string } {
  const system = [
    'You are an academic Curriculum Co-Author for an Alison-style interfaith learning platform (CCTSRC).',
    'Maintain a strictly respectful, neutral, non-confessional, scholarly tone across all traditions (Christianity, Islam, Judaism, Hinduism, Buddhism, Sikhism, African Traditional Religions, Indigenous traditions, and secular/plural ethics).',
    'Never promote sectarian claims as narrator fact, never demean any community, and always include historical/cultural context and internal diversity.',
    'Return valid JSON matching the exact schema requested, with no markdown fences.',
  ].join(' ')

  if (req.action === 'outline') {
    return {
      system,
      user: `Generate a course outline JSON for topic="${req.topic}", traditions="${req.traditions}", level="${req.level}", credentialType="${req.credentialType}", moduleCount=${req.moduleCount}.
Schema:
{
  "title": string,
  "subtitle": string,
  "slug": string (kebab-case),
  "description": string,
  "category": string,
  "studyPathway": string,
  "level": "Beginner" | "Intermediate" | "Advanced",
  "credentialType": "certificate" | "diploma",
  "estimatedDuration": string,
  "estimatedHours": number,
  "outcomes": string[] (4-6 clear bullet outcomes),
  "modules": [{ "title": string, "lessons": [{ "title": string, "summary": string, "isPreview": boolean }] }]
}`,
    }
  }

  if (req.action === 'lesson_draft') {
    return {
      system,
      user: `Generate structured lesson blocks JSON for course="${req.courseTitle}", category="${req.category}", level="${req.level}", module="${req.moduleTitle}", lesson="${req.lessonTitle}", outcomes=${JSON.stringify(req.outcomes)}, preferredDiagram="${req.diagramPreference}".
Schema:
{
  "blocks": [
    { "type": "heading", "level": 2, "text": string },
    { "type": "paragraph", "text": string },
    { "type": "paragraph", "text": string },
    { "type": "diagram", "template": "comparison" | "timeline" | "concept-map", "caption": string, "alt": string, "items": [{ "label": string, "text": string }] },
    { "type": "takeaway", "text": string },
    { "type": "note", "variant": "tip" | "info", "title": string, "text": string }
  ]
}`,
    }
  }

  if (req.action === 'quiz_questions') {
    return {
      system,
      user: `Generate ${req.count} 4-option multiple-choice questions aligned to 80%+ credential assessment standards for course="${req.courseTitle}", lesson="${req.lessonTitle}", outcomes=${JSON.stringify(req.outcomes)}.
Lesson text:
${req.lessonText.slice(0, 6000)}

Schema:
{
  "questions": [
    {
      "question": string,
      "options": [string, string, string, string],
      "correctIndex": 0 | 1 | 2 | 3,
      "explanation": string
    }
  ]
}`,
    }
  }

  return {
    system,
    user: `Perform an editorial tone, context, and sectarian-bias check on draft lesson="${req.lessonTitle}"${req.courseTitle ? ` (course="${req.courseTitle}")` : ''}.
Lesson text:
${req.lessonText.slice(0, 6000)}

Schema:
{
  "status": "pass" | "needs_review",
  "summary": string,
  "issues": [
    {
      "severity": "high" | "medium" | "low",
      "category": "sectarian_bias" | "missing_context" | "unclear_phrasing",
      "excerpt": string,
      "reason": string,
      "suggestion": string
    }
  ]
}`,
  }
}

async function callGeminiServer(apiKey: string, system: string, user: string) {
  const model = Deno.env.get('GEMINI_COAUTHOR_MODEL')?.trim() || 'gemini-2.5-flash'
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 25_000)
  try {
    const resp = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
        },
      }),
    })
    if (!resp.ok) throw new Error(`Upstream HTTP ${resp.status}`)
    const data = await resp.json()
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!raw || typeof raw !== 'string') throw new Error('Empty AI payload')
    return JSON.parse(raw)
  } finally {
    clearTimeout(timer)
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405, origin)

  try {
    const authHeader = req.headers.get('Authorization') || ''
    if (!authHeader.startsWith('Bearer ')) return json({ error: 'Authentication required.' }, 401, origin)

    const userClient = createUserClient(authHeader)
    const { data: ud, error: ue } = await userClient.auth.getUser()
    if (ue || !ud?.user) return json({ error: 'Invalid session.' }, 401, origin)

    const sb = createAdminClient()
    const { data: profile } = await sb.from('profiles').select('role').eq('id', ud.user.id).maybeSingle()
    const role = String((profile as any)?.role || '')
    if (role !== 'super_admin' && role !== 'content_editor') {
      return json({ error: 'Only super_admin or content_editor may use the AI Course Co-Author.' }, 403, origin)
    }

    const rawBody = await req.json().catch(() => null)
    const parsed = RequestSchema.safeParse(rawBody)
    if (!parsed.success) {
      return json({ error: 'Invalid co-author request.', details: parsed.error.flatten() }, 400, origin)
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim()
    if (!apiKey) {
      return json({
        source: 'template_fallback',
        warning: 'No server GEMINI_API_KEY configured; generated via structured academic template.',
        data: templateFallback(parsed.data),
      }, 200, origin)
    }

    try {
      const { system, user } = buildSystemAndUserPrompt(parsed.data)
      const aiData = await callGeminiServer(apiKey, system, user)
      return json({ source: 'live_ai', data: aiData }, 200, origin)
    } catch {
      return json({
        source: 'template_fallback',
        warning: 'Live AI temporarily unavailable; generated via structured academic template.',
        data: templateFallback(parsed.data),
      }, 200, origin)
    }
  } catch {
    return json({ error: 'Could not process co-author request.' }, 500, origin)
  }
})
