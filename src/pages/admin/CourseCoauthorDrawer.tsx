import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileText, HelpCircle, ListTree, Sparkles, X } from 'lucide-react'
import type { Block, Course, CredentialType, Level } from '../../types'
import { CREDENTIAL_TYPE_LABELS } from '../../types'
import {
  coauthorBiasCheck,
  coauthorDraftLesson,
  coauthorGenerateOutline,
  coauthorGenerateQuiz,
  extractLessonPlainText,
} from '../../lib/api/courseCoauthor'
import type {
  BiasCheckResult,
  CoauthorSource,
  GeneratedMcq,
  OutlineResult,
} from '../../lib/admin/coauthorTemplates'
import { Badge, Btn, Field, Input, Select } from './adminUi'

export type CoauthorTab = 'outline' | 'lesson' | 'quiz' | 'bias'

/** Module count choices for the outline generator (raised from a 5-module cap). */
export const MODULE_COUNT_OPTIONS = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const

type Props = {
  open: boolean
  initialTab?: CoauthorTab
  course: Course
  selectedChapterId?: string | null
  selectedLessonId?: string | null
  onClose: () => void
  onApplyOutline: (outline: OutlineResult) => void
  onInsertLessonBlocks: (chapterId: string, lessonId: string, blocks: Block[], mode: 'append' | 'replace') => void
  onInsertQuizQuestions: (chapterId: string, lessonId: string, questions: GeneratedMcq[]) => void
}

