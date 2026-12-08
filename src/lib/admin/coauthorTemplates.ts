import type { Block, CredentialType, Level } from '../../types'
import { normalizeCredentialType, credentialTypeLabel } from '../../types'

export type CoauthorSource = 'live_ai' | 'template_fallback'

export type OutlineInput = {
  topic: string
  traditions: string
  level: Level
  credentialType: CredentialType
  moduleCount?: number
}

export type OutlineResult = {
  title: string
  subtitle: string
  slug: string
  description: string
  category: string
  studyPathway: string
  level: Level
  credentialType: CredentialType
  estimatedDuration: string
  estimatedHours: number
  outcomes: string[]
  modules: {
    title: string
    lessons: {
      title: string
      summary: string
      isPreview: boolean
    }[]
  }[]
}

export type LessonDraftInput = {
  courseTitle: string
  category: string
  level: Level
  moduleTitle: string
  lessonTitle: string
  outcomes?: string[]
  diagramPreference?: 'comparison' | 'timeline' | 'concept-map'
}

export type LessonDraftResult = {
  blocks: Block[]
}

export type QuizGenerateInput = {
  courseTitle: string
  outcomes?: string[]
  lessonTitle: string
  lessonText: string
  count?: number
}

export type GeneratedMcq = {
  question: string
  options: [string, string, string, string]
  correctIndex: 0 | 1 | 2 | 3
  explanation: string
}

export type QuizGenerateResult = {
  questions: GeneratedMcq[]
}

export type BiasCheckInput = {
  courseTitle?: string
  lessonTitle: string
  lessonText: string
}

export type BiasFinding = {
  severity: 'high' | 'medium' | 'low'
  category: 'sectarian_bias' | 'missing_context' | 'unclear_phrasing'
  excerpt: string
  reason: string
  suggestion: string
}

export type BiasCheckResult = {
  status: 'pass' | 'needs_review'
  summary: string
  issues: BiasFinding[]
}

function cleanText(value: string, fallback: string): string {
  const s = String(value || '').trim().replace(/\s+/g, ' ')
  return s || fallback
}

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'interfaith-course'
  )
}

function inferCategoryAndPathway(traditions: string): { category: string; studyPathway: string } {
  const t = traditions.toLowerCase()
  if (/(african|yoruba|indigenous)/.test(t)) {
    return {
      category: 'African Traditional Religions',
      studyPathway: 'Indigenous & African Traditions',
    }
  }
  if (/(hindu|buddh|sikh|eastern)/.test(t)) {
    return {
      category: 'Comparative Studies',
      studyPathway: 'Eastern Traditions',
    }
  }
  if (/(christian|islam|juda|abrahamic)/.test(t) && !/(comparative|ethics|interfaith)/.test(t)) {
    if (/islam/.test(t) && !/christian/.test(t)) {
      return { category: 'Islam', studyPathway: 'World Religions Foundations' }
    }
    if (/christian/.test(t) && !/islam/.test(t)) {
      return { category: 'Christianity', studyPathway: 'World Religions Foundations' }
    }
    if (/juda/.test(t) && !/christian|islam/.test(t)) {
      return { category: 'Judaism', studyPathway: 'World Religions Foundations' }
    }
    return { category: 'Comparative Studies', studyPathway: 'World Religions Foundations' }
  }
  return {
    category: 'Comparative Interfaith Ethics',
    studyPathway: 'Comparative Interfaith Ethics',
  }
}

