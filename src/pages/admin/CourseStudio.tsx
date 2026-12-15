import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  HelpCircle,
  Layers,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type { Block, Chapter, Course, CredentialType, Lesson, Level, Quiz } from '../../types'
import { CREDENTIAL_TYPE_DESCRIPTIONS, CREDENTIAL_TYPE_LABELS, credentialTypeLabel, normalizeCredentialType } from '../../types'
import { COURSE_CATEGORIES, COURSE_LEVELS, slugifyCourse } from '../../lib/courses/mapping'
import { saveCourseDraft, clearCourseDraft } from '../../lib/admin/courseDrafts'
import { useCheckCourseSlug } from '../../lib/admin/hooks'
import type { GeneratedMcq, OutlineResult } from '../../lib/admin/coauthorTemplates'
import type { PipelineStage } from '../../lib/api/courseWorkflow'
import { BlockView } from '../../features/reader/blocks'
import { PATHWAYS } from '../../pages/StudyPathwaysPage'
import {
  AddBlockBar,
  BlockEditor,
  QuizEditor,
  blockLabel,
  defaultBlock,
  normalizeCourse,
  validateCourse,
} from './CourseContentEditor'
import { CourseCoauthorDrawer, type CoauthorTab } from './CourseCoauthorDrawer'
import { Badge, Btn, Card, Field, Input, Select, Textarea } from './adminUi'
import { coursePricing, validatePricing } from '../../lib/pricing'

export type StudioStep = 1 | 2 | 3 | 4

export type CourseWithStudio = Course & {
  expectedVersion?: number | null
  _server?: {
    dbId?: string
    dbVersion?: number
    dbUpdatedAt?: string | null
    dbStatus?: 'draft' | 'published' | 'archived'
    everPublished?: boolean
  }
}

