import { useEffect, useMemo, useRef, useState } from 'react'
import type { Block, Chapter, Course, Lesson, Quiz } from '../../types'
import { saveCourseDraft } from '../../lib/admin/courseDrafts'
import { Btn, Card, Field, Input, Select, Textarea } from './adminUi'
import { supabase } from '../../lib/supabase/client'
import { sanitizeSvg, DIAGRAM_TEMPLATES } from '../../features/reader/DiagramBlock'
import { BlockView } from '../../features/reader/blocks'

type Props = {
  course: Course
  onSave: (course: Course) => void
  onCancel: () => void
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

function cloneCourse(c: Course): Course {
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

function defaultQuiz(courseId: string): Quiz {
  const a = uid(`${courseId}-opt`)
  const b = uid(`${courseId}-opt`)
  return {
    id: uid(`${courseId}-quiz`),
    type: 'single',
    question: 'New question',
    options: [{ id: a, text: 'Option A' }, { id: b, text: 'Option B' }],
    correctIds: [a],
    explanation: 'Explanation for the correct answer.',
  }
}

export function defaultBlock(type: Block['type'], courseId: string): Block {
  switch (type) {
    case 'heading': return { type: 'heading', level: 2, text: 'New heading' }
    case 'paragraph': return { type: 'paragraph', text: 'New paragraph text.' }
    case 'list': return { type: 'list', style: 'bullet', items: ['First item'] }
    case 'takeaway': return { type: 'takeaway', text: 'Key takeaway text.' }
    case 'note': return { type: 'note', variant: 'info', title: '', text: 'Note text.' }
    case 'code': return { type: 'code', language: 'text', filename: '', code: '' }
    case 'quiz': return { type: 'quiz', quiz: defaultQuiz(courseId) }
    case 'diagram': return {
      type: 'diagram', template: 'timeline', caption: 'Diagram caption', alt: 'Describe the diagram for screen readers',
      items: [{ label: 'First', text: 'Description' }, { label: 'Second', text: 'Description' }],
    }
    case 'divider': return { type: 'divider' }
  }
}

export function blockLabel(b: Block): string {
  switch (b.type) {
    case 'heading': return `Heading ${b.level}`
    case 'paragraph': return 'Paragraph'
    case 'list': return `List (${b.style})`
    case 'takeaway': return 'Takeaway'
    case 'note': return `Note (${b.variant})`
    case 'code': return `Code${b.language ? ` (${b.language})` : ''}`
    case 'quiz': return `Quiz (${b.quiz.type})`
    case 'diagram': return `Diagram (${b.template || 'image'})`
    case 'divider': return 'Divider'
  }
}

export function normalizeCourse(course: Course): Course {
  const chapters = (course.chapters || []).map((ch, ci) => {
    const lessons = (ch.lessons || []).map((l, li) => {
      const blocks = (l.blocks || []).map(b => normalizeBlock(b)).filter(Boolean) as Block[]
      return {
        ...l,
        title: (l.title || '').trim() || `Lesson ${li + 1}`,
        isPreview: !!l.isPreview,
        blocks,
      }
    })
    return {
      ...ch,
      title: (ch.title || '').trim() || `Chapter ${ci + 1}`,
      lessons,
    }
  })
  return { ...course, chapters }
}

function normalizeBlock(b: Block): Block | null {
  if (!b || typeof b !== 'object') return null
  switch (b.type) {
    case 'heading':
      return { type: 'heading', level: b.level === 3 ? 3 : 2, text: String(b.text || '').trim() || 'Heading' }
    case 'paragraph':
      return { type: 'paragraph', text: String(b.text || '').trim() }
    case 'list':
      return { type: 'list', style: b.style === 'numbered' ? 'numbered' : 'bullet', items: (b.items || []).map(i => String(i)) }
    case 'takeaway':
      return { type: 'takeaway', text: String(b.text || '').trim() }
    case 'note': {
      const variant = b.variant === 'warning' || b.variant === 'tip' ? b.variant : 'info'
      const out: any = { type: 'note', variant, text: String(b.text || '').trim() }
      if (b.title && String(b.title).trim()) out.title = String(b.title).trim()
      return out
    }
    case 'code': {
      const out: any = { type: 'code', language: String(b.language || 'text').trim() || 'text', code: String(b.code || '') }
      if (b.filename && String(b.filename).trim()) out.filename = String(b.filename).trim()
      return out
    }
    case 'quiz':
      return { type: 'quiz', quiz: normalizeQuiz(b.quiz) }
    case 'diagram': {
      const template = (DIAGRAM_TEMPLATES as readonly string[]).includes(String(b.template)) ? b.template : undefined
      const out: any = {
        type: 'diagram',
        caption: String(b.caption || '').trim(),
        alt: String(b.alt || '').trim(),
        items: (b.items || []).map(i => ({ label: String(i?.label || '').trim(), text: String(i?.text || '').trim() })).filter(i => i.label),
      }
      if (template) out.template = template
      if (b.imageUrl && /^(https?:\/\/|\/)/.test(String(b.imageUrl))) out.imageUrl = String(b.imageUrl)
      return out
    }
    case 'divider':
      return { type: 'divider' }
    default:
      return null
  }
}

function normalizeQuiz(q: Quiz): Quiz {
  let options = (q.options || []).map((o, i) => ({ id: o.id || uid('opt'), text: String(o.text || `Option ${i + 1}`) }))
  let type = q.type
  if (type === 'truefalse') {
    // Ensure canonical True/False options exist
    const t = options.find(o => o.id === 't' || /^true$/i.test(o.text)) || { id: 't', text: 'True' }
    const f = options.find(o => o.id === 'f' || /^false$/i.test(o.text)) || { id: 'f', text: 'False' }
    options = [{ id: t.id || 't', text: 'True' }, { id: f.id || 'f', text: 'False' }]
  } else {
    if (options.length < 2) {
      while (options.length < 2) options.push({ id: uid('opt'), text: `Option ${options.length + 1}` })
    }
  }
  const validIds = new Set(options.map(o => o.id))
  let correctIds = (q.correctIds || []).filter(id => validIds.has(id))
  if (correctIds.length === 0) correctIds = [options[0].id]
  if (type === 'single' || type === 'truefalse') correctIds = [correctIds[0]]
  return {
    id: q.id || uid('quiz'),
    type: type === 'multi' || type === 'truefalse' ? type : 'single',
    question: String(q.question || '').trim() || 'Question',
    options,
    correctIds,
    explanation: String(q.explanation || '').trim(),
  }
}

export function validateCourse(course: Course): string[] {
  const errs: string[] = []
  if (!course.chapters || course.chapters.length === 0) errs.push('Add at least one chapter.')
  course.chapters?.forEach((ch, ci) => {
    if (!ch.lessons || ch.lessons.length === 0) errs.push(`Chapter ${ci + 1} needs at least one lesson.`)
    ch.lessons?.forEach((l, li) => {
      if (!l.blocks || l.blocks.length === 0) errs.push(`Chapter ${ci + 1}, lesson ${li + 1} needs at least one block.`)
      l.blocks?.forEach((b, bi) => {
        if (b.type === 'quiz') {
          if (!b.quiz.question?.trim()) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1}, block ${bi + 1} needs a question.`)
          if (!b.quiz.options || b.quiz.options.length < 2) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1} needs at least 2 options.`)
          if (!b.quiz.correctIds || b.quiz.correctIds.length === 0) errs.push(`Quiz in chapter ${ci + 1}, lesson ${li + 1} needs a correct answer.`)
        }
      })
    })
  })
  return errs
}