export function generateTemplateOutline(input: OutlineInput): OutlineResult {
  const topic = cleanText(input.topic, 'Interfaith Ethics and Pluralism')
  const traditions = cleanText(input.traditions, 'Christianity, Islam, and African Traditional Religion')
  const level: Level = input.level === 'Intermediate' || input.level === 'Advanced' ? input.level : 'Beginner'
  const credentialType: CredentialType = normalizeCredentialType(input.credentialType)
  const expanded = credentialType !== 'certificate'
  const count = Math.min(10, Math.max(2, Number(input.moduleCount) || (expanded ? 4 : 3)))
  const { category, studyPathway } = inferCategoryAndPathway(traditions)

  const title =
    expanded
      ? `${topic}: Comparative Study (${traditions})`
      : `Foundations of ${topic}`
  const subtitle = `Explore ${topic.toLowerCase()} across ${traditions} in a respectful, non-confessional ${level.toLowerCase()} study track.`
  const description = [
    `This ${level.toLowerCase()}-level ${credentialTypeLabel(credentialType).toLowerCase()} track examines ${topic} across ${traditions}.`,
    `Learners study primary concepts, historical settings, and lived community practices without sectarian bias, building practical literacy for dialogue, civic cooperation, and ethical reflection.`,
    `This is a self-paced interfaith study credential track, not a formal accredited university degree. Credential assessments require an 80% pass mark across module knowledge checks.`,
  ].join(' ')

  const estimatedHours = expanded ? count * 2 : Math.max(2, count * 1.5)
  const estimatedDuration =
    expanded ? `${estimatedHours}-${estimatedHours + 2} hours` : `${estimatedHours} hours`

  const outcomes = [
    `Explain core concepts and key terminology of ${topic} in ${traditions}.`,
    `Compare similarities and real differences across traditions with historical and cultural context.`,
    `Distinguish descriptive academic study from confessional or sectarian claims.`,
    `Apply respectful dialogue and ethical reasoning skills to plural community case studies.`,
  ]

  const blueprintTemplates = [
    {
      title: `Foundations and Historical Context of ${topic}`,
      lessons: [
        {
          title: `Defining ${topic} Across Traditions`,
          summary: `Introduces key vocabulary, shared questions, and respectful non-confessional reading habits.`,
          isPreview: true,
        },
        {
          title: `Historical & Cultural Settings in ${traditions}`,
          summary: `Traces how community contexts shaped concepts and practices over time.`,
          isPreview: false,
        },
      ],
    },
    {
      title: `Sacred Sources, Practices, and Internal Diversity`,
      lessons: [
        {
          title: `Primary Texts, Oral Traditions, and Authority`,
          summary: `Compares how communities preserve and interpret foundational sources.`,
          isPreview: false,
        },
        {
          title: `Community Practices and Lived Diversity`,
          summary: `Examines varied regional and communal expressions without stereotyping.`,
          isPreview: false,
        },
      ],
    },
    {
      title: `Comparative Ethics and Civic Engagement`,
      lessons: [
        {
          title: `Ethical Principles in Plural Societies`,
          summary: `Analyzes human dignity, justice, and mutual responsibility across traditions.`,
          isPreview: false,
        },
        {
          title: `Case Studies in Dialogue and Collaboration`,
          summary: `Applies comparative frameworks to practical community scenarios.`,
          isPreview: false,
        },
      ],
    },
    {
      title: `Critical Synthesis and Credential Assessment`,
      lessons: [
        {
          title: `Synthesizing Perspectives with Academic Humility`,
          summary: `Integrates key themes and prepares learners for the 80% credential assessment.`,
          isPreview: false,
        },
        {
          title: `Capstone Knowledge Check & Reflection`,
          summary: `Reviews core learning outcomes and assesses comprehension.`,
          isPreview: false,
        },
      ],
    },
    {
      title: `Applied Research and Leadership Practice`,
      lessons: [
        {
          title: `Evaluating Sources and Avoiding Misrepresentation`,
          summary: `Builds discernment in primary/secondary reading and public communication.`,
          isPreview: false,
        },
        {
          title: `Designing Inclusive Community Initiatives`,
          summary: `Translates interfaith ethics into transparent institutional practice.`,
          isPreview: false,
        },
      ],
    },
  ]

  return {
    title,
    subtitle,
    slug: slugify(title),
    description,
    category,
    studyPathway,
    level,
    credentialType,
    estimatedDuration,
    estimatedHours,
    outcomes,
    modules: blueprintTemplates.slice(0, count),
  }
}

