import type { Block, Chapter, Course, CredentialType, Lesson, Quiz } from '../../types'
import { normalizeCredentialType } from '../../types'
import type { CourseWithStudio } from '../../pages/admin/CourseStudio'

export type ImportSourceKind = 'pdf' | 'docx' | 'md' | 'txt'

export type CourseImportInput = {
  title?: string
  text: string
  sourceName?: string
  tradition: Course['category']
  studyPathway?: string
  credentialType: CredentialType
  level?: Course['level']
}

type Section = { title: string; lines: string[] }

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function detectImportKind(name: string): ImportSourceKind {
  const ext = (name.split('.').pop() || '').toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (ext === 'docx') return 'docx'
  if (ext === 'md' || ext === 'markdown') return 'md'
  return 'txt'
}

export function cleanImportText(input: string): string {
  return String(input || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function splitParagraphs(lines: string[]): string[] {
  const out: string[] = []
  let buf: string[] = []
  const flush = () => {
    const t = buf.join(' ').replace(/\s+/g, ' ').trim()
    if (t) out.push(t)
    buf = []
  }
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim()
    if (!line) { flush(); continue }
    if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) { flush(); out.push(line); continue }
    buf.push(line)
  }
  flush()
  return out
}

function isHeading(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (/^#{1,6}\s+/.test(t)) return true
  if (/^(module|unit|week|part|lesson|chapter|section)\s*[0-9A-Za-z.:-]+\b/i.test(t)) return true
  if (/^\d+(?:\.\d+)?[\).:-]\s+[A-Za-z]/.test(t) && t.length <= 90) return true
  if (t.length >= 4 && t.length <= 80 && /^[A-Z0-9][A-Z0-9\s'"():/&,-]+$/.test(t) && /[A-Z]/.test(t)) return true
  return false
}

function normalizeHeading(line: string): string {
  return line
    .replace(/^#{1,6}\s+/, '')
    .replace(/^\d+(?:\.\d+)?[\).:-]\s+/, '')
    .replace(/^(module|unit|week|part|chapter|section|lesson)\s*[0-9A-Za-z.:-]*\s*/i, '')
    .replace(/[:\s-]+$/, '')
    .trim() || 'Lesson'
}


export function splitIntoSections(text: string): Section[] {
  const lines = cleanImportText(text).split('\n')
  const sections: Section[] = []
  let current: Section = { title: 'Introduction', lines: [] }
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (isHeading(line.trim())) {
      if (current.lines.some(l => l.trim())) sections.push(current)
      current = { title: normalizeHeading(line.trim()), lines: [] }
      continue
    }
    current.lines.push(line)
  }
  if (current.lines.some(l => l.trim()) || sections.length === 0) sections.push(current)
  return sections.length ? sections : [{ title: 'Introduction', lines: [text] }]
}

function toBlocks(section: Section): Block[] {
  const paras = splitParagraphs(section.lines)
  const blocks: Block[] = [{ type: 'heading', level: 2, text: section.title }]
  const bullets: string[] = []
  const body: string[] = []
  for (const p of paras) {
    const m = p.match(/^[-*•]\s+(.*)$/) || p.match(/^\d+[.)]\s+(.*)$/)
    if (m) { bullets.push(m[1].trim()); continue }
    body.push(p)
  }
  for (const p of body.slice(0, 8)) {
    if (p.length > 260) {
      const parts = p.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(s => s.trim()).filter(Boolean) || [p]
      for (const part of parts) blocks.push({ type: 'paragraph', text: part })
    } else {
      blocks.push({ type: 'paragraph', text: p })
    }
  }
  if (bullets.length) blocks.push({ type: 'list', style: 'bullet', items: bullets.slice(0, 8) })
  const takeaway = body[0] || bullets[0] || `Reflect on how ${section.title.toLowerCase()} supports respectful interfaith understanding.`
  blocks.push({ type: 'takeaway', text: takeaway.slice(0, 280) })
  return blocks
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

function sentenceCandidates(text: string): string[] {
  return cleanImportText(text)
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => s.length >= 45 && s.length <= 170)
}

function makeQuizBlock(sentence: string, index: number, lessonTitle: string): Block {
  const answer = sentence.slice(0, 140).trim()
  const distractors = [
    `The lesson suggests ignoring historical and community context.`,
    `The lesson presents only one viewpoint and discourages respectful comparison.`,
    `The lesson says key terms do not need careful understanding.`,
  ]
  const options = [answer, ...distractors].slice(0, 4).map((text, i) => ({ id: uid(`o${i}`), text }))
  // deterministic rotation
  const correctPos = index % options.length
  if (correctPos !== 0) {
    const [first] = options
    options[0] = options[correctPos]
    options[correctPos] = first
  }
  const quiz: Quiz = {
    id: uid('quiz'),
    type: 'single',
    question: `Which statement best reflects the lesson "${lessonTitle}"?`,
    options,
    correctIds: [options[0].id],
    explanation: 'This option best matches the lesson reading. Review the key takeaway and main paragraphs for context.',
  }
  return { type: 'quiz', quiz }
}

export function generateStarterQuizBlocks(lessonTitle: string, text: string, count = 4): Block[] {
  const sentences = sentenceCandidates(text)
  const fallback = [
    `${lessonTitle} introduces key ideas in a respectful interfaith learning context.`,
    `The lesson encourages understanding historical and community context before drawing conclusions.`,
    `Learners should compare perspectives carefully without sectarian bias.`,
    `The key takeaway helps learners apply the lesson responsibly.`,
  ]
  const pool = (sentences.length >= 3 ? sentences : fallback).slice(0, Math.max(3, Math.min(6, count)))
  return pool.map((s, i) => makeQuizBlock(s, i, lessonTitle))
}