function validateDiagram(b: Extract<Block, { type: 'diagram' }>, label: string): string[] {
  const errs: string[] = []
  if (!String(b.caption || '').trim() && !b.imageUrl) errs.push(`${label} needs a caption or image.`)
  if (!String(b.alt || '').trim()) errs.push(`${label} needs alt text.`)
  if (!b.template && !b.imageUrl) errs.push(`${label} needs a template or an image.`)
  return errs
}

export function CourseContentEditor({ course, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Course>(() => cloneCourse(course))
  const [errors, setErrors] = useState<string[]>([])
  const [expandedLesson, setExpandedLesson] = useState<string | null>(() => course.chapters?.[0]?.lessons?.[0]?.id || null)
  const [autosaveAt, setAutosaveAt] = useState<string | null>(null)
  const [previewLessonId, setPreviewLessonId] = useState<string | null>(null)
  const hydratedKey = useRef<string>('')

  const update = (fn: (d: Course) => Course) => setDraft(d => fn(cloneCourse(d)))

  // If a different course is opened, reset editor state.
  useEffect(() => {
    if (hydratedKey.current === course.id) return
    hydratedKey.current = course.id
    setDraft(cloneCourse(course))
    setErrors([])
    setExpandedLesson(course.chapters?.[0]?.lessons?.[0]?.id || null)
  }, [course])

  // Local draft autosave (browser-local) to reduce data loss; server save is explicit.
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        saveCourseDraft(draft)
        setAutosaveAt(new Date().toISOString())
      } catch {
        // ignore
      }
    }, 800)
    return () => window.clearTimeout(t)
  }, [draft])

  const stats = useMemo(() => {
    const chapters = draft.chapters?.length || 0
    const lessons = draft.chapters?.reduce((s, c) => s + (c.lessons?.length || 0), 0) || 0
    const blocks = draft.chapters?.reduce((s, c) => s + c.lessons.reduce((x, l) => x + (l.blocks?.length || 0), 0), 0) || 0
    return { chapters, lessons, blocks }
  }, [draft])

  const addChapter = () => update(d => {
    const ch: Chapter = { id: uid(d.id + '-ch'), title: `Chapter ${(d.chapters?.length || 0) + 1}`, lessons: [] }
    const lesson: Lesson = { id: uid(d.id + '-l'), title: 'New lesson', isPreview: false, blocks: [defaultBlock('paragraph', d.id)] }
    ch.lessons = [lesson]
    d.chapters = [...(d.chapters || []), ch]
    setExpandedLesson(lesson.id)
    return d
  })

  const save = () => {
    const normalized = normalizeCourse(draft)
    const errs = validateCourse(normalized)
    setErrors(errs)
    if (errs.length) return
    onSave(normalized)
  }

  return (
    <div className="fixed inset-0 z-50 bg-[var(--surface-2)] flex flex-col">
      <div className="bg-[var(--surface)] border-b border-[var(--border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-lg text-[var(--ink)] truncate">Edit curriculum: {draft.title}</h2>
          <p className="text-xs text-slate-500">
            {stats.chapters} chapters · {stats.lessons} lessons · {stats.blocks} blocks · <span className="font-mono">{draft.slug}</span>
            {autosaveAt ? ` · local draft autosaved ${new Date(autosaveAt).toLocaleTimeString()}` : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={previewLessonId || ''} onChange={e => setPreviewLessonId(e.target.value || null)} aria-label="Preview lesson" className="max-w-[220px]">
            <option value="">Live preview…</option>
            {draft.chapters.flatMap(ch => ch.lessons.map(l => <option key={l.id} value={l.id}>{ch.title} · {l.title}</option>))}
          </Select>
          <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
          <Btn onClick={save}>Save curriculum</Btn>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <div className="max-w-5xl mx-auto space-y-4">
          {errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">
              <p className="font-medium mb-1">Please fix before saving:</p>
              <ul className="list-disc pl-5 space-y-0.5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          )}

          {(draft.chapters || []).map((ch, ci) => (
            <Card key={ch.id} title={`Chapter ${ci + 1}`} actions={
              <div className="flex flex-wrap gap-1">
                <Btn variant="ghost" onClick={() => update(d => { d.chapters = move(d.chapters, ci, ci - 1); return d })} disabled={ci === 0}>↑</Btn>
                <Btn variant="ghost" onClick={() => update(d => { d.chapters = move(d.chapters, ci, ci + 1); return d })} disabled={ci === draft.chapters.length - 1}>↓</Btn>
                <Btn variant="danger" onClick={() => update(d => { d.chapters = d.chapters.filter((_, i) => i !== ci); if (d.chapters.length === 0) d.chapters = [{ id: uid(d.id + '-ch'), title: 'Chapter 1', lessons: [{ id: uid(d.id + '-l'), title: 'Lesson 1', isPreview: false, blocks: [defaultBlock('paragraph', d.id)] }] }]; return d })}>Delete chapter</Btn>
              </div>
            }>
              <div className="space-y-3">
                <Field label="Chapter title">
                  <Input value={ch.title} onChange={e => update(d => { d.chapters[ci].title = e.target.value; return d })} />
                </Field>

                <div className="space-y-3">
                  {ch.lessons.map((l, li) => (
                    <div key={l.id} className="border border-[var(--border)] rounded-lg bg-[var(--surface-2)]">
                      <div className="flex flex-wrap items-center gap-2 p-3 border-b border-[var(--border)] bg-[var(--surface)] rounded-t-lg">
                        <button className="text-left font-medium text-[var(--ink)] flex-1 min-w-[180px]" onClick={() => setExpandedLesson(expandedLesson === l.id ? null : l.id)}>
                          <span className="text-slate-400 mr-2">{expandedLesson === l.id ? '▾' : '▸'}</span>
                          Lesson {li + 1}: {l.title || '(untitled)'}
                        </button>
                        <label className="flex items-center gap-1 text-xs text-[var(--muted)]">
                          <input type="checkbox" checked={!!l.isPreview} onChange={e => update(d => { d.chapters[ci].lessons[li].isPreview = e.target.checked; return d })} /> Preview
                        </label>
                        <Btn variant="ghost" onClick={() => update(d => { d.chapters[ci].lessons = move(d.chapters[ci].lessons, li, li - 1); return d })} disabled={li === 0}>↑</Btn>
                        <Btn variant="ghost" onClick={() => update(d => { d.chapters[ci].lessons = move(d.chapters[ci].lessons, li, li + 1); return d })} disabled={li === ch.lessons.length - 1}>↓</Btn>
                        <Btn variant="danger" onClick={() => update(d => {
                          d.chapters[ci].lessons = d.chapters[ci].lessons.filter((_, i) => i !== li)
                          if (d.chapters[ci].lessons.length === 0) d.chapters[ci].lessons = [{ id: uid(d.id + '-l'), title: 'New lesson', isPreview: false, blocks: [defaultBlock('paragraph', d.id)] }]
                          return d
                        })}>Delete</Btn>
                      </div>

                      {expandedLesson === l.id && (
                        <div className="p-3 space-y-3">
                          <Field label="Lesson title">
                            <Input value={l.title} onChange={e => update(d => { d.chapters[ci].lessons[li].title = e.target.value; return d })} />
                          </Field>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Blocks</p>
                            </div>
                            {l.blocks.map((b, bi) => (
                              <div key={bi} className="border border-[var(--border)] rounded-lg bg-[var(--surface)] p-3 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-medium text-[var(--muted)]">{bi + 1}. {blockLabel(b)}</span>
                                  <div className="flex gap-1">
                                    <Btn variant="ghost" onClick={() => update(d => { d.chapters[ci].lessons[li].blocks = move(d.chapters[ci].lessons[li].blocks, bi, bi - 1); return d })} disabled={bi === 0}>↑</Btn>
                                    <Btn variant="ghost" onClick={() => update(d => { d.chapters[ci].lessons[li].blocks = move(d.chapters[ci].lessons[li].blocks, bi, bi + 1); return d })} disabled={bi === l.blocks.length - 1}>↓</Btn>
                                    <Btn variant="danger" onClick={() => update(d => { d.chapters[ci].lessons[li].blocks = d.chapters[ci].lessons[li].blocks.filter((_, i) => i !== bi); if (d.chapters[ci].lessons[li].blocks.length === 0) d.chapters[ci].lessons[li].blocks = [defaultBlock('paragraph', d.id)]; return d })}>Remove</Btn>
                                  </div>
                                </div>
                                <BlockEditor
                                  block={b}
                                  onChange={(nb) => update(d => { d.chapters[ci].lessons[li].blocks[bi] = nb; return d })}
                                  courseId={draft.id}
                                />
                              </div>
                            ))}
                          </div>

                          <AddBlockBar onAdd={(type) => update(d => { d.chapters[ci].lessons[li].blocks.push(defaultBlock(type, d.id)); return d })} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <Btn variant="ghost" onClick={() => update(d => {
                  const nl: Lesson = { id: uid(d.id + '-l'), title: `Lesson ${d.chapters[ci].lessons.length + 1}`, isPreview: false, blocks: [defaultBlock('paragraph', d.id)] }
                  d.chapters[ci].lessons.push(nl)
                  setExpandedLesson(nl.id)
                  return d
                })}>+ Add lesson</Btn>
              </div>
            </Card>
          ))}

          <Btn variant="ghost" onClick={addChapter}>+ Add chapter</Btn>
        </div>
      </div>
      {previewLessonId && (() => {
        const lesson = draft.chapters.flatMap(ch => ch.lessons).find(l => l.id === previewLessonId)
        if (!lesson) return null
        return (
          <div className="fixed inset-0 z-[60] flex justify-end bg-slate-950/50" onClick={() => setPreviewLessonId(null)}>
            <div role="dialog" aria-modal="true" onClick={e => e.stopPropagation()} className="h-full w-full max-w-2xl overflow-auto bg-[var(--surface)] p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold text-[var(--ink)]">Live student preview · {lesson.title}</h2><Btn variant="ghost" onClick={() => setPreviewLessonId(null)}>Close</Btn></div>
              <p className="mb-4 text-xs text-[var(--muted)]">Rendered with the learner block renderer. No progress or quiz results are saved to the server.</p>
              <article className="reading-text space-y-3">{lesson.blocks.map((b, i) => <BlockView key={i} block={b} index={i} />)}</article>
            </div>
          </div>
        )
      })()}
    </div>
  )
}

export function AddBlockBar({ onAdd }: { onAdd: (type: Block['type']) => void }) {
  const types: { type: Block['type']; label: string }[] = [
    { type: 'paragraph', label: 'Paragraph' },
    { type: 'heading', label: 'Heading' },
    { type: 'list', label: 'List' },
    { type: 'takeaway', label: 'Takeaway' },
    { type: 'note', label: 'Note' },
    { type: 'code', label: 'Code' },
    { type: 'quiz', label: 'Quiz' },
    { type: 'diagram', label: 'Diagram' },
    { type: 'divider', label: 'Divider' },
  ]
  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      <span className="text-xs text-slate-500 mr-1">Add block:</span>
      {types.map(t => <Btn key={t.type} variant="ghost" onClick={() => onAdd(t.type)}>{t.label}</Btn>)}
    </div>
  )
}

export function BlockEditor({ block, onChange, courseId }: { block: Block; onChange: (b: Block) => void; courseId: string }) {
  if (block.type === 'heading') {
    return (
      <div className="grid sm:grid-cols-[140px_1fr] gap-2">
        <Field label="Level">
          <Select value={String(block.level)} onChange={e => onChange({ ...block, level: Number(e.target.value) === 3 ? 3 : 2 })}>
            <option value="2">H2</option>
            <option value="3">H3</option>
          </Select>
        </Field>
        <Field label="Text"><Input value={block.text} onChange={e => onChange({ ...block, text: e.target.value })} /></Field>
      </div>
    )
  }
  if (block.type === 'paragraph') {
    return <Field label="Text"><Textarea value={block.text} onChange={e => onChange({ ...block, text: e.target.value })} rows={4} /></Field>
  }
  if (block.type === 'takeaway') {
    return <Field label="Text"><Textarea value={block.text} onChange={e => onChange({ ...block, text: e.target.value })} rows={3} /></Field>
  }
  if (block.type === 'divider') {
    return <p className="text-xs text-slate-500">Horizontal divider (no editable fields).</p>
  }
  if (block.type === 'note') {
    return (
      <div className="grid sm:grid-cols-2 gap-2">
        <Field label="Variant">
          <Select value={block.variant} onChange={e => onChange({ ...block, variant: e.target.value as any })}>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="tip">Tip</option>
          </Select>
        </Field>
        <Field label="Title (optional)"><Input value={block.title || ''} onChange={e => onChange({ ...block, title: e.target.value || undefined })} /></Field>
        <div className="sm:col-span-2">
          <Field label="Text"><Textarea value={block.text} onChange={e => onChange({ ...block, text: e.target.value })} rows={3} /></Field>
        </div>
      </div>
    )
  }
  if (block.type === 'code') {
    return (
      <div className="grid sm:grid-cols-2 gap-2">
        <Field label="Language"><Input value={block.language} onChange={e => onChange({ ...block, language: e.target.value })} placeholder="e.g. js, python, text" /></Field>
        <Field label="Filename (optional)"><Input value={block.filename || ''} onChange={e => onChange({ ...block, filename: e.target.value || undefined })} /></Field>
        <div className="sm:col-span-2">
          <Field label="Code"><Textarea value={block.code} onChange={e => onChange({ ...block, code: e.target.value })} rows={6} className="font-mono text-xs" /></Field>
        </div>
      </div>
    )
  }
  if (block.type === 'list') {
    return (
      <div className="space-y-2">
        <Field label="Style">
          <Select value={block.style} onChange={e => onChange({ ...block, style: e.target.value as any })}>
            <option value="bullet">Bullet</option>
            <option value="numbered">Numbered</option>
          </Select>
        </Field>
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--muted)]">Items</p>
          {block.items.map((it, i) => (
            <div key={i} className="flex gap-2 items-start">
              <Textarea value={it} onChange={e => {
                const items = block.items.slice(); items[i] = e.target.value; onChange({ ...block, items })
              }} rows={2} className="flex-1" />
              <div className="flex flex-col gap-1">
                <Btn variant="ghost" onClick={() => onChange({ ...block, items: move(block.items, i, i - 1) })} disabled={i === 0}>↑</Btn>
                <Btn variant="ghost" onClick={() => onChange({ ...block, items: move(block.items, i, i + 1) })} disabled={i === block.items.length - 1}>↓</Btn>
                <Btn variant="danger" onClick={() => onChange({ ...block, items: block.items.filter((_, idx) => idx !== i) })} disabled={block.items.length <= 1}>✕</Btn>
              </div>
            </div>
          ))}
          <Btn variant="ghost" onClick={() => onChange({ ...block, items: [...block.items, 'New item'] })}>+ Add item</Btn>
        </div>
      </div>
    )
  }
  if (block.type === 'quiz') {
    return <QuizEditor quiz={block.quiz} onChange={(q) => onChange({ ...block, quiz: q })} courseId={courseId} />
  }
  if (block.type === 'diagram') return <DiagramEditor block={block} onChange={onChange} />
  return null
}

type DiagramBlockType = Extract<Block, { type: 'diagram' }>

function DiagramEditor({ block, onChange }: { block: DiagramBlockType; onChange: (b: Block) => void }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const upload = async (file: File) => {
    setUploadError('')
    if (file.size > 2 * 1024 * 1024) { setUploadError('Images must be 2 MB or smaller.'); return }
    if (!/image\/(png|jpeg|webp|svg\+xml)/.test(file.type)) { setUploadError('Use PNG, JPG, WebP or SVG.'); return }
    if (!supabase) { setUploadError('Storage is not configured.'); return }
    setUploading(true)
    try {
      let body: Blob = file
      if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
        body = new Blob([sanitizeSvg(await file.text())], { type: 'image/svg+xml' })
      }
      const name = `diagram-${Date.now().toString(36)}-${file.name.replace(/[^a-z0-9._-]/gi, '_')}`
      const { error } = await supabase.storage.from('course-diagrams').upload(name, body, { contentType: body.type, upsert: false })
      if (error) throw error
      const { data } = supabase.storage.from('course-diagrams').getPublicUrl(name)
      onChange({ ...block, template: undefined, imageUrl: data.publicUrl })
    } catch (e: any) {
      setUploadError(e?.message || 'Upload failed.')
    } finally { setUploading(false) }
  }
  const items = block.items || []
  const setItems = (next: DiagramBlockType['items']) => onChange({ ...block, items: next })
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-2">
        <Field label="Template">
          <Select value={block.template || 'image'} onChange={e => {
            const template = e.target.value === 'image' ? undefined : e.target.value as DiagramBlockType['template']
            onChange({ ...block, template, imageUrl: template ? undefined : block.imageUrl })
          }}>
            <option value="image">Uploaded image</option>
            {DIAGRAM_TEMPLATES.map(t => <option key={t} value={t}>{t.replace('-', ' ')}</option>)}
          </Select>
        </Field>
        <Field label="Caption"><Input value={block.caption} onChange={e => onChange({ ...block, caption: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Field label="Alt text (for screen readers and read-aloud)"><Input value={block.alt} onChange={e => onChange({ ...block, alt: e.target.value })} /></Field></div>
      </div>
      {!block.template && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
          <label className="text-sm font-medium">Upload image (PNG/JPG/WebP/SVG, max 2 MB)</label>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={uploading}
            onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f) }} className="mt-2 block text-sm" />
          {uploading && <p className="text-xs text-[var(--muted)] mt-1">Uploading…</p>}
          {block.imageUrl && <p className="text-xs text-[var(--muted)] mt-1 break-all">Current: {block.imageUrl}</p>}
          {uploadError && <p className="text-xs text-rose-700 mt-1">{uploadError}</p>}
        </div>
      )}
      {block.template && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--muted)]">Structured items</p>
          {items.map((it, i) => (
            <div key={i} className="grid sm:grid-cols-[1fr_2fr_auto] gap-2">
              <Input value={it.label} placeholder="Label" onChange={e => { const n = items.slice(); n[i] = { ...n[i], label: e.target.value }; setItems(n) }} />
              <Input value={it.text || ''} placeholder="Description" onChange={e => { const n = items.slice(); n[i] = { ...n[i], text: e.target.value }; setItems(n) }} />
              <Btn variant="danger" onClick={() => setItems(items.filter((_, idx) => idx !== i))} disabled={items.length <= 1}>✕</Btn>
            </div>
          ))}
          <Btn variant="ghost" onClick={() => setItems([...items, { label: 'New item', text: '' }])}>+ Add item</Btn>
        </div>
      )}
      {validateDiagram(block, 'Diagram').length > 0 && (
        <p className="text-xs text-amber-700">{validateDiagram(block, 'Diagram').join(' ')}</p>
      )}
    </div>
  )
}