export function generateTemplateLessonDraft(input: LessonDraftInput): LessonDraftResult {
  const courseTitle = cleanText(input.courseTitle, 'Interfaith Studies')
  const category = cleanText(input.category, 'Comparative Interfaith Ethics')
  const lessonTitle = cleanText(input.lessonTitle, 'Core Concepts and Context')
  const moduleTitle = cleanText(input.moduleTitle, 'Module Foundations')
  const pref = input.diagramPreference || 'comparison'
  const firstOutcome = input.outcomes?.[0] || `describe key concepts in ${lessonTitle}`

  const diagramBlock: Block =
    pref === 'timeline'
      ? {
          type: 'diagram',
          template: 'timeline',
          caption: `Historical and thematic progression in ${lessonTitle}`,
          alt: `Timeline showing four stages of study for ${lessonTitle}: context, primary sources, lived practice, and comparative reflection.`,
          items: [
            { label: '1. Context', text: `Identify the historical, linguistic, and communal setting within ${category}.` },
            { label: '2. Sources', text: 'Examine textual or oral traditions using recognized scholarly terminology.' },
            { label: '3. Practice', text: 'Observe how diverse communities express these ideas in daily ethical life.' },
            { label: '4. Reflection', text: 'Compare insights respectfully without flattening meaningful differences.' },
          ],
        }
      : pref === 'concept-map'
        ? {
            type: 'diagram',
            template: 'concept-map',
            caption: `Core conceptual map for ${lessonTitle}`,
            alt: `Concept map centering on ${lessonTitle} with three connected lenses: sources and authority, communal ethics, and plural dialogue.`,
            items: [
              { label: lessonTitle },
              { label: 'Sources & Memory', text: 'Scriptures, oral traditions, and scholarly commentary in context.' },
              { label: 'Lived Ethics', text: 'Hospitality, accountability, justice, and service within community.' },
              { label: 'Plural Engagement', text: 'Accurate representation and dialogue across traditions.' },
            ],
          }
        : {
            type: 'diagram',
            template: 'comparison',
            caption: `Comparative framework for ${lessonTitle}`,
            alt: `Comparison table contrasting academic interfaith study with superficial generalization across four analytical dimensions.`,
            items: [
              { label: 'Contextual Reading', text: 'Situates claims in historical, linguistic, and institutional settings.' },
              { label: 'Internal Diversity', text: 'Recognizes multiple schools, regions, and lived expressions within any tradition.' },
              { label: 'Respectful Precision', text: 'Uses terms practitioners recognize rather than external caricatures.' },
              { label: 'Shared Civic Focus', text: 'Identifies common ethical responsibilities while honoring doctrinal differences.' },
            ],
          }

  const blocks: Block[] = [
    {
      type: 'heading',
      level: 2,
      text: `Understanding ${lessonTitle} in Context`,
    },
    {
      type: 'paragraph',
      text: `Within ${courseTitle} (${moduleTitle}), "${lessonTitle}" invites learners to approach ${category} with intellectual care, historical awareness, and respect for living communities. Academic interfaith study seeks to understand how practitioners themselves articulate their beliefs, texts, and ethical responsibilities before making broader comparisons.`,
    },
    {
      type: 'paragraph',
      text: `A reliable method begins by separating description from personal evaluation. When studying traditions alongside one another, scholars note both shared moral concerns—such as human dignity, stewardship, and care for vulnerable neighbours—and genuine theological or philosophical distinctions. Paying attention to internal diversity helps learners avoid treating a single local custom as representative of an entire global tradition.`,
    },
    diagramBlock,
    {
      type: 'takeaway',
      text: `Key takeaway: Studying ${lessonTitle} responsibly supports the course outcome to ${firstOutcome.replace(/\.$/, '').toLowerCase()} while honoring context and internal diversity.`,
    },
    {
      type: 'note',
      variant: 'tip',
      title: 'Reference Note for Study & Reflection',
      text: `As you review ${lessonTitle}, ask: (1) Which primary terms do communities themselves use? (2) What historical circumstances shaped this practice? (3) Where do traditions converge on civic ethics, and where do they legitimately differ?`,
    },
  ]

  return { blocks }
}

