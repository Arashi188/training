import { useEffect, useMemo, useState } from 'react'
import { Download, RefreshCw, Search, ShieldX, UserSearch } from 'lucide-react'
import { useAuth } from '../../lib/auth/useAuth'
import { useAdminCourses, useDashboardCounts, usePermanentlyDeleteCourse, useRestoreCourse, useSaveAdminCourse, useSetCourseStatus, useStudents } from '../../lib/admin/hooks'
import { useAuditLog } from '../../lib/admin/hooks'
import { listAllCertificates, revokeCertificate, reissueCertificate, learnerInspector, type CertificateRow } from '../../lib/api/certificates'
import { fetchCourseReviews, hideCourseReview, listContentReports, type ContentReport } from '../../lib/api/feedback'
import { canDo, ROLE_LABELS, auditVisibleTo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { CourseContentEditor } from './CourseContentEditor'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, Textarea, downloadCsv, fmtDateTime } from './adminUi'
import type { Course } from '../../types'

type Tab = 'overview' | 'courses' | 'learners' | 'certificates' | 'moderation'

export default function AdminDashboard() {
  const sessionRole = useLmsStore(s => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const tabs = useMemo(() => ([
    { id: 'overview' as const, label: 'Overview', show: true },
    { id: 'courses' as const, label: 'Courses & Curriculum', show: canDo(role, 'canWriteContent') },
    { id: 'learners' as const, label: 'Learners', show: canDo(role, 'canInspectLearners') },
    { id: 'certificates' as const, label: 'Certificates', show: canDo(role, 'canManageCertificates') },
    { id: 'moderation' as const, label: 'Content & Review Moderation', show: canDo(role, 'canWriteContent') || canDo(role, 'canManageCertificates') },
  ]).filter(t => t.show), [role])
  const [tab, setTab] = useState<Tab>('overview')
  useEffect(() => { if (!tabs.find(t => t.id === tab)) setTab(tabs[0]?.id || 'overview') }, [tabs, tab])

  return (
    <div className="space-y-4">
      <PageTitle title="Admin Dashboard" sub={`Signed in as ${ROLE_LABELS[role]}. Role-gated operations; database RLS/RPCs remain authoritative.`} />
      <nav className="flex flex-wrap gap-2" aria-label="Admin dashboard sections">
        {tabs.map(t => <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`min-h-11 px-4 rounded-lg text-sm font-medium ${tab === t.id ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}>{t.label}</button>)}
      </nav>
      {tab === 'overview' && <OverviewPanel />}
      {tab === 'courses' && <CoursesPanel />}
      {tab === 'learners' && <LearnersPanel />}
      {tab === 'certificates' && <CertificatesPanel />}
      {tab === 'moderation' && <ModerationPanel />}
    </div>
  )
}

function OverviewPanel() {
  const sessionRole = useLmsStore(s => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const counts = useDashboardCounts()
  const audit = useAuditLog(10)
  const activity = (audit.data || []).filter(r => auditVisibleTo(role, r.entity))
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card title="Operational counts" className="lg:col-span-1">
        {counts.isLoading ? <Loading /> : <div className="grid grid-cols-2 gap-3 text-sm">
          <Metric label="Learners" value={counts.data?.students} />
          <Metric label="Published courses" value={counts.data?.publishedCourses} />
          <Metric label="Certificates" value={(counts.data as any)?.certificates ?? '—'} />
          <Metric label="Active learners" value={(counts.data as any)?.activeLearners ?? '—'} />
        </div>}
        {counts.isError && <p className="text-xs text-rose-700 mt-2">Could not load counts.</p>}
      </Card>
      <Card title="Recent audit-visible activity" className="lg:col-span-2">
        {audit.isLoading && <Loading />}
        {!audit.isLoading && activity.length === 0 && <Empty text="No recent activity visible to your role." />}
        <ul className="divide-y divide-[var(--border)]">{activity.map(r => <li key={r.id} className="py-2 text-xs"><p className="font-medium text-[var(--ink)]">{r.action}</p><p className="text-[var(--muted)] truncate">{r.detail || r.entityId}</p><p className="text-[var(--muted)]">{fmtDateTime(r.at)}</p></li>)}</ul>
      </Card>
    </div>
  )
}
function Metric({ label, value }: { label: string; value: any }) {
  return <div className="rounded-lg border border-[var(--border)] p-3"><p className="text-xs uppercase text-[var(--muted)]">{label}</p><p className="text-2xl font-semibold text-[var(--ink)]">{value ?? 0}</p></div>
}

function CoursesPanel() {
  const coursesQ = useAdminCourses()
  const saveCourse = useSaveAdminCourse()
  const setStatus = useSetCourseStatus()
  const restore = useRestoreCourse()
  const del = usePermanentlyDeleteCourse()
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState<any | null>(null)
  const [contentCourse, setContentCourse] = useState<Course | null>(null)
  const [error, setError] = useState('')
  const rows = (coursesQ.data || []).filter(c => `${c.title} ${c.slug} ${(c as any).category || ''}`.toLowerCase().includes(q.toLowerCase()))

  const startNew = () => setDraft({ id: '', title: '', subtitle: '', description: '', slug: '', category: 'Comparative Interfaith Ethics', level: 'Beginner', credentialType: 'certificate', certificateEnabled: false, certificatePassMark: 80, isPublished: false })
  const startEdit = (c: any) => setDraft({ id: c.id, title: c.title, subtitle: c.subtitle || '', description: c.description || '', slug: c.slug, category: c.category, level: c.level, credentialType: c.credentialType || 'certificate', certificateEnabled: !!c.certificateEnabled, certificatePassMark: Math.max(80, Number(c.certificatePassMark || 80)), isPublished: c.isPublished !== false && (c as any)?._server?.dbStatus === 'published', expectedVersion: (c as any)?._server?.dbVersion })

  const save = async () => {
    setError('')
    try {
      const pass = draft.certificateEnabled ? Math.min(100, Math.max(80, Number(draft.certificatePassMark) || 80)) : 80
      await saveCourse.mutateAsync({ ...draft, id: draft.id || undefined, certificatePassMark: pass, priceNGN: 0 })
      setDraft(null)
    } catch (e: any) { setError(e?.message || 'Could not save course.') }
  }

  return <div className="space-y-4">
    {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <Card title="Courses & Curriculum">
      <div className="flex flex-wrap gap-2 mb-3"><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search courses" className="max-w-sm" /><Btn onClick={startNew}>New course</Btn></div>
      {coursesQ.isLoading ? <Loading /> : rows.length === 0 ? <Empty text="No courses." /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase text-[var(--muted)]"><th className="py-2">Course</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((c: any) => <tr key={c.id} className="border-b border-[var(--border)]"><td className="py-2"><p className="font-medium">{c.title}</p><p className="text-xs text-[var(--muted)]">{c.category} · {c.level} · {c.credentialType === 'diploma' ? 'Diploma' : 'Certificate'}</p></td><td><Badge tone={c._server?.dbStatus === 'published' ? 'green' : c._server?.dbStatus === 'archived' ? 'red' : 'amber'}>{c._server?.dbStatus || 'draft'}</Badge></td><td className="space-x-1"><Btn variant="ghost" onClick={() => startEdit(c)}>Edit</Btn><Btn variant="ghost" onClick={() => setContentCourse(c)}>Content</Btn><Btn variant="ghost" onClick={async () => { try { await setStatus.mutateAsync({ course: c, status: c._server?.dbStatus === 'published' ? 'draft' : 'published' }) } catch (e:any){ setError(e?.message||'Status update failed.') } }}>{c._server?.dbStatus === 'published' ? 'Unpublish' : 'Publish'}</Btn>{c._server?.dbStatus !== 'archived' ? <Btn variant="ghost" onClick={async () => { if (confirm('Archive this course?')) await setStatus.mutateAsync({ course: c, status: 'archived' }) }}>Archive</Btn> : <><Btn variant="ghost" onClick={() => restore.mutateAsync(c)}>Restore</Btn>{!c._server?.everPublished && <Btn variant="danger" onClick={() => { if (confirm('Permanently delete this never-published course?')) del.mutateAsync(c) }}>Delete</Btn>}</>}</td></tr>)}</tbody></table></div>}
    </Card>

    {draft && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div className="w-full max-w-2xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 max-h-[90vh] overflow-auto"><h2 className="text-lg font-semibold mb-3">{draft.id ? 'Edit course' : 'New course'}</h2><div className="grid gap-3 sm:grid-cols-2">
      <Field label="Title"><Input value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></Field>
      <Field label="Slug"><Input value={draft.slug} onChange={e => setDraft({ ...draft, slug: e.target.value })} /></Field>
      <div className="sm:col-span-2"><Field label="Subtitle"><Input value={draft.subtitle} onChange={e => setDraft({ ...draft, subtitle: e.target.value })} /></Field></div>
      <div className="sm:col-span-2"><Field label="Description"><Textarea value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} rows={4} /></Field></div>
      <Field label="Category"><Input value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })} /></Field>
      <Field label="Level"><Select value={draft.level} onChange={e => setDraft({ ...draft, level: e.target.value })}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></Select></Field>
      <Field label="Credential type"><Select value={draft.credentialType} onChange={e => setDraft({ ...draft, credentialType: e.target.value })}><option value="certificate">Certificate</option><option value="diploma">Diploma</option></Select></Field>
      <Field label="Pass mark (%)"><Input type="number" min={draft.certificateEnabled ? 80 : 0} max={100} value={draft.certificatePassMark} onChange={e => setDraft({ ...draft, certificatePassMark: Number(e.target.value) })} /></Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={draft.certificateEnabled} onChange={e => setDraft({ ...draft, certificateEnabled: e.target.checked, certificatePassMark: e.target.checked ? Math.max(80, Number(draft.certificatePassMark || 80)) : draft.certificatePassMark })} /> Certificate/credential enabled (80%+ pass mark required)</label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={draft.isPublished} onChange={e => setDraft({ ...draft, isPublished: e.target.checked })} /> Published</label>
    </div><div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={() => setDraft(null)}>Cancel</Btn><Btn onClick={() => void save()} disabled={saveCourse.isPending}>{saveCourse.isPending ? 'Saving…' : 'Save'}</Btn></div></div></div>}

    {contentCourse && <CourseContentEditor course={contentCourse} onSave={async (course) => { try { await saveCourse.mutateAsync(course); setContentCourse(null) } catch (e:any) { setError(e?.message || 'Could not save content.') } }} onCancel={() => setContentCourse(null)} />}
  </div>
}

function LearnersPanel() {
  const { user } = useAuth()
  const studentsQ = useStudents()
  const [userId, setUserId] = useState('')
  const [cohort, setCohort] = useState('all')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  const cohorts = useMemo(() => ['all', ...Array.from(new Set((studentsQ.data || []).map((s: any) => String(s.programme || s.level || s.track || '').trim()).filter(Boolean)))], [studentsQ.data])
  const filtered = useMemo(() => (studentsQ.data || []).filter((s: any) => cohort === 'all' || String(s.programme || s.level || s.track || '').trim() === cohort), [studentsQ.data, cohort])
  const inspect = async (id: string) => { setError(''); try { setData(await learnerInspector(id)) } catch (e: any) { setData(null); setError(e?.message || 'Not permitted or not found.') } }
  const exportCsv = () => { if (!data) return; const rows: string[][] = [['section', 'key', 'value']]; for (const p of data.progress || []) rows.push(['progress', p.courseId, `${p.completed}/${p.total}`]); for (const q of data.quizScores || []) rows.push(['quiz', q.quizId, q.correct ? 'correct' : 'incorrect']); for (const c of data.certificates || []) rows.push(['certificate', c.code, `${c.title} (${c.status})`]); for (const n of data.notes || []) rows.push(['note', n.chapterId, n.shared ? 'shared' : 'private']); downloadCsv(`learner-inspector-${userId || 'learner'}.csv`, rows) }
  return <div className="space-y-4">
    <Card title="Learner inspector"><div className="grid gap-2 sm:grid-cols-3"><Field label="Cohort / group"><Select value={cohort} onChange={e => setCohort(e.target.value)}>{cohorts.map(c => <option key={c} value={c}>{c === 'all' ? 'All cohorts' : c}</option>)}</Select></Field><div className="sm:col-span-2"><Field label="Learner"><Select value={userId} onChange={e => setUserId(e.target.value)}><option value="">Select learner…</option>{filtered.map((s: any) => <option key={s.id} value={s.id}>{s.full_name || s.email || s.id}</option>)}</Select></Field></div></div><div className="mt-3 flex flex-wrap gap-2"><Btn onClick={() => void inspect(userId)} disabled={!userId}><UserSearch size={15} /> Inspect</Btn><Btn variant="ghost" onClick={exportCsv} disabled={!data}><Download size={15} /> Export CSV</Btn></div><p className="mt-2 text-xs text-[var(--muted)]">Signed in as {user?.email}. Reflection note text appears only where the learner shared it; unshared notes are count-only.</p></Card>
    {error && <p className="text-sm text-rose-700">{error}</p>}
    {data && <Card title="Inspector summary"><div className="grid gap-3 sm:grid-cols-4 text-sm mb-4"><Metric label="Learner" value={data.profile?.name || 'Learner'} /><Metric label="Courses" value={(data.progress || []).length} /><Metric label="Certificates" value={(data.certificates || []).length} /><Metric label="Shared notes" value={(data.notes || []).filter((n: any) => n.shared).length} /></div></Card>}
  </div>
}

function CertificatesPanel() {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [reissueId, setReissueId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [reissueReason, setReissueReason] = useState('')
  const load = () => listAllCertificates().then(setRows).catch(e => setError(e?.message || 'Could not load certificates.'))
  useEffect(() => { void load() }, [])
  const filtered = rows.filter(c => `${c.credential_code} ${c.learner_name_snapshot} ${c.course_title_snapshot}`.toLowerCase().includes(q.toLowerCase()))
  return <div className="space-y-4">
    {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <Card title="Certificates"><div className="mb-3 relative max-w-md"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search code, learner or course" className="pl-9" /></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase text-[var(--muted)]"><th>Code</th><th>Learner</th><th>Course</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filtered.map(c => <tr key={c.id} className="border-b border-[var(--border)]"><td className="py-2 font-mono text-xs">{c.credential_code}</td><td>{c.learner_name_snapshot}</td><td>{c.course_title_snapshot}</td><td><span className={c.status === 'valid' ? 'text-emerald-700' : 'text-rose-700'}>{c.status}</span></td><td className="space-x-1">{c.status === 'valid' && <Btn variant="ghost" onClick={() => { setRevokeId(c.id); setReason('') }}><ShieldX size={14} /> Revoke</Btn>}<Btn variant="ghost" onClick={() => { setReissueId(c.id); setName(c.learner_name_snapshot); setReissueReason('') }}><RefreshCw size={14} /> Reissue</Btn></td></tr>)}</tbody></table>{filtered.length === 0 && <p className="py-4 text-sm text-[var(--muted)]">No certificates match.</p>}</div></Card>
    {revokeId && <Modal title="Revoke certificate"><Field label="Reason (required)"><Input value={reason} onChange={e => setReason(e.target.value)} /></Field><ModalActions onCancel={() => setRevokeId(null)} onConfirm={async () => { try { await revokeCertificate(revokeId, reason); setRevokeId(null); void load() } catch (e:any) { setError(e?.message || 'Revoke failed.') } }} confirm="Revoke" /></Modal>}
    {reissueId && <Modal title="Reissue certificate"><Field label="Corrected learner name"><Input value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Reason (required)"><Input value={reissueReason} onChange={e => setReissueReason(e.target.value)} /></Field><ModalActions onCancel={() => setReissueId(null)} onConfirm={async () => { try { await reissueCertificate(reissueId, name, reissueReason); setReissueId(null); void load() } catch (e:any) { setError(e?.message || 'Reissue failed.') } }} confirm="Reissue" /></Modal>}
  </div>
}

function ModerationPanel() {
  const [reports, setReports] = useState<ContentReport[]>([])
  const [courseKey, setCourseKey] = useState('')
  const [reviews, setReviews] = useState<any[]>([])
  useEffect(() => { listContentReports().then(setReports).catch(() => setReports([])) }, [])
  return <div className="grid gap-4 lg:grid-cols-2">
    <Card title="Content reports"><div className="space-y-2 max-h-[28rem] overflow-auto">{reports.length === 0 ? <Empty text="No reports." /> : reports.map(r => <div key={r.id} className="rounded border border-[var(--border)] p-3 text-sm"><p className="font-medium">{r.reason} <span className="text-xs text-[var(--muted)]">· {r.status}</span></p><p className="text-xs text-[var(--muted)] mt-1">{r.details || 'No details provided.'}</p></div>)}</div></Card>
    <Card title="Course reviews moderation"><div className="flex gap-2 mb-3"><Input value={courseKey} onChange={e => setCourseKey(e.target.value)} placeholder="Course id/slug" /><Btn variant="ghost" onClick={async () => setReviews(await fetchCourseReviews(courseKey).catch(() => []))}>Load</Btn></div><div className="space-y-2 max-h-[28rem] overflow-auto">{reviews.length === 0 ? <Empty text="Load a course to review its visible reviews." /> : reviews.map(rv => <div key={rv.id} className="rounded border border-[var(--border)] p-3 text-sm"><p>{rv.rating}/5 {rv.reported ? '· reported' : ''}</p><p className="text-[var(--muted)] text-xs mt-1">{rv.review_text}</p><div className="mt-2"><Btn variant="ghost" onClick={async () => { await hideCourseReview(rv.id); setReviews(await fetchCourseReviews(courseKey).catch(() => [])) }}>Hide review</Btn></div></div>)}</div></Card>
  </div>
}

function Modal({ title, children }: { title: string; children: any }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="text-lg font-semibold mb-3">{title}</h2>{children}</div></div>
}
function ModalActions({ onCancel, onConfirm, confirm }: { onCancel: () => void; onConfirm: () => void | Promise<void>; confirm: string }) {
  return <div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={onCancel}>Cancel</Btn><Btn onClick={() => void onConfirm()}>{confirm}</Btn></div>
}