export function CourseCoauthorDrawer({
  open,
  initialTab = 'outline',
  course,
  selectedChapterId,
  selectedLessonId,
  onClose,
  onApplyOutline,
  onInsertLessonBlocks,
  onInsertQuizQuestions,
}: Props) {
  const [tab, setTab] = useState<CoauthorTab>(initialTab)
  useEffect(() => { setTab(initialTab) }, [initialTab, open])

  // Outline inputs & result
  const [topic, setTopic] = useState(course.title || 'Interfaith Dialogue and Civic Ethics')
  const [traditions, setTraditions] = useState('Christianity, Islam, and African Traditional Religion')
  const [level, setLevel] = useState<Level>(course.level || 'Beginner')
  const [credentialType, setCredentialType] = useState<CredentialType>(course.credentialType || 'certificate')
  const [moduleCount, setModuleCount] = useState(3)
  const [outlineRes, setOutlineRes] = useState<{ source: CoauthorSource; warning?: string; data: OutlineResult } | null>(null)

  // Target chapter/lesson selection
  const firstCh = course.chapters?.[0]
  const [targetChId, setTargetChId] = useState<string>(selectedChapterId || firstCh?.id || '')
  const activeCh = course.chapters.find(c => c.id === targetChId) || firstCh
  const [targetLessonId, setTargetLessonId] = useState<string>(selectedLessonId || activeCh?.lessons?.[0]?.id || '')

  useEffect(() => {
    if (selectedChapterId) setTargetChId(selectedChapterId)
  }, [selectedChapterId])

  useEffect(() => {
    if (selectedLessonId) setTargetLessonId(selectedLessonId)
  }, [selectedLessonId])

  useEffect(() => {
    const ch = course.chapters.find(c => c.id === targetChId) || course.chapters[0]
    if (ch && !ch.lessons.some(l => l.id === targetLessonId)) {
      setTargetLessonId(ch.lessons[0]?.id || '')
    }
  }, [targetChId, course.chapters, targetLessonId])

  const targetLesson = activeCh?.lessons.find(l => l.id === targetLessonId) || activeCh?.lessons[0]

  // Lesson draft
  const [diagramPref, setDiagramPref] = useState<'comparison' | 'timeline' | 'concept-map'>('comparison')
  const [lessonRes, setLessonRes] = useState<{ source: CoauthorSource; warning?: string; data: { blocks: Block[] } } | null>(null)

  // Quiz
  const [quizCount, setQuizCount] = useState(4)
  const [quizRes, setQuizRes] = useState<{ source: CoauthorSource; warning?: string; data: { questions: GeneratedMcq[] } } | null>(null)

  // Bias check
  const [biasRes, setBiasRes] = useState<{ source: CoauthorSource; warning?: string; data: BiasCheckResult } | null>(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const runOutline = async () => {
    setBusy(true); setError('')
    try {
      const res = await coauthorGenerateOutline({ topic, traditions, level, credentialType, moduleCount })
      setOutlineRes(res)
    } catch (e: any) {
      setError(e?.message || 'Could not generate outline.')
    } finally { setBusy(false) }
  }

  const runLessonDraft = async () => {
    if (!activeCh || !targetLesson) { setError('Select a module and lesson first.'); return }
    setBusy(true); setError('')
    try {
      const res = await coauthorDraftLesson({
        courseTitle: course.title || topic,
        category: course.category,
        level: course.level,
        moduleTitle: activeCh.title,
        lessonTitle: targetLesson.title,
        outcomes: course.outcomes,
        diagramPreference: diagramPref,
      })
      setLessonRes(res)
    } catch (e: any) {
      setError(e?.message || 'Could not draft lesson content.')
    } finally { setBusy(false) }
  }

  const runQuiz = async () => {
    if (!activeCh || !targetLesson) { setError('Select a module and lesson first.'); return }
    setBusy(true); setError('')
    try {
      const lessonText = extractLessonPlainText(targetLesson) || `${targetLesson.title} in ${course.title}`
      const res = await coauthorGenerateQuiz({
        courseTitle: course.title || topic,
        outcomes: course.outcomes,
        lessonTitle: targetLesson.title,
        lessonText,
        count: quizCount,
      })
      setQuizRes(res)
    } catch (e: any) {
      setError(e?.message || 'Could not generate quiz questions.')
    } finally { setBusy(false) }
  }

  const runBias = async () => {
    if (!targetLesson) { setError('Select a lesson first.'); return }
    setBusy(true); setError('')
    try {
      const lessonText = extractLessonPlainText(targetLesson)
      const res = await coauthorBiasCheck({
        courseTitle: course.title,
        lessonTitle: targetLesson.title,
        lessonText: lessonText || targetLesson.title,
      })
      setBiasRes(res)
    } catch (e: any) {
      setError(e?.message || 'Could not run tone & bias check.')
    } finally { setBusy(false) }
  }

  const tabs: { id: CoauthorTab; label: string; icon: any }[] = [
    { id: 'outline', label: 'Course Outline', icon: ListTree },
    { id: 'lesson', label: 'Lesson & Diagram', icon: FileText },
    { id: 'quiz', label: '80% Quiz', icon: HelpCircle },
    { id: 'bias', label: 'Tone & Bias', icon: AlertTriangle },
  ]

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/50" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="AI Course Co-Author"
        onClick={e => e.stopPropagation()}
        className="h-full w-full max-w-xl bg-[var(--surface)] border-l border-[var(--border)] flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles size={18} className="text-[var(--accent-text)]" />
              <h2 className="text-lg font-semibold text-[var(--ink)]">AI Course Co-Author</h2>
              <Badge tone="gold">Draft-only</Badge>
            </div>
            <p className="text-xs text-[var(--muted)] mt-1">
              Assists with course outlines, neutral interfaith lessons, diagrams, 80%-aligned MCQs, and bias checks. Never auto-publishes.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close AI Co-Author" className="p-1.5 rounded-lg hover:bg-[var(--surface-2)]">
            <X size={18} />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-[var(--border)] bg-[var(--surface-2)] flex flex-wrap gap-1.5">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTab(t.id); setError('') }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-[var(--ink)] text-white'
                  : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] hover:text-[var(--ink)]'
              }`}
            >
              <t.icon size={13} /> {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

          {tab === 'outline' && (
            <div className="space-y-3">
              <Field label="Course topic">
                <Input value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Sacred Hospitality & Pluralism" />
              </Field>
              <Field label="Religious tradition(s)">
                <Input value={traditions} onChange={e => setTraditions(e.target.value)} placeholder="e.g. Christianity, Islam, Yoruba Traditional Religion" />
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Level">
                  <Select value={level} onChange={e => setLevel(e.target.value as Level)}>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </Select>
                </Field>
                <Field label="Track">
                  <Select value={credentialType} onChange={e => setCredentialType(e.target.value as CredentialType)}>
                    {(Object.keys(CREDENTIAL_TYPE_LABELS) as CredentialType[]).map(key => (
                      <option key={key} value={key}>{CREDENTIAL_TYPE_LABELS[key]}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Modules">
                  <Select value={String(moduleCount)} onChange={e => setModuleCount(Number(e.target.value))}>
                    {MODULE_COUNT_OPTIONS.map(n => (
                      <option key={n} value={String(n)}>{n} modules</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <Btn onClick={() => void runOutline()} disabled={busy} variant="gold">
                <Sparkles size={14} /> {busy ? 'Generating outline…' : 'Generate Full Course Outline'}
              </Btn>

              {outlineRes && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-3">
                  <SourceHeader source={outlineRes.source} warning={outlineRes.warning} />
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{outlineRes.data.title}</p>
                    <p className="text-xs text-[var(--muted)] mt-0.5">{outlineRes.data.subtitle}</p>
                    <p className="text-xs text-[var(--muted)] mt-2">{outlineRes.data.description}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--muted)] mb-1">Learning outcomes</p>
                    <ul className="list-disc pl-4 text-xs text-[var(--ink)] space-y-0.5">
                      {outlineRes.data.outcomes.map((o, i) => <li key={i}>{o}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase text-[var(--muted)] mb-1">Syllabus ({outlineRes.data.modules.length} modules)</p>
                    <div className="space-y-1.5">
                      {outlineRes.data.modules.map((m, mi) => (
                        <div key={mi} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs">
                          <p className="font-medium text-[var(--ink)]">{mi + 1}. {m.title}</p>
                          <ul className="mt-1 pl-3 space-y-0.5 text-[var(--muted)]">
                            {m.lessons.map((l, li) => <li key={li}>• {l.title}{l.isPreview ? ' (Preview)' : ''}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Btn onClick={() => onApplyOutline(outlineRes.data)}>Apply Outline to Draft Studio</Btn>
                </div>
              )}
            </div>
          )}

          {tab !== 'outline' && (
            <div className="grid sm:grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <Field label="Target module">
                <Select value={activeCh?.id || ''} onChange={e => setTargetChId(e.target.value)}>
                  {course.chapters.map((ch, i) => (
                    <option key={ch.id} value={ch.id}>{i + 1}. {ch.title}</option>
                  ))}
                </Select>
                {(course.chapters?.length || 0) <= 1 && (
                  <p className="mt-1 text-[11px] text-amber-700">Your draft has 1 module so far. Add more modules in Content → “+ Add chapter” and they will appear here.</p>
                )}
              </Field>
              <Field label="Target lesson">
                <Select value={targetLesson?.id || ''} onChange={e => setTargetLessonId(e.target.value)}>
                  {(activeCh?.lessons || []).map((l, i) => (
                    <option key={l.id} value={l.id}>{i + 1}. {l.title}</option>
                  ))}
                </Select>
                {(activeCh?.lessons?.length || 0) <= 1 && (
                  <p className="mt-1 text-[11px] text-amber-700">Your draft has 1 lesson in this module. Add more lessons in Content → “+ Add lesson” and they will appear here.</p>
                )}
              </Field>
            </div>
          )}

          {tab === 'lesson' && (
            <div className="space-y-3">
              <Field label="Visual diagram style">
                <Select value={diagramPref} onChange={e => setDiagramPref(e.target.value as any)}>
                  <option value="comparison">Comparison Table</option>
                  <option value="timeline">Timeline</option>
                  <option value="concept-map">Concept Map</option>
                </Select>
              </Field>
              <Btn onClick={() => void runLessonDraft()} disabled={busy} variant="gold">
                <Sparkles size={14} /> {busy ? 'Drafting lesson…' : 'Draft Lesson Content & Diagram'}
              </Btn>

              {lessonRes && activeCh && targetLesson && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-3">
                  <SourceHeader source={lessonRes.source} warning={lessonRes.warning} />
                  <p className="text-xs font-medium text-[var(--ink)]">
                    Generated {lessonRes.data.blocks.length} draft blocks for "{targetLesson.title}"
                  </p>
                  <div className="space-y-1.5 max-h-60 overflow-auto">
                    {lessonRes.data.blocks.map((b, i) => (
                      <div key={i} className="rounded border border-[var(--border)] bg-[var(--surface)] p-2 text-xs">
                        <span className="font-semibold uppercase text-[var(--accent-text)] mr-2">{b.type}</span>
                        <span className="text-[var(--muted)]">
                          {'text' in b ? b.text.slice(0, 140) : b.type === 'diagram' ? `${b.template} — ${b.caption}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Btn onClick={() => onInsertLessonBlocks(activeCh.id, targetLesson.id, lessonRes.data.blocks, 'append')}>
                      Append Draft Blocks
                    </Btn>
                    <Btn variant="ghost" onClick={() => onInsertLessonBlocks(activeCh.id, targetLesson.id, lessonRes.data.blocks, 'replace')}>
                      Replace Lesson Blocks
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'quiz' && (
            <div className="space-y-3">
              <Field label="Number of 80%-aligned MCQs">
                <Select value={String(quizCount)} onChange={e => setQuizCount(Number(e.target.value))}>
                  <option value="4">4 questions</option>
                  <option value="5">5 questions</option>
                  <option value="6">6 questions</option>
                </Select>
              </Field>
              <Btn onClick={() => void runQuiz()} disabled={busy} variant="gold">
                <Sparkles size={14} /> {busy ? 'Generating MCQs…' : 'Generate 80%-Aligned Quiz Questions'}
              </Btn>

              {quizRes && activeCh && targetLesson && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-3">
                  <SourceHeader source={quizRes.source} warning={quizRes.warning} />
                  <div className="space-y-2 max-h-72 overflow-auto">
                    {quizRes.data.questions.map((q, qi) => (
                      <div key={qi} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-1">
                        <p className="font-semibold text-[var(--ink)]">{qi + 1}. {q.question}</p>
                        <ul className="space-y-0.5 pl-2">
                          {q.options.map((opt, oi) => (
                            <li key={oi} className={oi === q.correctIndex ? 'text-emerald-700 font-medium' : 'text-[var(--muted)]'}>
                              {String.fromCharCode(65 + oi)}) {opt} {oi === q.correctIndex ? '✓' : ''}
                            </li>
                          ))}
                        </ul>
                        <p className="text-[11px] text-[var(--muted)] italic">{q.explanation}</p>
                      </div>
                    ))}
                  </div>
                  <Btn onClick={() => onInsertQuizQuestions(activeCh.id, targetLesson.id, quizRes.data.questions)}>
                    Add {quizRes.data.questions.length} Questions to Lesson (Draft)
                  </Btn>
                </div>
              )}
            </div>
          )}

          {tab === 'bias' && (
            <div className="space-y-3">
              <p className="text-xs text-[var(--muted)]">
                Scans "{targetLesson?.title || 'selected lesson'}" for sectarian bias, missing historical/cultural context, or unclear phrasing before preview and publishing.
              </p>
              <Btn onClick={() => void runBias()} disabled={busy} variant="gold">
                <Sparkles size={14} /> {busy ? 'Checking lesson…' : 'Run Editorial Tone & Bias Check'}
              </Btn>

              {biasRes && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 space-y-3">
                  <SourceHeader source={biasRes.source} warning={biasRes.warning} />
                  <div className="flex items-start gap-2">
                    {biasRes.data.status === 'pass'
                      ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                      : <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />}
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink)]">
                        {biasRes.data.status === 'pass' ? 'Editorial Check Passed' : 'Editorial Review Recommended'}
                      </p>
                      <p className="text-xs text-[var(--muted)] mt-0.5">{biasRes.data.summary}</p>
                    </div>
                  </div>
                  {biasRes.data.issues.map((issue, idx) => (
                    <div key={idx} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={issue.severity === 'high' ? 'red' : issue.severity === 'medium' ? 'amber' : 'slate'}>
                          {issue.severity} · {issue.category.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      {issue.excerpt && (
                        <p className="rounded bg-[var(--surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--muted)]">
                          “{issue.excerpt}”
                        </p>
                      )}
                      <p className="text-[var(--ink)]">{issue.reason}</p>
                      <p className="text-emerald-800"><strong>Suggestion:</strong> {issue.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}

function SourceHeader({ source, warning }: { source: CoauthorSource; warning?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <Badge tone={source === 'live_ai' ? 'green' : 'navy'}>
          {source === 'live_ai' ? 'Live Server AI' : 'Built-in Academic Template'}
        </Badge>
        <span className="text-[11px] text-[var(--muted)]">Saved as Draft only</span>
      </div>
      {warning && <p className="text-[11px] text-[var(--muted)]">{warning}</p>}
    </div>
  )
}