export function generateTemplateQuizQuestions(input: QuizGenerateInput): QuizGenerateResult {
  const lessonTitle = cleanText(input.lessonTitle, 'this lesson')
  const courseTitle = cleanText(input.courseTitle, 'this course')
  const count = Math.min(6, Math.max(4, Number(input.count) || 4))
  const outcome = cleanText(input.outcomes?.[0] || '', `apply contextual interfaith understanding in ${courseTitle}`)

  // Extract a meaningful phrase from lessonText if present so questions reflect the draft text.
  const sentences = String(input.lessonText || '')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 30)
  const focusPhrase = sentences[0]
    ? sentences[0].slice(0, 110).replace(/\s+\S*$/, '')
    : `contextual, non-confessional study of ${lessonTitle}`

  const pool: GeneratedMcq[] = [
    {
      question: `In "${lessonTitle}", what is the primary goal of a non-confessional academic approach?`,
      options: [
        'To rank traditions by declaring one system superior to all others',
        'To describe beliefs, texts, and practices accurately in their own context before comparing them',
        'To erase all differences so every tradition appears identical',
        'To replace historical context with personal assumptions',
      ],
      correctIndex: 1,
      explanation: `Non-confessional study in ${lessonTitle} prioritizes accurate, context-aware description and respectful comparison without sectarian judgment.`,
    },
    {
      question: `Why does "${lessonTitle}" emphasize internal diversity within religious and ethical traditions?`,
      options: [
        'Because regional, historical, and communal expressions vary within every major tradition',
        'Because internal diversity means primary sources are irrelevant',
        'Because only one modern expression matters for study',
        'Because traditions never share common ethical concerns',
      ],
      correctIndex: 0,
      explanation: 'Recognizing internal diversity prevents stereotyping and ensures learners do not treat a single custom as the whole tradition.',
    },
    {
      question: `Which study habit best aligns with the lesson emphasis (${focusPhrase})?`,
      options: [
        'Quoting isolated phrases without checking surrounding context',
        'Using terms communities recognize while examining historical and cultural setting',
        'Assuming every tradition defines core concepts identically',
        'Skipping descriptive analysis in favor of polemical debate',
      ],
      correctIndex: 1,
      explanation: 'Using practitioner-recognized terminology alongside historical and cultural context supports fair interpretation.',
    },
    {
      question: `How does "${lessonTitle}" contribute to the learning outcome to ${outcome.replace(/\.$/, '').toLowerCase()}?`,
      options: [
        'By avoiding discussion of ethical responsibilities in plural societies',
        'By equipping learners to analyze shared civic values alongside real distinctions',
        'By discouraging dialogue between differing communities',
        'By restricting analysis to a single historical century',
      ],
      correctIndex: 1,
      explanation: 'Balanced comparative study identifies both shared civic commitments and real distinctions, enabling constructive dialogue.',
    },
    {
      question: `When a learner encounters an unfamiliar practice discussed in "${lessonTitle}", what is the most reliable first step?`,
      options: [
        'Dismiss the practice immediately as outdated',
        'Ask how practitioners understand its meaning and purpose in context',
        'Generalize the practice to every neighbouring culture without evidence',
        'Ignore the primary sources behind the practice',
      ],
      correctIndex: 1,
      explanation: 'Beginning with practitioner meaning and contextual evidence prevents caricature and supports accurate comprehension.',
    },
    {
      question: `Which statement best summarizes responsible comparison in ${courseTitle}?`,
      options: [
        'True dialogue requires abandoning all personal convictions or integrity',
        'Comparison is only valid when differences are ignored',
        'Respectful comparison honors both shared human concerns and distinct commitments',
        'Academic study forbids studying ethical applications',
      ],
      correctIndex: 2,
      explanation: 'Respectful interfaith study maintains intellectual honesty about differences while recognizing shared moral concerns.',
    },
  ]

  return { questions: pool.slice(0, count) }
}

