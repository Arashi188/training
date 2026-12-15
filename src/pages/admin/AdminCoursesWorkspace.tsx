import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Eye, FileUp, KeyRound, Layers, PlusCircle, Send, Sparkles, Wand2 } from 'lucide-react'
import {
  useAccess,
  useAdminCourses,
  useCourseStudioMeta,
  useGrantAccess,
  usePermanentlyDeleteCourse,
  useRestoreCourse,
  useSaveAdminCourse,
  useSaveCourseStudioMeta,
  useSetCourseStatus,
} from '../../lib/admin/hooks'
import { resolvePipelineStage, type PipelineStage } from '../../lib/api/courseWorkflow'
import { Badge, Btn, Card, Empty, Input, Loading, Modal, PageTitle, Select } from './adminUi'
import { useAuth } from '../../lib/auth/useAuth'
import { canDo } from '../../lib/auth/roles'
import { coursePricing, formatCoursePrice } from '../../lib/pricing'
import { CourseStudio, PipelineBadge, createBlankCourse, type CourseWithStudio } from './CourseStudio'
import { CREDENTIAL_TYPE_LABELS, credentialTypeLabel, normalizeCredentialType } from '../../types'
import { COURSE_CATEGORIES, COURSE_LEVELS } from '../../lib/courses/mapping'
import type { CredentialType, Level } from '../../types'
import { buildCourseFromImport, duplicateCourseDraft } from '../../lib/admin/courseImport'
import { extractTextFromImportFile } from '../../lib/admin/importExtract'
import { tryServerStructureImport } from '../../lib/admin/courseImportServer'