type Props = {
  initialCourse: CourseWithStudio
  initialPipelineStage: PipelineStage
  initialStudyPathway?: string
  initialEstimatedDuration?: string
  openAiOnMount?: boolean
  saving?: boolean
  onSaveDraft: (course: CourseWithStudio, meta: { studyPathway: string; estimatedDuration: string; inReview?: boolean }) => Promise<CourseWithStudio | void>
  onTransitionStage: (course: CourseWithStudio, stage: PipelineStage, meta: { studyPathway: string; estimatedDuration: string }) => Promise<void>
  onClose: () => void
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

function cloneCourse(c: CourseWithStudio): CourseWithStudio {
  if (typeof structuredClone === 'function') return structuredClone(c)
  return JSON.parse(JSON.stringify(c))
}

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr
  const next = arr.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function createBlankCourse(): CourseWithStudio {
  const id = uid('course')
  return {
    id,
    slug: '',
    title: '',
    subtitle: '',
    description: '',
    category: 'Comparative Interfaith Ethics',
    level: 'Beginner',
    priceNGN: 0,
    isPaid: false,
    priceAmount: 0,
    currency: 'NGN',
    instructor: 'CCTSRC Faculty',
    tags: [],
    outcomes: ['Explain foundational concepts in historical and cultural context.'],
    objectives: ['Explain foundational concepts in historical and cultural context.'],
    prerequisites: ['Basic literacy and access to a web browser.'],
    estimatedHours: 2,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    createdAt: new Date().toISOString().slice(0, 10),
    popularity: 0,
    isPublished: false,
    voice_enabled: true,
    chapters: [
      {
        id: uid(`${id}-ch`),
        title: 'Module 1: Foundations',
        lessons: [
          {
            id: uid(`${id}-l`),
            title: 'Lesson 1: Introduction & Context',
            isPreview: true,
            blocks: [
              { type: 'heading', level: 2, text: 'Introduction & Context' },
              { type: 'paragraph', text: 'Introduce the core questions, terms, and historical setting of this module.' },
            ],
          },
        ],
      },
    ],
  }
}

export function CourseStudio({
  initialCourse,
  initialPipelineStage,
  initialStudyPathway = '',
  initialEstimatedDuration = '1-2 hours',
  openAiOnMount = false,
  saving = false,
  onSaveDraft,
  onTransitionStage,
  onClose,
}: Props) {
  const [step, setStep] = useState<StudioStep>(1)
  const [draft, setDraft] = useState<CourseWithStudio>(() => cloneCourse(initialCourse))
  const [slugTouched, setSlugTouched] = useState(!!initialCourse.slug)
  const [studyPathway, setStudyPathway] = useState(initialStudyPathway)
  const [estimatedDuration, setEstimatedDuration] = useState(initialEstimatedDuration || `${initialCourse.estimatedHours || 2} hours`)
  const [pipelineStage, setPipelineStage] = useState<PipelineStage>(initialPipelineStage)
  const [autosaveAt, setAutosaveAt] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [slugMsg, setSlugMsg] = useState('')
  const checkSlug = useCheckCourseSlug()

  // Tree selection state (Step 2)
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>(() => {
    const out: Record<string, boolean> = {}
    for (const ch of initialCourse.chapters || []) out[ch.id] = true
    return out
  })
  const [selectedChapterId, setSelectedChapterId] = useState<string>(initialCourse.chapters?.[0]?.id || '')
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialCourse.chapters?.[0]?.lessons?.[0]?.id || '')
  const [selectedBlockIdx, setSelectedBlockIdx] = useState<number | null>(null)

  // Step 3 assessment filter
  const [assessChapterId, setAssessChapterId] = useState<string>('all')

  // Step 4 live preview state
  const [previewLessonId, setPreviewLessonId] = useState<string>(initialCourse.chapters?.[0]?.lessons?.[0]?.id || '')

  // AI Co-Author drawer
  const [aiOpen, setAiOpen] = useState(openAiOnMount)
  const [aiTab, setAiTab] = useState<CoauthorTab>('outline')

  const hydratedId = useRef(initialCourse.id)
  useEffect(() => {
    if (hydratedId.current === initialCourse.id) return
    hydratedId.current = initialCourse.id
    setDraft(cloneCourse(initialCourse))
    setPipelineStage(initialPipelineStage)
    setSelectedChapterId(initialCourse.chapters?.[0]?.id || '')
    setSelectedLessonId(initialCourse.chapters?.[0]?.lessons?.[0]?.id || '')
    setPreviewLessonId(initialCourse.chapters?.[0]?.lessons?.[0]?.id || '')
  }, [initialCourse, initialPipelineStage])

  // Device-local autosave
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        saveCourseDraft(draft)
        setAutosaveAt(new Date().toISOString())
      } catch {
        // ignore quota errors
      }
    }, 900)
    return () => window.clearTimeout(t)
  }, [draft])

  const update = (fn: (d: CourseWithStudio) => CourseWithStudio) => {
    setDraft(prev => fn(cloneCourse(prev)))
  }

  const activeChapter = useMemo(
    () => draft.chapters.find(c => c.id === selectedChapterId) || draft.chapters[0],
    [draft.chapters, selectedChapterId],
  )
  const activeLesson = useMemo(
    () => activeChapter?.lessons.find(l => l.id === selectedLessonId) || activeChapter?.lessons[0],
    [activeChapter, selectedLessonId],
  )

  const quizItems = useMemo(() => {
    const list: { chapterId: string; chapterTitle: string; lessonId: string; lessonTitle: string; blockIndex: number; quiz: Quiz }[] = []
    for (const ch of draft.chapters || []) {
      for (const l of ch.lessons || []) {
        ;(l.blocks || []).forEach((b, bi) => {
          if (b.type === 'quiz') {
            list.push({
              chapterId: ch.id,
              chapterTitle: ch.title,
              lessonId: l.id,
              lessonTitle: l.title,
              blockIndex: bi,
              quiz: b.quiz,
            })
          }
        })
      }
    }
    return list
  }, [draft.chapters])

  const filteredQuizzes = useMemo(
    () => (assessChapterId === 'all' ? quizItems : quizItems.filter(q => q.chapterId === assessChapterId)),
    [quizItems, assessChapterId],
  )

  const passMark = draft.certificateEnabled
    ? Math.min(100, Math.max(80, Number(draft.certificatePassMark || 80)))
    : Math.min(100, Math.max(0, Number(draft.certificatePassMark ?? 80)))

  const blueprintValid = !!draft.title.trim() && !!(draft.slug || slugifyCourse(draft.title)).trim() && (draft.outcomes || []).some(o => o.trim())
  const curriculumErrors = validateCourse(normalizeCourse(draft))
  const assessmentReady = !draft.certificateEnabled || (quizItems.length > 0 && passMark >= 80)

  const prepareNormalized = (): CourseWithStudio => {
    const normalized = normalizeCourse(draft) as CourseWithStudio
    const outcomes = (normalized.outcomes || []).map(o => o.trim()).filter(Boolean)
    const slug = slugifyCourse(normalized.slug || normalized.title)
    const pricing = coursePricing(normalized)
    return {
      ...normalized,
      slug,
      outcomes,
      objectives: outcomes.length ? outcomes : normalized.objectives,
      isPaid: pricing.isPaid,
      priceAmount: pricing.amount,
      currency: pricing.currency,
      // Legacy column: kept in sync for NGN paid courses only.
      priceNGN: pricing.isPaid && pricing.currency === 'NGN' ? Math.round(pricing.amount) : 0,
      certificatePassMark: passMark,
    }
  }

  /** Pricing errors block save/publish; free courses are forced to 0. */
  const pricingError = (prepared: CourseWithStudio): string => {
    const check = validatePricing({
      isPaid: prepared.isPaid === true,
      priceAmount: prepared.priceAmount ?? 0,
      currency: prepared.currency ?? 'NGN',
    })
    return check.ok ? '' : check.errors.priceAmount || check.errors.currency || 'Check the pricing section.'
  }

  const handleSaveDraft = async () => {
    setError(''); setNotice('')
    const prepared = prepareNormalized()
    if (!prepared.title.trim()) { setError('Course title is required before saving.'); return }
    const errs = validateCourse(prepared)
    if (errs.length) { setError(errs[0]); return }
    const pErr = pricingError(prepared)
    if (pErr) { setError(pErr); return }
    try {
      const saved = await onSaveDraft(prepared, { studyPathway, estimatedDuration, inReview: pipelineStage === 'in_review' })
      clearCourseDraft(prepared.id)
      if (saved) setDraft(cloneCourse(saved))
      setNotice('Saved draft changes.')
    } catch (e: any) {
      setError(e?.message || 'Could not save course.')
    }
  }

  const handlePipeline = async (nextStage: PipelineStage) => {
    setError(''); setNotice('')
    const prepared = prepareNormalized()
    if (!prepared.title.trim()) { setError('Course title is required.'); return }
    const errs = validateCourse(prepared)
    if (errs.length) { setError(errs[0]); return }
    const pErr = pricingError(prepared)
    if (pErr) { setError(pErr); return }
    if (nextStage === 'published' && prepared.certificateEnabled && quizItems.length === 0) {
      setError('Credential-enabled courses require at least one 80%-aligned assessment question before publishing.')
      return
    }
    try {
      await onTransitionStage(prepared, nextStage, { studyPathway, estimatedDuration })
      clearCourseDraft(prepared.id)
      setPipelineStage(nextStage)
      setDraft(prev => ({ ...prev, isPublished: nextStage === 'published' }))
      setNotice(`Course moved to ${nextStage.replace('_', ' ')}.`)
    } catch (e: any) {
      setError(e?.message || 'Could not update publishing stage.')
    }
  }

  const handleApplyOutline = (outline: OutlineResult) => {
    update(d => {
      const nextChapters: Chapter[] = outline.modules.map((m, mi) => {
        const chId = uid(`${d.id}-ch`)
        return {
          id: chId,
          title: m.title,
          lessons: m.lessons.map((l, li) => ({
            id: uid(`${d.id}-l`),
            title: l.title,
            isPreview: mi === 0 && li === 0 ? true : !!l.isPreview,
            blocks: [
              { type: 'heading', level: 2, text: l.title },
              { type: 'paragraph', text: l.summary || `Draft summary for ${l.title}. Use AI Co-Author or edit directly.` },
            ],
          })),
        }
      })
      const next: CourseWithStudio = {
        ...d,
        title: outline.title,
        subtitle: outline.subtitle,
        slug: d._server?.dbId ? d.slug : outline.slug,
        description: outline.description,
        category: outline.category as any,
        level: outline.level,
        credentialType: outline.credentialType,
        estimatedHours: outline.estimatedHours,
        outcomes: outline.outcomes,
        objectives: outline.outcomes,
        certificateEnabled: true,
        certificatePassMark: Math.max(80, Number(d.certificatePassMark || 80)),
        isPublished: false,
        chapters: nextChapters,
      }
      setSelectedChapterId(nextChapters[0]?.id || '')
      setSelectedLessonId(nextChapters[0]?.lessons?.[0]?.id || '')
      setPreviewLessonId(nextChapters[0]?.lessons?.[0]?.id || '')
      const exp: Record<string, boolean> = {}
      nextChapters.forEach(c => { exp[c.id] = true })
      setExpandedChapters(exp)
      return next
    })
    setStudyPathway(outline.studyPathway)
    setEstimatedDuration(outline.estimatedDuration)
    setPipelineStage('draft')
    setSlugTouched(true)
    setAiOpen(false)
    setStep(2)
    setNotice('AI outline applied as an editable Draft. Review modules and lessons in Step 2.')
  }

  const handleInsertLessonBlocks = (chapterId: string, lessonId: string, blocks: Block[], mode: 'append' | 'replace') => {
    update(d => {
      const ch = d.chapters.find(c => c.id === chapterId)
      const l = ch?.lessons.find(x => x.id === lessonId)
      if (!l) return d
      l.blocks = mode === 'replace' ? blocks : [...(l.blocks || []), ...blocks]
      return d
    })
    setSelectedChapterId(chapterId)
    setSelectedLessonId(lessonId)
    setSelectedBlockIdx(null)
    setAiOpen(false)
    setStep(2)
    setNotice(`Inserted ${blocks.length} AI draft block(s) into lesson.`)
  }

  const handleInsertQuizQuestions = (chapterId: string, lessonId: string, questions: GeneratedMcq[]) => {
    update(d => {
      const ch = d.chapters.find(c => c.id === chapterId)
      const l = ch?.lessons.find(x => x.id === lessonId)
      if (!l) return d
      const quizBlocks: Block[] = questions.map(q => {
        const opts = q.options.map(text => ({ id: uid(`${d.id}-opt`), text }))
        return {
          type: 'quiz',
          quiz: {
            id: uid(`${d.id}-quiz`),
            type: 'single',
            question: q.question,
            options: opts,
            correctIds: [opts[q.correctIndex]?.id || opts[0].id],
            explanation: q.explanation,
          },
        }
      })
      l.blocks = [...(l.blocks || []), ...quizBlocks]
      return d
    })
    setAssessChapterId(chapterId)
    setAiOpen(false)
    setStep(3)
    setNotice(`Added ${questions.length} 80%-aligned MCQ question(s) as Draft blocks.`)
  }

  const openAiFor = (tab: CoauthorTab) => {
    setAiTab(tab)
    setAiOpen(true)
  }

  const steps: { num: StudioStep; title: string; sub: string }[] = [
    { num: 1, title: '1. Blueprint & Outcomes', sub: 'Metadata & credential track' },
    { num: 2, title: '2. Module Tree', sub: 'Modules, lessons & blocks' },
    { num: 3, title: '3. 80% Assessment', sub: 'Quizzes & pass mark' },
    { num: 4, title: '4. Preview & Publish', sub: 'Student view & pipeline' },
  ]

  const allLessonsFlat = useMemo(
    () => draft.chapters.flatMap((ch, ci) => ch.lessons.map((l, li) => ({ ch, ci, l, li }))),
    [draft.chapters],
  )
  const previewEntry = allLessonsFlat.find(x => x.l.id === previewLessonId) || allLessonsFlat[0]

  return (
    <div className="fixed inset-0 z-50 bg-[var(--surface-2)] flex flex-col">
      {/* Studio Top Bar */}
      <header className="bg-[var(--surface)] border-b border-[var(--border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold text-lg text-[var(--ink)] truncate">
              {draft.title.trim() || 'Untitled Course'}
            </h2>
            <PipelineBadge stage={pipelineStage} />
            <Badge tone="slate">{credentialTypeLabel(draft.credentialType)}</Badge>
          </div>
          <p className="text-xs text-[var(--muted)]">
            {draft.chapters.length} modules · {allLessonsFlat.length} lessons · {quizItems.length} quiz checks
            {autosaveAt ? ` · draft saved locally ${new Date(autosaveAt).toLocaleTimeString()}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Btn variant="gold" onClick={() => openAiFor(step === 2 ? 'lesson' : step === 3 ? 'quiz' : step === 4 ? 'bias' : 'outline')}>
            <Sparkles size={15} /> AI Co-Author
          </Btn>
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
          <Btn onClick={() => void handleSaveDraft()} disabled={saving}>
            {saving ? 'Saving…' : 'Save Draft'}
          </Btn>
        </div>
      </header>

      {/* 4-Step Horizontal Stepper */}
      <div className="bg-[var(--surface)] border-b border-[var(--border)] px-4 py-2 overflow-x-auto">
        <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-2">
          {steps.map(s => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                step === s.num
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                  : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface)]'
              }`}
            >
              <p className="text-xs font-semibold">{s.title}</p>
              <p className={`text-[11px] ${step === s.num ? 'text-white/75' : 'text-[var(--muted)]'}`}>{s.sub}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Main Studio Workspace */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="max-w-7xl mx-auto space-y-4">
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
          {notice && <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

          {/* STEP 1: Course Blueprint & Learning Outcomes */}
          {step === 1 && (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card
                title="Course Blueprint"
                actions={
                  <Btn variant="ghost" onClick={() => openAiFor('outline')}>
                    <Sparkles size={14} /> Generate Outline with AI
                  </Btn>
                }
                className="lg:col-span-2"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Course title">
                    <Input
                      value={draft.title}
                      placeholder="e.g. Foundations of Interfaith Dialogue"
                      onChange={e => {
                        const title = e.target.value
                        update(d => {
                          d.title = title
                          if (!slugTouched && !d._server?.dbId) d.slug = slugifyCourse(title)
                          return d
                        })
                      }}
                    />
                  </Field>
                  <div>
                    <Field label="URL slug">
                      <div className="flex gap-1.5">
                        <Input
                          value={draft.slug}
                          placeholder="foundations-of-interfaith-dialogue"
                          onChange={e => {
                            setSlugTouched(true)
                            const nextSlug = slugifyCourse(e.target.value)
                            update(d => { d.slug = nextSlug; return d })
                          }}
                        />
                        <Btn
                          variant="ghost"
                          onClick={async () => {
                            const s = slugifyCourse(draft.slug || draft.title)
                            const ok = await checkSlug.mutateAsync({ slug: s, excludeExternalId: draft.id })
                            setSlugMsg(ok ? `Slug "${s}" is available.` : `Slug "${s}" is already in use.`)
                          }}
                        >
                          Check
                        </Btn>
                      </div>
                    </Field>
                    {slugMsg && <p className="mt-1 text-xs text-[var(--muted)]">{slugMsg}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Short summary (subtitle)">
                      <Input
                        value={draft.subtitle}
                        placeholder="One-sentence promise shown on course cards"
                        onChange={e => update(d => { d.subtitle = e.target.value; return d })}
                      />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Full summary (description)">
                      <Textarea
                        rows={4}
                        value={draft.description}
                        placeholder="Academic scope, traditions covered, and non-confessional approach"
                        onChange={e => update(d => { d.description = e.target.value; return d })}
                      />
                    </Field>
                  </div>
                  <Field label="Religious tradition / category">
                    <Select
                      value={COURSE_CATEGORIES.includes(draft.category as any) ? draft.category : '__custom__'}
                      onChange={e => {
                        if (e.target.value !== '__custom__') update(d => { d.category = e.target.value as any; return d })
                      }}
                    >
                      {COURSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      {!COURSE_CATEGORIES.includes(draft.category as any) && <option value="__custom__">{draft.category}</option>}
                    </Select>
                  </Field>
                  <Field label="Study Pathway">
                    <Select value={studyPathway} onChange={e => setStudyPathway(e.target.value)}>
                      <option value="">Standalone / Unassigned</option>
                      {PATHWAYS.map(p => <option key={p.title} value={p.title}>{p.title}</option>)}
                    </Select>
                  </Field>
                  <Field label="Credential Type">
                    <Select
                      value={normalizeCredentialType(draft.credentialType)}
                      onChange={e => update(d => { d.credentialType = e.target.value as CredentialType; return d })}
                    >
                      {(Object.keys(CREDENTIAL_TYPE_LABELS) as CredentialType[]).map(key => (
                        <option key={key} value={key}>{CREDENTIAL_TYPE_LABELS[key]}</option>
                      ))}
                    </Select>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">{CREDENTIAL_TYPE_DESCRIPTIONS[normalizeCredentialType(draft.credentialType)]}</p>
                    <p className="mt-1 text-[11px] text-amber-700">Self-paced interfaith study credential tracks — not formal accredited university degrees.</p>
                  </Field>
                  <Field label="Study Level">
                    <Select
                      value={draft.level}
                      onChange={e => update(d => { d.level = e.target.value as Level; return d })}
                    >
                      {COURSE_LEVELS.map(lvl => <option key={lvl} value={lvl}>{lvl}</option>)}
                    </Select>
                  </Field>
                  <Field label="Estimated duration label">
                    <Input
                      value={estimatedDuration}
                      placeholder="e.g. 3-4 hours"
                      onChange={e => setEstimatedDuration(e.target.value)}
                    />
                  </Field>
                  <Field label="Estimated study hours">
                    <Input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={draft.estimatedHours ?? 2}
                      onChange={e => update(d => { d.estimatedHours = Math.max(0.5, Number(e.target.value) || 1); return d })}
                    />
                  </Field>
                  <div className="block">
                    <span className="block text-xs font-medium text-[var(--muted)] mb-1">Pricing</span>
                    <div className="flex flex-wrap items-center gap-4" role="radiogroup" aria-label="Course pricing">
                      <label className="flex items-center gap-2 text-sm text-[var(--ink)]">
                        <input
                          type="radio"
                          name="course-pricing"
                          checked={!draft.isPaid}
                          onChange={() => update(d => { d.isPaid = false; d.priceAmount = 0; d.priceNGN = 0; d.currency = 'NGN'; return d })}
                          data-testid="pricing-free"
                        />
                        Free
                      </label>
                      <label className="flex items-center gap-2 text-sm text-[var(--ink)]">
                        <input
                          type="radio"
                          name="course-pricing"
                          checked={draft.isPaid === true}
                          onChange={() => update(d => { d.isPaid = true; return d })}
                          data-testid="pricing-paid"
                        />
                        Paid
                      </label>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">
                      Free courses enroll with one click. Paid courses route learners through checkout.
                    </p>
                  </div>
                  {draft.isPaid && (
                    <>
                      <Field label="Currency">
                        <Select
                          value={draft.currency === 'USD' ? 'USD' : 'NGN'}
                          onChange={e => update(d => { d.currency = e.target.value === 'USD' ? 'USD' : 'NGN'; return d })}
                          data-testid="pricing-currency"
                        >
                          <option value="NGN">NGN (₦)</option>
                          <option value="USD">USD ($)</option>
                        </Select>
                      </Field>
                      <Field label={draft.currency === 'USD' ? 'Price (USD)' : 'Price (₦)'}>
                        <Input
                          type="number"
                          min={0}
                          step={draft.currency === 'USD' ? 0.01 : 100}
                          value={draft.priceAmount ?? 0}
                          onChange={e => update(d => { d.priceAmount = Math.max(0, Number(e.target.value) || 0); return d })}
                          data-testid="pricing-amount"
                        />
                        <p className="mt-1 text-[11px] text-[var(--muted)]">
                          Must be greater than 0 for paid courses. Saved with the draft; change it any time before or after publishing.
                        </p>
                      </Field>
                    </>
                  )}
                  {!draft.isPaid && (
                    <p className="text-[11px] text-[var(--muted)]">This course is free: price is fixed at 0.</p>
                  )}
                </div>
              </Card>

              <div className="space-y-4">
                <Card title="Credential & 80% Pass Rule">
                  <label className="flex items-start gap-2 text-sm text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={!!draft.certificateEnabled}
                      onChange={e => {
                        const checked = e.target.checked
                        update(d => {
                          d.certificateEnabled = checked
                          if (checked) d.certificatePassMark = Math.max(80, Number(d.certificatePassMark || 80))
                          return d
                        })
                      }}
                      className="mt-1"
                    />
                    <span>Enable {credentialTypeLabel(draft.credentialType)} issuance upon completion</span>
                  </label>
                  <Field label="Assessment pass mark (%) — 80%+ enforced for credentials">
                    <Input
                      type="number"
                      min={draft.certificateEnabled ? 80 : 0}
                      max={100}
                      value={passMark}
                      onChange={e => {
                        const val = Number(e.target.value)
                        update(d => {
                          d.certificatePassMark = d.certificateEnabled ? Math.min(100, Math.max(80, val || 80)) : Math.min(100, Math.max(0, val || 0))
                          return d
                        })
                      }}
                    />
                  </Field>
                  <label className="flex items-center gap-2 text-sm text-[var(--ink)] pt-1">
                    <input
                      type="checkbox"
                      checked={draft.voice_enabled !== false}
                      onChange={e => update(d => { d.voice_enabled = e.target.checked; return d })}
                    />
                    <span>Read-aloud voice player enabled</span>
                  </label>
                </Card>

                <Card
                  title="Learning Outcomes"
                  actions={
                    <Btn
                      variant="ghost"
                      onClick={() => update(d => {
                        d.outcomes = [...(d.outcomes || []), '']
                        return d
                      })}
                    >
                      <Plus size={14} /> Add bullet
                    </Btn>
                  }
                >
                  <p className="text-xs text-[var(--muted)]">Structured bullet outcomes displayed on the syllabus and used to align assessments.</p>
                  <div className="space-y-2">
                    {(draft.outcomes || []).map((o, idx) => (
                      <div key={idx} className="flex gap-1.5 items-center">
                        <span className="text-xs font-mono text-[var(--muted)] w-4">{idx + 1}.</span>
                        <Input
                          value={o}
                          placeholder="e.g. Compare hospitality practices across traditions"
                          onChange={e => update(d => {
                            d.outcomes[idx] = e.target.value
                            d.objectives = d.outcomes
                            return d
                          })}
                        />
                        <Btn
                          variant="danger"
                          disabled={(draft.outcomes || []).length <= 1}
                          onClick={() => update(d => {
                            d.outcomes = d.outcomes.filter((_, i) => i !== idx)
                            d.objectives = d.outcomes
                            return d
                          })}
                        >
                          <Trash2 size={13} />
                        </Btn>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* STEP 2: Hierarchical Module Tree Manager */}
          {step === 2 && (
            <div className="grid gap-4 lg:grid-cols-[340px_1fr] items-start">
              {/* Left pane: Hierarchical Module -> Lesson -> Block Tree */}
              <Card
                title="Module Tree"
                actions={
                  <Btn
                    variant="ghost"
                    onClick={() => update(d => {
                      const ch: Chapter = {
                        id: uid(`${d.id}-ch`),
                        title: `Module ${d.chapters.length + 1}`,
                        lessons: [{
                          id: uid(`${d.id}-l`),
                          title: 'New lesson',
                          isPreview: false,
                          blocks: [defaultBlock('paragraph', d.id)],
                        }],
                      }
                      d.chapters.push(ch)
                      setExpandedChapters(prev => ({ ...prev, [ch.id]: true }))
                      setSelectedChapterId(ch.id)
                      setSelectedLessonId(ch.lessons[0].id)
                      setSelectedBlockIdx(null)
                      return d
                    })}
                  >
                    <Plus size={14} /> Module
                  </Btn>
                }
              >
                <div className="space-y-2 max-h-[65vh] overflow-auto pr-1" data-testid="module-tree">
                  {draft.chapters.map((ch, ci) => {
                    const expanded = expandedChapters[ch.id] !== false
                    return (
                      <div key={ch.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                        <div className="flex items-center gap-1 p-2">
                          <button
                            type="button"
                            onClick={() => setExpandedChapters(p => ({ ...p, [ch.id]: !expanded }))}
                            className="p-1 text-[var(--muted)] hover:text-[var(--ink)]"
                            aria-label={expanded ? 'Collapse module' : 'Expand module'}
                          >
                            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapterId(ch.id)
                              if (ch.lessons[0]) setSelectedLessonId(ch.lessons[0].id)
                              setSelectedBlockIdx(null)
                            }}
                            className={`flex-1 text-left text-xs font-semibold truncate ${selectedChapterId === ch.id ? 'text-[var(--accent-text)]' : 'text-[var(--ink)]'}`}
                          >
                            <FolderTree size={12} className="inline mr-1" />
                            {ci + 1}. {ch.title}
                          </button>
                          <button type="button" disabled={ci === 0} onClick={() => update(d => { d.chapters = move(d.chapters, ci, ci - 1); return d })} className="px-1 text-xs disabled:opacity-30">↑</button>
                          <button type="button" disabled={ci === draft.chapters.length - 1} onClick={() => update(d => { d.chapters = move(d.chapters, ci, ci + 1); return d })} className="px-1 text-xs disabled:opacity-30">↓</button>
                        </div>
                        {expanded && (
                          <div className="border-t border-[var(--border)] bg-[var(--surface)] p-2 space-y-1.5">
                            {ch.lessons.map((l, li) => {
                              const isSel = selectedLessonId === l.id
                              return (
                                <div key={l.id} className="space-y-1">
                                  <button
                                    type="button"
                                    onClick={() => { setSelectedChapterId(ch.id); setSelectedLessonId(l.id); setSelectedBlockIdx(null) }}
                                    className={`w-full flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs ${
                                      isSel && selectedBlockIdx === null
                                        ? 'bg-[var(--ink)] text-white font-medium'
                                        : isSel
                                          ? 'bg-[var(--surface-2)] text-[var(--ink)] font-medium'
                                          : 'hover:bg-[var(--surface-2)] text-[var(--ink)]'
                                    }`}
                                  >
                                    <span className="truncate"><FileText size={11} className="inline mr-1" />{ci + 1}.{li + 1} {l.title}</span>
                                    <span className={`text-[10px] ${isSel && selectedBlockIdx === null ? 'text-white/75' : 'text-[var(--muted)]'}`}>
                                      {l.blocks.length}b
                                    </span>
                                  </button>
                                  {isSel && (
                                    <div className="pl-4 space-y-0.5">
                                      {l.blocks.map((b, bi) => (
                                        <button
                                          key={bi}
                                          type="button"
                                          onClick={() => setSelectedBlockIdx(bi)}
                                          className={`w-full text-left rounded px-2 py-1 text-[11px] truncate ${
                                            selectedBlockIdx === bi
                                              ? 'bg-[var(--accent)]/25 text-[var(--ink)] font-medium'
                                              : 'text-[var(--muted)] hover:bg-[var(--surface-2)]'
                                          }`}
                                        >
                                          {bi + 1}. {blockLabel(b)}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                            <button
                              type="button"
                              onClick={() => update(d => {
                                const target = d.chapters.find(c => c.id === ch.id)
                                if (!target) return d
                                const nl: Lesson = {
                                  id: uid(`${d.id}-l`),
                                  title: `Lesson ${target.lessons.length + 1}`,
                                  isPreview: false,
                                  blocks: [defaultBlock('paragraph', d.id)],
                                }
                                target.lessons.push(nl)
                                setSelectedChapterId(ch.id)
                                setSelectedLessonId(nl.id)
                                setSelectedBlockIdx(null)
                                return d
                              })}
                              className="w-full rounded border border-dashed border-[var(--border)] py-1 text-[11px] text-[var(--muted)] hover:bg-[var(--surface-2)]"
                            >
                              + Add lesson
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Card>

              {/* Right pane: Selected Module / Lesson / Block Inspector */}
              <div className="space-y-4">
                {activeChapter && (
                  <Card
                    title="Selected Module & Lesson"
                    actions={
                      <div className="flex flex-wrap gap-1.5">
                        <Btn variant="gold" onClick={() => openAiFor('lesson')}>
                          <Sparkles size={14} /> AI Draft Lesson &amp; Diagram
                        </Btn>
                        <Btn variant="ghost" onClick={() => openAiFor('bias')}>
                          <AlertTriangle size={14} /> Tone &amp; Bias Check
                        </Btn>
                        {draft.chapters.length > 1 && (
                          <Btn
                            variant="danger"
                            onClick={() => update(d => {
                              d.chapters = d.chapters.filter(c => c.id !== activeChapter.id)
                              setSelectedChapterId(d.chapters[0]?.id || '')
                              setSelectedLessonId(d.chapters[0]?.lessons?.[0]?.id || '')
                              setSelectedBlockIdx(null)
                              return d
                            })}
                          >
                            Delete module
                          </Btn>
                        )}
                      </div>
                    }
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Module title">
                        <Input
                          value={activeChapter.title}
                          onChange={e => update(d => {
                            const ch = d.chapters.find(c => c.id === activeChapter.id)
                            if (ch) ch.title = e.target.value
                            return d
                          })}
                        />
                      </Field>
                      {activeLesson && (
                        <Field label="Lesson title">
                          <Input
                            value={activeLesson.title}
                            onChange={e => update(d => {
                              const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                              if (l) l.title = e.target.value
                              return d
                            })}
                          />
                        </Field>
                      )}
                    </div>
                    {activeLesson && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <label className="flex items-center gap-2 text-xs text-[var(--ink)]">
                          <input
                            type="checkbox"
                            checked={!!activeLesson.isPreview}
                            onChange={e => update(d => {
                              const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                              if (l) l.isPreview = e.target.checked
                              return d
                            })}
                          />
                          Free preview lesson (visible before enrollment)
                        </label>
                        {activeChapter.lessons.length > 1 && (
                          <Btn
                            variant="danger"
                            onClick={() => update(d => {
                              const ch = d.chapters.find(c => c.id === activeChapter.id)
                              if (!ch) return d
                              ch.lessons = ch.lessons.filter(x => x.id !== activeLesson.id)
                              setSelectedLessonId(ch.lessons[0]?.id || '')
                              setSelectedBlockIdx(null)
                              return d
                            })}
                          >
                            Delete lesson
                          </Btn>
                        )}
                      </div>
                    )}
                  </Card>
                )}

                {activeChapter && activeLesson && (
                  <Card title={`Content Blocks (${activeLesson.blocks.length})`}>
                    <div className="space-y-3">
                      {activeLesson.blocks.map((b, bi) => {
                        if (selectedBlockIdx !== null && selectedBlockIdx !== bi) return null
                        return (
                          <div key={bi} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--ink)]">{bi + 1}. {blockLabel(b)}</span>
                              <div className="flex gap-1">
                                {selectedBlockIdx !== null && (
                                  <Btn variant="ghost" onClick={() => setSelectedBlockIdx(null)}>Show all blocks</Btn>
                                )}
                                <Btn
                                  variant="ghost"
                                  disabled={bi === 0}
                                  onClick={() => update(d => {
                                    const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                                    if (l) l.blocks = move(l.blocks, bi, bi - 1)
                                    return d
                                  })}
                                >↑</Btn>
                                <Btn
                                  variant="ghost"
                                  disabled={bi === activeLesson.blocks.length - 1}
                                  onClick={() => update(d => {
                                    const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                                    if (l) l.blocks = move(l.blocks, bi, bi + 1)
                                    return d
                                  })}
                                >↓</Btn>
                                <Btn
                                  variant="danger"
                                  disabled={activeLesson.blocks.length <= 1}
                                  onClick={() => update(d => {
                                    const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                                    if (l) l.blocks = l.blocks.filter((_, idx) => idx !== bi)
                                    setSelectedBlockIdx(null)
                                    return d
                                  })}
                                >Remove</Btn>
                              </div>
                            </div>
                            <BlockEditor
                              block={b}
                              courseId={draft.id}
                              onChange={nb => update(d => {
                                const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                                if (l) l.blocks[bi] = nb
                                return d
                              })}
                            />
                          </div>
                        )
                      })}
                      <AddBlockBar
                        onAdd={type => update(d => {
                          const l = d.chapters.find(c => c.id === activeChapter.id)?.lessons.find(x => x.id === activeLesson.id)
                          if (l) {
                            l.blocks.push(defaultBlock(type, d.id))
                            setSelectedBlockIdx(null)
                          }
                          return d
                        })}
                      />
                    </div>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: 80% Assessment Builder */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                <Card title="80% Credential Assessment Summary" className="lg:col-span-2">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                      <p className="text-xs text-[var(--muted)]">Total Questions</p>
                      <p className="text-2xl font-semibold text-[var(--ink)]">{quizItems.length}</p>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                      <p className="text-xs text-[var(--muted)]">Pass Mark</p>
                      <p className="text-2xl font-semibold text-[var(--ink)]">{passMark}%</p>
                    </div>
                    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                      <p className="text-xs text-[var(--muted)]">Required Correct</p>
                      <p className="text-2xl font-semibold text-[var(--ink)]">
                        {quizItems.length ? Math.ceil((quizItems.length * passMark) / 100) : 0} / {quizItems.length}
                      </p>
                    </div>
                  </div>
                  {draft.certificateEnabled && quizItems.length === 0 && (
                    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Credential issuance is enabled with an {passMark}% pass mark. Add at least one multiple-choice assessment before publishing.
                    </p>
                  )}
                </Card>

                <Card title="Add Questions">
                  <Field label="Target module">
                    <Select value={assessChapterId} onChange={e => setAssessChapterId(e.target.value)}>
                      <option value="all">All modules ({quizItems.length} questions)</option>
                      {draft.chapters.map((ch, i) => (
                        <option key={ch.id} value={ch.id}>{i + 1}. {ch.title}</option>
                      ))}
                    </Select>
                  </Field>
                  <div className="flex flex-col gap-2 pt-1">
                    <Btn
                      onClick={() => update(d => {
                        const ch = (assessChapterId === 'all' ? d.chapters[0] : d.chapters.find(c => c.id === assessChapterId)) || d.chapters[0]
                        if (!ch) return d
                        const targetLesson = ch.lessons[ch.lessons.length - 1] || ch.lessons[0]
                        if (!targetLesson) return d
                        targetLesson.blocks.push(defaultBlock('quiz', d.id))
                        return d
                      })}
                    >
                      <HelpCircle size={14} /> + Add 4-Option MCQ
                    </Btn>
                    <Btn variant="gold" onClick={() => openAiFor('quiz')}>
                      <Sparkles size={14} /> AI Generate 80%-Aligned MCQs
                    </Btn>
                  </div>
                </Card>
              </div>

              {filteredQuizzes.length === 0 ? (
                <Card title="Module & Final Exam Questions">
                  <p className="text-sm text-[var(--muted)]">No assessment questions in this selection yet. Click <strong>+ Add 4-Option MCQ</strong> or <strong>AI Generate 80%-Aligned MCQs</strong>.</p>
                </Card>
              ) : (
                <div className="space-y-3">
                  {filteredQuizzes.map((item, idx) => (
                    <Card
                      key={`${item.lessonId}:${item.blockIndex}`}
                      title={`Question ${idx + 1} · ${item.chapterTitle} → ${item.lessonTitle}`}
                      actions={
                        <Btn
                          variant="danger"
                          onClick={() => update(d => {
                            const l = d.chapters.find(c => c.id === item.chapterId)?.lessons.find(x => x.id === item.lessonId)
                            if (l) {
                              l.blocks = l.blocks.filter((_, bi) => bi !== item.blockIndex)
                              if (l.blocks.length === 0) l.blocks = [defaultBlock('paragraph', d.id)]
                            }
                            return d
                          })}
                        >
                          Remove question
                        </Btn>
                      }
                    >
                      <QuizEditor
                        quiz={item.quiz}
                        courseId={draft.id}
                        onChange={nq => update(d => {
                          const l = d.chapters.find(c => c.id === item.chapterId)?.lessons.find(x => x.id === item.lessonId)
                          if (l) l.blocks[item.blockIndex] = { type: 'quiz', quiz: nq }
                          return d
                        })}
                      />
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Live Student Preview & Publishing Pipeline */}
          {step === 4 && (
            <div className="grid gap-4 lg:grid-cols-[1fr_360px] items-start">
              <Card
                title="Live Student Preview"
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={previewEntry?.l.id || ''}
                      onChange={e => setPreviewLessonId(e.target.value)}
                      className="max-w-[260px]"
                    >
                      {allLessonsFlat.map(({ ch, ci, l, li }) => (
                        <option key={l.id} value={l.id}>{ci + 1}.{li + 1} {ch.title} · {l.title}</option>
                      ))}
                    </Select>
                    {draft.slug && previewEntry && (
                      <Btn
                        variant="ghost"
                        onClick={() => window.open(`/learn/${draft.slug}/${previewEntry.l.id}`, '_blank', 'noopener,noreferrer')}
                      >
                        <ExternalLink size={14} /> Open Reader Tab
                      </Btn>
                    )}
                  </div>
                }
              >
                <p className="text-xs text-[var(--muted)] mb-3">
                  Exact learner reading and quiz view (sandboxed preview — no progress or attempts saved).
                </p>
                {previewEntry ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-5 space-y-4">
                    <div className="border-b border-[var(--border)] pb-3">
                      <p className="text-xs uppercase tracking-wide text-[var(--accent-text)] font-semibold">{previewEntry.ch.title}</p>
                      <h3 className="text-xl font-semibold text-[var(--ink)]">{previewEntry.l.title}</h3>
                    </div>
                    <article className="reading-text space-y-3">
                      {previewEntry.l.blocks.map((b, i) => <BlockView key={i} block={b} index={i} />)}
                    </article>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--muted)]">Add at least one lesson to preview.</p>
                )}
              </Card>

              <div className="space-y-4">
                <Card title="Publishing Pipeline">
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {(['draft', 'in_review', 'published', 'archived'] as PipelineStage[]).map(st => (
                      <div
                        key={st}
                        className={`rounded-lg border px-2.5 py-2 font-medium capitalize ${
                          pipelineStage === st
                            ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                            : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 pt-2 text-xs">
                    <ReadinessRow ok={blueprintValid} label="Blueprint title, slug & outcomes complete" />
                    <ReadinessRow ok={curriculumErrors.length === 0} label="Modules, lessons & blocks valid" />
                    <ReadinessRow ok={assessmentReady} label={`80%+ assessment ready (${quizItems.length} quiz check(s))`} />
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <Btn variant="ghost" onClick={() => openAiFor('bias')}>
                      <AlertTriangle size={14} /> Run AI Tone &amp; Bias Check
                    </Btn>
                    <Btn variant="ghost" disabled={saving} onClick={() => void handlePipeline('draft')}>
                      Save as Draft
                    </Btn>
                    {pipelineStage !== 'in_review' && pipelineStage !== 'published' && (
                      <Btn variant="gold" disabled={saving} onClick={() => void handlePipeline('in_review')}>
                        Submit for Review
                      </Btn>
                    )}
                    {pipelineStage !== 'published' && (
                      <Btn disabled={saving || !blueprintValid || curriculumErrors.length > 0 || !assessmentReady} onClick={() => void handlePipeline('published')}>
                        <Send size={14} /> Publish Course
                      </Btn>
                    )}
                    {pipelineStage === 'published' && (
                      <Btn variant="ghost" disabled={saving} onClick={() => void handlePipeline('draft')}>
                        Unpublish to Draft
                      </Btn>
                    )}
                    {pipelineStage !== 'archived' && (
                      <Btn variant="danger" disabled={saving} onClick={() => void handlePipeline('archived')}>
                        Archive Course
                      </Btn>
                    )}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Step Navigation */}
      <footer className="bg-[var(--surface)] border-t border-[var(--border)] px-4 py-2.5 flex items-center justify-between gap-3">
        <Btn variant="ghost" disabled={step === 1} onClick={() => setStep(s => Math.max(1, s - 1) as StudioStep)}>
          <ArrowLeft size={14} /> Previous step
        </Btn>
        <div className="text-xs text-[var(--muted)] flex items-center gap-1.5">
          <Layers size={14} /> Step {step} of 4
        </div>
        <Btn disabled={step === 4} onClick={() => setStep(s => Math.min(4, s + 1) as StudioStep)}>
          Next step <ArrowRight size={14} />
        </Btn>
      </footer>

      <CourseCoauthorDrawer
        open={aiOpen}
        initialTab={aiTab}
        course={draft}
        selectedChapterId={activeChapter?.id}
        selectedLessonId={activeLesson?.id}
        onClose={() => setAiOpen(false)}
        onApplyOutline={handleApplyOutline}
        onInsertLessonBlocks={handleInsertLessonBlocks}
        onInsertQuizQuestions={handleInsertQuizQuestions}
      />
    </div>
  )
}

export function PipelineBadge({ stage }: { stage: PipelineStage }) {
  const map: Record<PipelineStage, { tone: string; label: string }> = {
    draft: { tone: 'amber', label: 'Draft' },
    in_review: { tone: 'navy', label: 'In Review' },
    published: { tone: 'green', label: 'Published' },
    archived: { tone: 'red', label: 'Archived' },
  }
  const item = map[stage] || map.draft
  return <Badge tone={item.tone}>{item.label}</Badge>
}

function ReadinessRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> : <Eye size={14} className="text-amber-600 shrink-0" />}
      <span className={ok ? 'text-[var(--ink)]' : 'text-amber-800'}>{label}</span>
    </div>
  )
}