export function buildCourseFromImport(input: CourseImportInput): CourseWithStudio {
  const text = cleanImportText(input.text)
  const title = (input.title || input.sourceName?.replace(/\.[^.]+$/, '') || 'Imported Interfaith Course').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  const credentialType = normalizeCredentialType(input.credentialType)
  const sections = splitIntoSections(text)
  const moduleGroups = chunk(sections, 2).map((secs, i) => ({
    title: secs.length === 1 ? (secs[0].title || `Module ${i + 1}`) : `Module ${i + 1}: ${secs[0].title}`,
    sections: secs,
  }))

  const chapters: Chapter[] = moduleGroups.map((g, mi) => {
    const lessons: Lesson[] = g.sections.map((sec, li) => {
      const blocks = toBlocks(sec)
      const lessonText = blocks
        .flatMap((b: any) => b.type === 'paragraph' ? [b.text] : b.type === 'takeaway' ? [b.text] : b.type === 'list' ? b.items : [])
        .join(' ')
      const quizBlocks = generateStarterQuizBlocks(sec.title, lessonText || text, 3)
      const minutes = Math.max(5, Math.min(30, Math.round(((lessonText.split(/\s+/).filter(Boolean).length) || 250) / 180) * 5))
      return {
        id: uid('lesson'),
        title: sec.title || `Lesson ${mi + 1}.${li + 1}`,
        estMinutes: minutes,
        isPreview: mi === 0 && li === 0,
        blocks: [...blocks, ...quizBlocks],
      }
    })
    return { id: uid('ch'), title: g.title, lessons }
  })

  const allParas = chapters.flatMap(c => c.lessons.flatMap(l => l.blocks.filter(b => b.type === 'paragraph').map((b: any) => b.text as string)))
  const summary = allParas.slice(0, 2).join(' ').slice(0, 320) || `A self-paced interfaith study track on ${title}.`
  const outcomes = chapters.slice(0, 5).map(c => `Understand key ideas from ${c.title.replace(/^Module\s*\d+:\s*/i, '')}.`)
  while (outcomes.length < 3) outcomes.push(`Apply respectful interfaith learning principles related to ${title}.`)

  const now = new Date().toISOString()
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || `imported-course-${Date.now().toString(36)}`
  return {
    id: `course-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    slug,
    title,
    subtitle: `Imported draft: ${title}`,
    description: summary,
    category: input.tradition,
    level: input.level || 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    publisher: 'CCTSRC',
    scholarBio: '',
    tags: ['Imported Draft', 'Interfaith'],
    outcomes,
    objectives: outcomes,
    prerequisites: [],
    estimatedHours: Math.max(1, chapters.reduce((s, c) => s + c.lessons.length, 0)),
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType,
    isPublished: false,
    voice_enabled: true,
    chapters,
    createdAt: now,
    popularity: 0,
    _studio: {
      studyPathway: input.studyPathway || '',
      estimatedDuration: `${Math.max(1, chapters.length)}-${Math.max(2, chapters.length + 1)} hours`,
      inReview: false,
    },
  } as CourseWithStudio
}

export function duplicateCourseDraft(course: CourseWithStudio): CourseWithStudio {
  const now = Date.now().toString(36)

  // fix correctIds to point at copied option ids by position
  const copyQuizWithCorrect = (quiz: Quiz | undefined): Quiz | undefined => {
    if (!quiz) return undefined
    const oldCorrect = new Set(quiz.correctIds || [])
    const options = (quiz.options || []).map(o => ({ ...o, id: `o-${now}-${Math.random().toString(36).slice(2, 7)}` }))
    const correctIds = (quiz.options || []).map((o, i) => oldCorrect.has(o.id) ? options[i].id : null).filter(Boolean) as string[]
    return { ...quiz, id: `quiz-${now}-${Math.random().toString(36).slice(2, 7)}`, options, correctIds: correctIds.length ? correctIds : [options[0]?.id].filter(Boolean) as string[] }
  }

  const chapters = (course.chapters || []).map((ch, ci) => ({
    ...ch,
    id: `ch-${now}-${ci}`,
    lessons: (ch.lessons || []).map((l, li) => {
      const blocks = (l.blocks || []).map(b => {
        if (b.type === 'quiz') return { ...b, quiz: copyQuizWithCorrect(b.quiz)! }
        if (b.type === 'list') return { ...b, items: [...b.items] }
        if (b.type === 'diagram') return { ...b, items: b.items ? b.items.map(it => ({ ...it })) : undefined }
        return { ...b }
      }) as Block[]
      return { ...l, id: `lesson-${now}-${ci}-${li}`, blocks }
    }),
  }))

  return {
    ...JSON.parse(JSON.stringify({
      ...course,
      chapters,
      id: `course-${now}-${Math.random().toString(36).slice(2, 7)}`,
      slug: `${course.slug || 'course'}-copy-${now}`.slice(0, 70),
      title: `${course.title} (Copy)`,
      isPublished: false,
      createdAt: new Date().toISOString(),
    })),
    _server: undefined,
    expectedVersion: null,
    isPublished: false,
  } as CourseWithStudio
}
