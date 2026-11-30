import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, Pencil, PlusCircle, Send } from 'lucide-react'
import type { Course } from '../../types'
import { slugifyCourse } from '../../lib/admin/courseCms'
import { useAdminCourses, usePermanentlyDeleteCourse, useRestoreCourse, useSaveAdminCourse, useSetCourseStatus } from '../../lib/admin/hooks'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, Textarea } from './adminUi'
import { CourseContentEditor } from './CourseContentEditor'

type Draft = {
  id?: string
  title: string
  subtitle: string
  slug: string
  description: string
  category: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  credentialType: 'certificate' | 'diploma'
  certificateEnabled: boolean
  certificatePassMark: number
  estimatedDuration: string
  estimatedHours: number
  outcomesText: string
  isPublished: boolean
  expectedVersion?: number
}

const emptyDraft = (): Draft => ({
  title: '', subtitle: '', slug: '', description: '', category: 'Comparative Interfaith Ethics', level: 'Beginner',
  credentialType: 'certificate', certificateEnabled: true, certificatePassMark: 80, estimatedDuration: '1-2 hours', estimatedHours: 1,
  outcomesText: '', isPublished: false,
})

export default function AdminCoursesWorkspace() {
  const [params, setParams] = useSearchParams()
  const coursesQ = useAdminCourses()
  const saveCourse = useSaveAdminCourse()
  const setStatus = useSetCourseStatus()
  const restore = useRestoreCourse()
  const del = usePermanentlyDeleteCourse()
  const [q, setQ] = useState('')
  const [tradition, setTradition] = useState('all')
  const [cred, setCred] = useState('all')
  const [status, setStatusFilter] = useState('all')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [contentCourse, setContentCourse] = useState<Course | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { if (params.get('new') === '1') { setDraft(emptyDraft()); params.delete('new'); setParams(params, { replace: true }) } }, []) // eslint-disable-line

  const rows = useMemo(() => (coursesQ.data || []).filter((c: any) => {
    const s = (c._server?.dbStatus || (c.isPublished === false ? 'draft' : 'published')).toLowerCase()
    const hay = `${c.title} ${c.slug} ${c.category} ${c.description || ''}`.toLowerCase()
    if (q && !hay.includes(q.toLowerCase())) return false
    if (tradition !== 'all' && c.category !== tradition) return false
    if (cred !== 'all' && (c.credentialType || 'certificate') !== cred) return false
    if (status !== 'all' && s !== status) return false
    return true
  }), [coursesQ.data, q, tradition, cred, status])

  const traditions = useMemo(() => Array.from(new Set((coursesQ.data || []).map((c: any) => c.category).filter(Boolean))).sort(), [coursesQ.data])

  const openEdit = (c: any) => setDraft({
    id: c.id, title: c.title || '', subtitle: c.subtitle || '', slug: c.slug || '', description: c.description || '',
    category: c.category || 'Comparative Interfaith Ethics', level: c.level || 'Beginner', credentialType: c.credentialType || 'certificate',
    certificateEnabled: !!c.certificateEnabled, certificatePassMark: Math.max(80, Number(c.certificatePassMark || 80)),
    estimatedDuration: c.estimatedDuration || '1-2 hours', estimatedHours: Number(c.estimatedHours || 1),
    outcomesText: (c.outcomes || []).join('\n'), isPublished: c._server?.dbStatus === 'published',
    expectedVersion: c._server?.dbVersion,
  })

  const save = async () => {
    setError('')
    try {
      const outcomes = draft!.outcomesText.split('\n').map(s => s.trim()).filter(Boolean)
      const pass = draft!.certificateEnabled ? Math.min(100, Math.max(80, Number(draft!.certificatePassMark) || 80)) : 80
      await saveCourse.mutateAsync({ ...draft, id: draft!.id || undefined, outcomes, certificatePassMark: pass, priceNGN: 0 } as any)
      setDraft(null)
    } catch (e: any) { setError(e?.message || 'Could not save course.') }
  }

  const preview = (c: any) => {
    const firstLesson = c?.chapters?.[0]?.lessons?.[0]?.id
    const url = firstLesson ? `/learn/${c.slug}/${firstLesson}` : `/courses/${c.slug}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="space-y-4">
      <PageTitle title="Course Publishing Studio" sub="Create, structure, preview, and publish Certificate/Diploma courses." actions={<Btn onClick={() => setDraft(emptyDraft())}><PlusCircle size={15} /> Create New Course</Btn>} />
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <Card title="Course Catalog Manager">
        <div className="grid gap-2 md:grid-cols-5 mb-3">
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search courses" className="md:col-span-2" />
          <Select value={cred} onChange={e => setCred(e.target.value)}><option value="all">All credentials</option><option value="certificate">Certificate</option><option value="diploma">Diploma</option></Select>
          <Select value={tradition} onChange={e => setTradition(e.target.value)}><option value="all">All traditions</option>{traditions.map(t => <option key={t} value={t}>{t}</option>)}</Select>
          <Select value={status} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Select>
        </div>
        {coursesQ.isLoading ? <Loading /> : rows.length === 0 ? <Empty text="No courses match the current filters." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-xs uppercase text-[var(--muted)]"><th className="py-2 pr-2">Course</th><th className="pr-2">Type</th><th className="pr-2">Status</th><th>Actions</th></tr></thead>
              <tbody>{rows.map((c: any) => {
                const s = c._server?.dbStatus || (c.isPublished === false ? 'draft' : 'published')
                return <tr key={c.id} className="border-b border-[var(--border)] align-top">
                  <td className="py-3 pr-2"><p className="font-medium text-[var(--ink)]">{c.title}</p><p className="text-xs text-[var(--muted)]">{c.category} · {c.level}</p></td>
                  <td className="py-3 pr-2"><Badge tone="slate">{c.credentialType === 'diploma' ? 'Diploma' : 'Certificate'}</Badge></td>
                  <td className="py-3 pr-2"><Badge tone={s === 'published' ? 'green' : s === 'archived' ? 'red' : 'amber'}>{s}</Badge></td>
                  <td className="py-3"><div className="flex flex-wrap gap-1">
                    <Btn variant="ghost" onClick={() => openEdit(c)}><Pencil size={14} /> Edit</Btn>
                    <Btn variant="ghost" onClick={() => setContentCourse(c)}>Modules</Btn>
                    <Btn variant="ghost" onClick={() => preview(c)}><Eye size={14} /> Preview</Btn>
                    <Btn variant="ghost" onClick={async () => { try { await setStatus.mutateAsync({ course: c, status: s === 'published' ? 'draft' : 'published' }) } catch (e: any) { setError(e?.message || 'Status update failed.') } }}><Send size={14} /> {s === 'published' ? 'Unpublish' : 'Publish'}</Btn>
                    {s !== 'archived' ? <Btn variant="ghost" onClick={async () => { if (confirm('Archive this course?')) await setStatus.mutateAsync({ course: c, status: 'archived' }) }}>Archive</Btn> : <><Btn variant="ghost" onClick={() => restore.mutateAsync(c)}>Restore</Btn>{!c._server?.everPublished && <Btn variant="danger" onClick={() => { if (confirm('Permanently delete this never-published course?')) del.mutateAsync(c) }}>Delete</Btn>}</>}
                  </div></td>
                </tr>
              })}</tbody>
            </table>
          </div>
        )}
      </Card>

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-lg font-semibold mb-4">{draft.id ? 'Edit course metadata' : 'Create new course'}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value, slug: draft.id ? draft.slug : slugifyCourse(e.target.value) })} /></Field>
              <Field label="Slug"><Input value={draft.slug} onChange={e => setDraft({ ...draft, slug: slugifyCourse(e.target.value) })} /></Field>
              <div className="sm:col-span-2"><Field label="Short subtitle"><Input value={draft.subtitle} onChange={e => setDraft({ ...draft, subtitle: e.target.value })} /></Field></div>
              <div className="sm:col-span-2"><Field label="Long description"><Textarea rows={4} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></Field></div>
              <Field label="Religious tradition / category"><Input value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })} /></Field>
              <Field label="Study pathway / level"><Select value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value as any })}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></Select></Field>
              <Field label="Credential type"><Select value={draft.credentialType} onChange={e => setDraft({ ...draft, credentialType: e.target.value as any })}><option value="certificate">Certificate</option><option value="diploma">Diploma</option></Select></Field>
              <Field label="Estimated duration"><Input value={draft.estimatedDuration} onChange={e => setDraft({ ...draft, estimatedDuration: e.target.value })} placeholder="e.g. 4-6 hours" /></Field>
              <Field label="Estimated hours"><Input type="number" min={0} step={0.5} value={draft.estimatedHours} onChange={e => setDraft({ ...draft, estimatedHours: Number(e.target.value) })} /></Field>
              <Field label="Final assessment pass mark (%)"><Input type="number" min={draft.certificateEnabled ? 80 : 0} max={100} value={draft.certificatePassMark} onChange={e => setDraft({ ...draft, certificatePassMark: Number(e.target.value) })} /></Field>
              <div className="sm:col-span-2"><Field label="Learning outcomes (one per line)"><Textarea rows={5} value={draft.outcomesText} onChange={e => setDraft({ ...draft, outcomesText: e.target.value })} placeholder={"Identify key concepts...\nCompare traditions respectfully..."} /></Field></div>
              <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.certificateEnabled} onChange={e => setDraft({ ...draft, certificateEnabled: e.target.checked, certificatePassMark: e.target.checked ? Math.max(80, Number(draft.certificatePassMark || 80)) : draft.certificatePassMark })} /> Certificate/credential enabled (80%+ pass mark required by server)</label>
              <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.isPublished} onChange={e => setDraft({ ...draft, isPublished: e.target.checked })} /> Published (visible to learners)</label>
            </div>
            <div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn><Btn onClick={() => void save()} disabled={saveCourse.isPending}>{saveCourse.isPending ? 'Saving…' : 'Save course'}</Btn></div>
          </div>
        </div>
      )}

      {contentCourse && <CourseContentEditor course={contentCourse} onSave={async (course) => { try { await saveCourse.mutateAsync(course as any); setContentCourse(null) } catch (e: any) { setError(e?.message || 'Could not save content.') } }} onCancel={() => setContentCourse(null)} />}
    </div>
  )
}
