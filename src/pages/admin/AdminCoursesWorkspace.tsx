import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, Layers, PlusCircle, Send, Sparkles } from 'lucide-react'
import {
  useAdminCourses,
  useCourseStudioMeta,
  usePermanentlyDeleteCourse,
  useRestoreCourse,
  useSaveAdminCourse,
  useSaveCourseStudioMeta,
  useSetCourseStatus,
} from '../../lib/admin/hooks'
import { resolvePipelineStage, type PipelineStage } from '../../lib/api/courseWorkflow'
import { Badge, Btn, Card, Empty, Input, Loading, PageTitle, Select } from './adminUi'
import { CourseStudio, PipelineBadge, createBlankCourse, type CourseWithStudio } from './CourseStudio'
import { CREDENTIAL_TYPE_LABELS, credentialTypeLabel, normalizeCredentialType } from '../../types'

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

  const preview = (c: any) => {
    const firstLesson = c?.chapters?.[0]?.lessons?.[0]?.id
    const url = firstLesson ? `/learn/${c.slug}/${firstLesson}` : `/courses/${c.slug}`
    window.open(url, '_blank', 'noopener,noreferrer')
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
                        <Badge tone="slate">{credentialTypeLabel(c.credentialType)}</Badge>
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
    </div>
  )
}