export function QuizEditor({ quiz, onChange, courseId }: { quiz: Quiz; onChange: (q: Quiz) => void; courseId: string }) {
  const setType = (type: Quiz['type']) => {
    if (type === 'truefalse') {
      const tOpt = quiz.options.find(o => /^true$/i.test(o.text)) || { id: 't', text: 'True' }
      const fOpt = quiz.options.find(o => /^false$/i.test(o.text)) || { id: 'f', text: 'False' }
      const opts = [{ id: tOpt.id || 't', text: 'True' }, { id: fOpt.id || 'f', text: 'False' }]
      const correct = quiz.correctIds.find(id => opts.some(o => o.id === id)) || opts[0].id
      onChange({ ...quiz, type, options: opts, correctIds: [correct] })
    } else {
      let options = quiz.options.length >= 2 ? quiz.options.map(o => ({ ...o })) : [
        { id: uid(courseId + '-opt'), text: 'Option A' },
        { id: uid(courseId + '-opt'), text: 'Option B' },
      ]
      // If coming from truefalse, give friendlier ids/text keep as-is if custom
      if (quiz.type === 'truefalse') {
        options = [
          { id: uid(courseId + '-opt'), text: 'Option A' },
          { id: uid(courseId + '-opt'), text: 'Option B' },
        ]
      }
      const valid = new Set(options.map(o => o.id))
      let correctIds = quiz.correctIds.filter(id => valid.has(id))
      if (correctIds.length === 0) correctIds = [options[0].id]
      if (type === 'single') correctIds = [correctIds[0]]
      onChange({ ...quiz, type, options, correctIds })
    }
  }

  const toggleCorrect = (id: string) => {
    if (quiz.type === 'multi') {
      const has = quiz.correctIds.includes(id)
      let next = has ? quiz.correctIds.filter(x => x !== id) : [...quiz.correctIds, id]
      if (next.length === 0) next = [id]
      onChange({ ...quiz, correctIds: next })
    } else {
      onChange({ ...quiz, correctIds: [id] })
    }
  }

  return (
    <div className="space-y-2">
      <div className="grid sm:grid-cols-2 gap-2">
        <Field label="Quiz type">
          <Select value={quiz.type} onChange={e => setType(e.target.value as Quiz['type'])}>
            <option value="single">Single choice</option>
            <option value="multi">Multiple choice</option>
            <option value="truefalse">True / False</option>
          </Select>
        </Field>
        <Field label="Quiz ID"><Input value={quiz.id} onChange={e => onChange({ ...quiz, id: e.target.value })} /></Field>
      </div>
      <Field label="Question"><Textarea value={quiz.question} onChange={e => onChange({ ...quiz, question: e.target.value })} rows={2} /></Field>

      <div className="space-y-2">
        <p className="text-xs font-medium text-[var(--muted)]">Options {quiz.type === 'multi' ? '(check all correct answers)' : '(select the correct answer)'}</p>
        {quiz.options.map((o, i) => (
          <div key={o.id} className="flex gap-2 items-center">
            <input
              type={quiz.type === 'multi' ? 'checkbox' : 'radio'}
              name={`correct-${quiz.id}`}
              checked={quiz.correctIds.includes(o.id)}
              onChange={() => toggleCorrect(o.id)}
              aria-label="Correct answer"
            />
            <Input
              value={o.text}
              onChange={e => {
                const options = quiz.options.slice()
                options[i] = { ...o, text: e.target.value }
                onChange({ ...quiz, options })
              }}
              disabled={quiz.type === 'truefalse'}
              className="flex-1"
            />
            {quiz.type !== 'truefalse' && (
              <>
                <Btn variant="ghost" onClick={() => onChange({ ...quiz, options: move(quiz.options, i, i - 1) })} disabled={i === 0}>↑</Btn>
                <Btn variant="ghost" onClick={() => onChange({ ...quiz, options: move(quiz.options, i, i + 1) })} disabled={i === quiz.options.length - 1}>↓</Btn>
                <Btn variant="danger" onClick={() => {
                  const options = quiz.options.filter((_, idx) => idx !== i)
                  let correctIds = quiz.correctIds.filter(id => id !== o.id)
                  if (correctIds.length === 0 && options.length) correctIds = [options[0].id]
                  onChange({ ...quiz, options, correctIds })
                }} disabled={quiz.options.length <= 2}>✕</Btn>
              </>
            )}
          </div>
        ))}
        {quiz.type !== 'truefalse' && (
          <Btn variant="ghost" onClick={() => onChange({ ...quiz, options: [...quiz.options, { id: uid(courseId + '-opt'), text: `Option ${quiz.options.length + 1}` }] })}>+ Add option</Btn>
        )}
      </div>

      <Field label="Explanation"><Textarea value={quiz.explanation} onChange={e => onChange({ ...quiz, explanation: e.target.value })} rows={3} /></Field>
    </div>
  )
}