export function runTemplateBiasCheck(input: BiasCheckInput): BiasCheckResult {
  const text = String(input.lessonText || '').trim()
  const lessonTitle = cleanText(input.lessonTitle, 'Draft lesson')
  const issues: BiasFinding[] = []

  if (text.length < 180) {
    issues.push({
      severity: 'medium',
      category: 'missing_context',
      excerpt: text.slice(0, 120) || '(empty lesson body)',
      reason: 'The lesson draft is very short, which often leaves historical, cultural, or textual context underdeveloped.',
      suggestion: `Expand "${lessonTitle}" with at least 2–3 structured paragraphs explaining historical setting, primary terms, and internal diversity.`,
    })
  }

  const sectarianRules: { pattern: RegExp; reason: string; suggestion: string }[] = [
    {
      pattern: /\b(only true (faith|religion|path)|solely saved|one true religion)\b/i,
      reason: 'Uses an exclusive confessional truth claim that conflicts with CCTSRC’s non-confessional academic tone.',
      suggestion: 'Attribute exclusivity claims to specific historical or theological voices (e.g., "Some classical commentators hold that…") rather than stating them as the narrator’s voice.',
    },
    {
      pattern: /\b(false religion|pagan superstition|heathen|idolatrous|primitive belief|backward tradition)\b/i,
      reason: 'Contains pejorative or dismissive terminology toward religious or indigenous traditions.',
      suggestion: 'Replace evaluative labels with neutral descriptive terms recognized by practitioners and scholars (e.g., "indigenous sacred traditions", "ritual practices").',
    },
    {
      pattern: /\b(obviously superior|far better than|clearly inferior|irrational belief)\b/i,
      reason: 'Makes an unsupported value judgment ranking one tradition above another.',
      suggestion: 'Compare traditions by explaining how each framework reasons about the topic within its own sources and context.',
    },
    {
      pattern: /\b(all (christians|muslims|jews|hindus|buddhists|sikhs|believers) (always|never|must|believe))\b/i,
      reason: 'Overgeneralizes an entire tradition and erases internal diversity.',
      suggestion: 'Qualify statements with historical, regional, or denominational precision (e.g., "Many Sunni jurists…", "In several Yoruba communities…").',
    },
  ]

  for (const rule of sectarianRules) {
    const match = rule.pattern.exec(text)
    if (match) {
      const start = Math.max(0, match.index - 35)
      const end = Math.min(text.length, match.index + match[0].length + 45)
      issues.push({
        severity: 'high',
        category: 'sectarian_bias',
        excerpt: text.slice(start, end).trim(),
        reason: rule.reason,
        suggestion: rule.suggestion,
      })
    }
  }

  const longSentences = text
    .split(/(?<=[.!?])\s+/)
    .filter(s => s.split(/\s+/).length > 42)
  if (longSentences.length > 0) {
    issues.push({
      severity: 'low',
      category: 'unclear_phrasing',
      excerpt: `${longSentences[0].slice(0, 110).trim()}…`,
      reason: 'Contains a very long sentence (>42 words) that may reduce readability and text-to-speech clarity.',
      suggestion: 'Split long sentences into concise 15–25 word statements with clear transitions.',
    })
  }

  if (issues.length === 0) {
    return {
      status: 'pass',
      summary: `"${lessonTitle}" uses neutral, non-confessional academic phrasing with no sectarian bias or readability flags detected.`,
      issues: [],
    }
  }

  return {
    status: 'needs_review',
    summary: `Found ${issues.length} editorial item(s) in "${lessonTitle}" to review before publishing.`,
    issues,
  }
}