export default function AdminCoursesWorkspace() {
  const [params, setParams] = useSearchParams()
  const coursesQ = useAdminCourses()
  const metaQ = useCourseStudioMeta()
  const saveCourse = useSaveAdminCourse()
  const saveMeta = useSaveCourseStudioMeta()
  const setStatus = useSetCourseStatus()
  const restore = useRestoreCourse()
  const del = usePermanentlyDeleteCourse()

  const [q, setQ] = useState('')
  const [tradition, setTradition] = useState('all')
  const [cred, setCred] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | PipelineStage>('all')
  const [studioCourse, setStudioCourse] = useState<CourseWithStudio | null>(null)
  const [studioAiOpen, setStudioAiOpen] = useState(false)
  const [error, setError] = useState('')

  const [quickMode, setQuickMode] = useState<'import' | 'paste'>('import')
  const [quickTitle, setQuickTitle] = useState('')
  const [quickTradition, setQuickTradition] = useState<string>(COURSE_CATEGORIES[0])
  const [quickPathway, setQuickPathway] = useState('')
  const [quickCredential, setQuickCredential] = useState<CredentialType>('certificate')
  const [quickLevel, setQuickLevel] = useState<Level>('Beginner')
  const [quickText, setQuickText] = useState('')
  const [quickFileName, setQuickFileName] = useState('')
  const [quickBusy, setQuickBusy] = useState(false)
  const [quickMsg, setQuickMsg] = useState('')
  const quickFileRef = useRef<HTMLInputElement | null>(null)

  // Grant/remove individual learner access to a course (course_access_write:
  // super_admin + finance only — RLS refuses everyone else regardless).
  const { user } = useAuth()
  const accessQ = useAccess()
  const grantMutation = useGrantAccess()
  const canGrantAccess = canDo(user?.role, 'canManageMoney')
  const [grantCourse, setGrantCourse] = useState<any | null>(null)
  const [grantEmail, setGrantEmail] = useState('')
  const [grantReason, setGrantReason] = useState('')
  const [grantMsg, setGrantMsg] = useState('')
  const [grantBusy, setGrantBusy] = useState(false)

  useEffect(() => {
    if (params.get('new') === '1') {
      const wantAi = params.get('ai') === '1'
      setStudioCourse(createBlankCourse())
      setStudioAiOpen(wantAi)
      params.delete('new')
      params.delete('ai')
      setParams(params, { replace: true })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const metaMap = metaQ.data || {}

  const rows = useMemo(
    () =>
      (coursesQ.data || []).filter((c: any) => {
        const stage = resolvePipelineStage(c, metaMap)
        const pathway = metaMap[c.id]?.studyPathway || ''
        const hay = `${c.title} ${c.slug} ${c.category} ${pathway} ${c.description || ''}`.toLowerCase()
        if (q && !hay.includes(q.toLowerCase())) return false
        if (tradition !== 'all' && c.category !== tradition) return false
        if (cred !== 'all' && normalizeCredentialType(c.credentialType) !== cred) return false
        if (statusFilter !== 'all' && stage !== statusFilter) return false
        return true
      }),
    [coursesQ.data, metaMap, q, tradition, cred, statusFilter],
  )

  const traditions = useMemo(
    () => Array.from(new Set((coursesQ.data || []).map((c: any) => c.category).filter(Boolean))).sort(),
    [coursesQ.data],
  )

  const openGrant = (course: any) => {
    setGrantCourse(course)
    setGrantEmail('')
    setGrantReason('')
    setGrantMsg('')
  }

  const handleGrant = async () => {
    if (!grantCourse) return
    const email = grantEmail.trim()
    if (!email) { setGrantMsg("Enter the learner's email address."); return }
    setGrantBusy(true)
    setGrantMsg('')
    try {
      await grantMutation.mutateAsync({
        email,
        courseId: grantCourse._server?.dbId || grantCourse.id,
        courseTitle: grantCourse.title,
        granted: true,
        reason: grantReason.trim() || 'Admin grant',
      })
      setGrantMsg(`Access granted to ${email}.`)
      setGrantEmail('')
      setGrantReason('')
    } catch (e: any) {
      setGrantMsg(e?.message || 'Could not grant access.')
    } finally {
      setGrantBusy(false)
    }
  }

  const handleRevoke = async (row: { email: string; courseId: string; courseTitle: string }) => {
    setGrantBusy(true)
    setGrantMsg('')
    try {
      await grantMutation.mutateAsync({ ...row, granted: false, reason: 'Revoked by admin' })
      setGrantMsg(`Access revoked for ${row.email}.`)
    } catch (e: any) {
      setGrantMsg(e?.message || 'Could not revoke access.')
    } finally {
      setGrantBusy(false)
    }
  }

  const preview = (c: any) => {
    const firstLesson = c?.chapters?.[0]?.lessons?.[0]?.id
    const url = firstLesson ? `/learn/${c.slug}/${firstLesson}` : `/courses/${c.slug}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const openDraft = (course: CourseWithStudio) => {
    setStudioAiOpen(false)
    setStudioCourse({ ...course, isPublished: false })
  }

  const handleDuplicate = (course: CourseWithStudio) => {
    const copy = duplicateCourseDraft(course)
    setQuickMsg(`Duplicated "${course.title}" into a new draft. Review and save when ready.`)
    openDraft(copy)
  }

  const buildDraftFromSource = async (source: { title?: string; text: string; sourceName?: string }) => {
    const input = {
      title: source.title || quickTitle || undefined,
      text: source.text,
      sourceName: source.sourceName,
      tradition: quickTradition as any,
      studyPathway: quickPathway,
      credentialType: quickCredential,
      level: quickLevel,
    }
    const server = await tryServerStructureImport(input)
    let draft = buildCourseFromImport(input)
    if (server && typeof server === 'object') {
      if (server.title) draft.title = String(server.title).slice(0, 140)
      if (server.description) draft.description = String(server.description).slice(0, 500)
      if (Array.isArray(server.outcomes) && server.outcomes.length) draft.outcomes = server.outcomes.filter(Boolean).slice(0, 8).map(String)
      // If server provided modules, rebuild simple structure deterministically from their text
      if (Array.isArray(server.modules) && server.modules.length) {
        const structuredText = server.modules.map((m: any, mi: number) => {
          const lessons = Array.isArray(m?.lessons) ? m.lessons : []
          return [`Module ${mi + 1}: ${String(m?.title || `Module ${mi + 1}`)}`, ...lessons.flatMap((l: any, li: number) => [`Lesson ${mi + 1}.${li + 1}: ${String(l?.title || `Lesson ${li + 1}`)}`, ...(Array.isArray(l?.paragraphs) ? l.paragraphs : []), ...(Array.isArray(l?.takeaways) ? l.takeaways.map((t: string) => `- ${t}`) : [])])].join('\n')
        }).join('\n\n')
        draft = buildCourseFromImport({ ...input, title: draft.title, text: structuredText || input.text })
        if (server.description) draft.description = String(server.description).slice(0, 500)
        if (Array.isArray(server.outcomes) && server.outcomes.length) draft.outcomes = server.outcomes.filter(Boolean).slice(0, 8).map(String)
      }
    }
    if (!draft.certificatePassMark || draft.certificatePassMark < 80) draft.certificatePassMark = 80
    draft.certificateEnabled = true
    draft.isPublished = false
    return draft
  }

  const handleImportFile = async (file: File | null) => {
    if (!file) return
    setError('')
    setQuickMsg('')
    setQuickBusy(true)
    try {
      const text = await extractTextFromImportFile(file)
      if (!text.trim()) throw new Error('No readable text was found in that file. Try PDF, DOCX, TXT, or MD with selectable text.')
      setQuickFileName(file.name)
      const draft = await buildDraftFromSource({ title: quickTitle || file.name.replace(/\.[^.]+$/, ''), text, sourceName: file.name })
      setQuickMsg(`Draft created from "${file.name}". Review the modules, lessons, and quizzes before publishing.`)
      openDraft(draft)
    } catch (e: any) {
      setError(e?.message || 'Could not import file.')
    } finally {
      setQuickBusy(false)
      if (quickFileRef.current) quickFileRef.current.value = ''
    }
  }

  const handlePasteBuild = async () => {
    setError('')
    setQuickMsg('')
    if (!quickText.trim()) { setError('Paste syllabus notes or source text first.'); return }
    setQuickBusy(true)
    try {
      const draft = await buildDraftFromSource({ title: quickTitle || 'Pasted Course Draft', text: quickText, sourceName: 'pasted-notes.txt' })
      setQuickMsg('Draft created from pasted notes. Review and edit before publishing.')
      openDraft(draft)
    } catch (e: any) {
      setError(e?.message || 'Could not build course from notes.')
    } finally {
      setQuickBusy(false)
    }
  }

  const handleSaveDraft = async (
    course: CourseWithStudio,
    meta: { studyPathway: string; estimatedDuration: string; inReview?: boolean },
  ): Promise<CourseWithStudio> => {
    const saved = (await saveCourse.mutateAsync({
      ...course,
      isPublished: false,
      expectedVersion: course._server?.dbVersion ?? course.expectedVersion ?? null,
    } as any)) as CourseWithStudio
    await saveMeta.mutateAsync({
      courseId: saved.id,
      patch: {
        studyPathway: meta.studyPathway,
        estimatedDuration: meta.estimatedDuration,
        inReview: !!meta.inReview,
      },
    })
    setStudioCourse(saved)
    return saved
  }

  const handleTransitionStage = async (
    course: CourseWithStudio,
    stage: PipelineStage,
    meta: { studyPathway: string; estimatedDuration: string },
  ) => {
    const saved = (await saveCourse.mutateAsync({
      ...course,
      isPublished: stage === 'published',
      expectedVersion: course._server?.dbVersion ?? course.expectedVersion ?? null,
    } as any)) as CourseWithStudio

    if (stage === 'archived') {
      await setStatus.mutateAsync({ course: saved, status: 'archived' })
    } else if (stage === 'published') {
      await setStatus.mutateAsync({ course: saved, status: 'published' })
    } else {
      await setStatus.mutateAsync({ course: saved, status: 'draft' })
    }

    await saveMeta.mutateAsync({
      courseId: saved.id,
      patch: {
        studyPathway: meta.studyPathway,
        estimatedDuration: meta.estimatedDuration,
        inReview: stage === 'in_review',
      },
      auditAction: stage === 'in_review' ? 'course.submit_review' : undefined,
    })
    setStudioCourse(saved)
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Course Publishing Studio"
        sub="4-step Alison-style course builder with AI Co-Author, 80% assessments, live preview, and review pipeline."
        actions={
          <div className="flex flex-wrap gap-2">
            <Btn
              variant="gold"
              onClick={() => {
                setStudioCourse(createBlankCourse())
                setStudioAiOpen(true)
              }}
            >
              <Sparkles size={15} /> Create Course with AI
            </Btn>
            <Btn
              onClick={() => {
                setStudioCourse(createBlankCourse())
                setStudioAiOpen(false)
              }}
            >
              <PlusCircle size={15} /> Blank Course
            </Btn>
          </div>
        }
      />

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{error}</span>
          <Btn variant="ghost" onClick={() => setError('')}>Dismiss</Btn>
        </div>
      )}

      <Card title="Quick Create (No manual block building required)">
        <p className="text-sm text-[var(--muted)] mb-4">
          Create a draft course in one step. Import a file or paste notes, then review/edit the generated draft before publishing. Credential tracks are self-paced interfaith study tracks (not formal accredited university degrees).
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          <button type="button" onClick={() => setQuickMode('import')} className={`h-9 px-3 rounded-lg border text-sm ${quickMode === 'import' ? 'bg-[var(--ink)] text-white border-[var(--ink)]' : 'border-[var(--border)]'}`}>Import from PDF / Document</button>
          <button type="button" onClick={() => setQuickMode('paste')} className={`h-9 px-3 rounded-lg border text-sm ${quickMode === 'paste' ? 'bg-[var(--ink)] text-white border-[var(--ink)]' : 'border-[var(--border)]'}`}>Paste syllabus / notes</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5 mb-3">
          <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Course title (optional)</span><Input value={quickTitle} onChange={e => setQuickTitle(e.target.value)} placeholder="e.g. Foundations of Interfaith Dialogue" /></label>
          <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Religious tradition</span><Select value={quickTradition} onChange={e => setQuickTradition(e.target.value)}>{COURSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</Select></label>
          <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Study pathway</span><Input value={quickPathway} onChange={e => setQuickPathway(e.target.value)} placeholder="Optional pathway" /></label>
          <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Credential track</span><Select value={quickCredential} onChange={e => setQuickCredential(e.target.value as CredentialType)}>{(Object.keys(CREDENTIAL_TYPE_LABELS) as CredentialType[]).map(k => <option key={k} value={k}>{CREDENTIAL_TYPE_LABELS[k]}</option>)}</Select></label>
          <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Level</span><Select value={quickLevel} onChange={e => setQuickLevel(e.target.value as Level)}>{COURSE_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</Select></label>
        </div>

        {quickMode === 'import' ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input ref={quickFileRef} type="file" accept=".pdf,.docx,.md,.txt,.markdown" className="hidden" onChange={e => void handleImportFile(e.target.files?.[0] || null)} />
              <Btn onClick={() => quickFileRef.current?.click()} disabled={quickBusy}><FileUp size={15} /> {quickBusy ? 'Building draft...' : 'Upload PDF / DOCX / MD / TXT'}</Btn>
              <span className="text-sm text-[var(--muted)]">{quickFileName || 'No file selected yet.'}</span>
            </div>
            <p className="text-xs text-[var(--muted)] mt-2">The importer extracts text on your device, builds modules/lessons/key takeaways/quiz starters automatically, and saves nothing until you review and save the draft. If server AI structuring is unavailable, a built-in deterministic parser is used.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="block"><span className="block text-xs font-medium text-[var(--muted)] mb-1">Paste syllabus or notes</span><textarea value={quickText} onChange={e => setQuickText(e.target.value)} rows={8} className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-sm" placeholder={"Paste an outline, lesson notes, or syllabus here...\n\nModule 1: Foundations\nLesson 1: ...\n- key point\n\nModule 2: ..."} /></label>
            <div className="flex items-center gap-3">
              <Btn onClick={() => void handlePasteBuild()} disabled={quickBusy}><Wand2 size={15} /> {quickBusy ? 'Building draft...' : 'Create draft from notes'}</Btn>
              <span className="text-xs text-[var(--muted)]">Creates an editable draft with modules, lessons, takeaways, and 80% quiz starters.</span>
            </div>
          </div>
        )}
        {quickMsg && <p className="mt-3 text-sm text-emerald-700">{quickMsg}</p>}
      </Card>

      <Card
        title="Course Catalog Manager"
        actions={coursesQ.isError ? <Btn variant="ghost" onClick={() => void coursesQ.refetch()}>Retry</Btn> : undefined}
      >
        <div className="grid gap-2 md:grid-cols-5 mb-3">
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search title, pathway, or slug" className="md:col-span-2" />
          <Select value={cred} onChange={e => setCred(e.target.value)}>
            <option value="all">All credential tracks</option>
            {(Object.entries(CREDENTIAL_TYPE_LABELS) as [string, string][]).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Select value={tradition} onChange={e => setTradition(e.target.value)}>
            <option value="all">All traditions</option>
            {traditions.map(t => <option key={t} value={t}>{t}</option>)}
          </Select>
          <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}>
            <option value="all">All pipeline stages</option>
            <option value="draft">Draft</option>
            <option value="in_review">In Review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        {coursesQ.isLoading ? <Loading /> : rows.length === 0 ? <Empty text="No courses match the current filters." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-[var(--muted)]">
                  <th className="py-2 pr-2">Course</th>
                  <th className="pr-2">Structure</th>
                  <th className="pr-2">Credential</th>
                  <th className="pr-2">Pipeline</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c: any) => {
                  const stage = resolvePipelineStage(c, metaMap)
                  const pathway = metaMap[c.id]?.studyPathway
                  const modCount = c.chapters?.length || 0
                  const quizCount = (c.chapters || []).reduce(
                    (acc: number, ch: any) => acc + (ch.lessons || []).reduce(
                      (la: number, l: any) => la + (l.blocks || []).filter((b: any) => b.type === 'quiz').length,
                      0,
                    ),
                    0,
                  )
                  return (
                    <tr key={c.id} className="border-b border-[var(--border)] align-top">
                      <td className="py-3 pr-2">
                        <p className="font-medium text-[var(--ink)]">{c.title}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {c.category} · {c.level}{pathway ? ` · ${pathway}` : ''}
                        </p>
                      </td>
                      <td className="py-3 pr-2 text-xs text-[var(--muted)]">
                        {modCount} mod · {quizCount} quiz
                      </td>
                      <td className="py-3 pr-2">
                        <div className="flex flex-wrap gap-1">
                          <Badge tone="slate">{credentialTypeLabel(c.credentialType)}</Badge>
                          <Badge tone={coursePricing(c).isPaid ? 'amber' : 'green'}>{formatCoursePrice(c)}</Badge>
                        </div>
                      </td>
                      <td className="py-3 pr-2">
                        <PipelineBadge stage={stage} />
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1">
                          <Btn
                            variant="ghost"
                            onClick={() => {
                              setStudioCourse(c)
                              setStudioAiOpen(false)
                            }}
                          >
                            <Layers size={14} /> Open Studio
                          </Btn>
                          <Btn variant="ghost" onClick={() => preview(c)}>
                            <Eye size={14} /> Preview
                          </Btn>
                          <Btn variant="ghost" onClick={() => handleDuplicate(c)}>
                            <Copy size={14} /> Duplicate
                          </Btn>
                          {canGrantAccess && (
                            <Btn variant="ghost" onClick={() => openGrant(c)} data-testid="grant-access">
                              <KeyRound size={14} /> Grant access
                            </Btn>
                          )}
                          {stage === 'draft' && (
                            <Btn
                              variant="ghost"
                              onClick={async () => {
                                try {
                                  await saveMeta.mutateAsync({
                                    courseId: c.id,
                                    patch: { inReview: true },
                                    auditAction: 'course.submit_review',
                                  })
                                } catch (e: any) {
                                  setError(e?.message || 'Could not submit for review.')
                                }
                              }}
                            >
                              Submit Review
                            </Btn>
                          )}
                          {(stage === 'draft' || stage === 'in_review') && (
                            <Btn
                              variant="ghost"
                              onClick={async () => {
                                try {
                                  await setStatus.mutateAsync({ course: c, status: 'published' })
                                } catch (e: any) {
                                  setError(e?.message || 'Status update failed.')
                                }
                              }}
                            >
                              <Send size={14} /> Publish
                            </Btn>
                          )}
                          {stage === 'published' && (
                            <Btn
                              variant="ghost"
                              onClick={async () => {
                                try {
                                  await setStatus.mutateAsync({ course: c, status: 'draft' })
                                } catch (e: any) {
                                  setError(e?.message || 'Status update failed.')
                                }
                              }}
                            >
                              Unpublish
                            </Btn>
                          )}
                          {stage !== 'archived' ? (
                            <Btn
                              variant="ghost"
                              onClick={async () => {
                                if (confirm('Archive this course?')) {
                                  await setStatus.mutateAsync({ course: c, status: 'archived' })
                                }
                              }}
                            >
                              Archive
                            </Btn>
                          ) : (
                            <>
                              <Btn variant="ghost" onClick={() => restore.mutateAsync(c)}>Restore</Btn>
                              {!c._server?.everPublished && (
                                <Btn
                                  variant="danger"
                                  onClick={() => {
                                    if (confirm('Permanently delete this never-published course?')) del.mutateAsync(c)
                                  }}
                                >
                                  Delete
                                </Btn>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {studioCourse && (
        <CourseStudio
          initialCourse={studioCourse}
          initialPipelineStage={resolvePipelineStage(studioCourse, metaMap)}
          initialStudyPathway={metaMap[studioCourse.id]?.studyPathway || ''}
          initialEstimatedDuration={metaMap[studioCourse.id]?.estimatedDuration || `${studioCourse.estimatedHours || 2} hours`}
          openAiOnMount={studioAiOpen}
          saving={saveCourse.isPending || setStatus.isPending || saveMeta.isPending}
          onSaveDraft={handleSaveDraft}
          onTransitionStage={handleTransitionStage}
          onClose={() => { setStudioCourse(null); setStudioAiOpen(false) }}
        />
      )}

      {grantCourse && (
        <Modal title={`Grant access — ${grantCourse.title}`} onClose={() => setGrantCourse(null)}>
          <p>
            Give one learner free access to this course. The grant is recorded as
            <span className="font-medium text-[var(--ink)]"> admin_grant</span> and can be revoked below.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="block text-xs font-medium mb-1">Learner email</span>
              <Input
                value={grantEmail}
                onChange={e => setGrantEmail(e.target.value)}
                placeholder="learner@example.com"
                type="email"
                data-testid="grant-email"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium mb-1">Reason (optional)</span>
              <Input
                value={grantReason}
                onChange={e => setGrantReason(e.target.value)}
                placeholder="e.g. Staff access, financial aid"
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <Btn onClick={() => void handleGrant()} disabled={grantBusy}>
              <KeyRound size={14} /> {grantBusy ? 'Working…' : 'Grant free access'}
            </Btn>
            {grantMsg && <span className="text-sm text-[var(--muted)]">{grantMsg}</span>}
          </div>
          <div className="border-t border-[var(--border)] pt-3">
            <p className="font-medium text-[var(--ink)] mb-2">Learners with access</p>
            {accessQ.isLoading ? (
              <Loading text="Loading grants…" />
            ) : (
              (() => {
                const dbId = grantCourse._server?.dbId || grantCourse.id
                const grants = (accessQ.data || []).filter((a: any) => a.courseId === dbId)
                if (!grants.length) return <Empty text="No direct grants for this course yet." />
                return (
                  <ul className="space-y-2">
                    {grants.map((a: any) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-2">
                        <div className="min-w-0">
                          <p className="text-sm text-[var(--ink)] truncate">{a.email}</p>
                          <p className="text-xs text-[var(--muted)]">{a.reason || a.at || '—'}{a.by ? ` · by ${a.by}` : ''}</p>
                        </div>
                        <Btn variant="danger" disabled={grantBusy} onClick={() => void handleRevoke(a)}>
                          Revoke
                        </Btn>
                      </li>
                    ))}
                  </ul>
                )
              })()
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
