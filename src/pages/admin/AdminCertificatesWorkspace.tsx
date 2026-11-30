import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw, Search, ShieldX } from 'lucide-react'
import { listAllCertificates, reissueCertificate, revokeCertificate, type CertificateRow } from '../../lib/api/certificates'
import { fetchCourseReviews, hideCourseReview, listContentReports, type ContentReport } from '../../lib/api/feedback'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, fmtDateTime } from './adminUi'

type Tab = 'registry' | 'review'

export default function AdminCertificatesWorkspace() {
  const [params, setParams] = useSearchParams()
  const initialTab = params.get('tab') === 'review' ? 'review' : 'registry'
  const [tab, setTab] = useState<Tab>(initialTab)
  useEffect(() => { setTab(initialTab) }, [initialTab])

  return (
    <div className="space-y-4">
      <PageTitle title="Certificates & Quality Moderation" sub="Manage credential lifecycle and review learner-reported content issues." />
      <div className="flex gap-2">
        <button type="button" onClick={() => { setTab('registry'); setParams({}) }} className={`min-h-11 px-4 rounded-lg text-sm font-medium ${tab === 'registry' ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)]'}`}>Credential Registry</button>
        <button type="button" onClick={() => { setTab('review'); setParams({ tab: 'review' }) }} className={`min-h-11 px-4 rounded-lg text-sm font-medium ${tab === 'review' ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)]'}`}>Quality & Content Review Queue</button>
      </div>
      {tab === 'registry' ? <Registry /> : <ReviewQueue />}
    </div>
  )
}

function Registry() {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [reissueId, setReissueId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [reissueReason, setReissueReason] = useState('')
  const load = async () => { setLoading(true); try { setRows(await listAllCertificates()); setError('') } catch (e: any) { setError(e?.message || 'Could not load certificates.') } finally { setLoading(false) } }
  useEffect(() => { void load() }, [])
  const filtered = useMemo(() => rows.filter(c => `${c.credential_code} ${c.learner_name_snapshot} ${c.course_title_snapshot}`.toLowerCase().includes(q.toLowerCase())), [rows, q])

  return <div className="space-y-4">
    {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    <Card title="Credential Registry">
      <div className="mb-3 relative max-w-md"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search CCT code, learner, or course" className="pl-9" /></div>
      {loading ? <Loading /> : filtered.length === 0 ? <Empty text="No certificates match." /> : (
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs uppercase text-[var(--muted)]"><th className="py-2 pr-2">Code</th><th className="pr-2">Learner</th><th className="pr-2">Course</th><th className="pr-2">Issued</th><th className="pr-2">Status</th><th>Actions</th></tr></thead><tbody>
          {filtered.map(c => <tr key={c.id} className="border-b border-[var(--border)]"><td className="py-2 pr-2 font-mono text-xs">{c.credential_code}</td><td className="py-2 pr-2">{c.learner_name_snapshot}</td><td className="py-2 pr-2">{c.course_title_snapshot}</td><td className="py-2 pr-2 text-xs text-[var(--muted)]">{fmtDateTime(c.issued_at)}</td><td className="py-2 pr-2"><Badge tone={c.status === 'valid' ? 'green' : 'red'}>{c.status}</Badge></td><td className="py-2"><div className="flex flex-wrap gap-1">{c.status === 'valid' && <Btn variant="ghost" onClick={() => { setRevokeId(c.id); setReason('') }}><ShieldX size={14} /> Revoke</Btn>}<Btn variant="ghost" onClick={() => { setReissueId(c.id); setName(c.learner_name_snapshot); setReissueReason('') }}><RefreshCw size={14} /> Reissue</Btn></div></td></tr>)}
        </tbody></table></div>
      )}
    </Card>

    {revokeId && <Modal title="Revoke certificate" onClose={() => setRevokeId(null)}><Field label="Audit reason (required)"><Input value={reason} onChange={e => setReason(e.target.value)} /></Field><ModalActions onCancel={() => setRevokeId(null)} confirm="Revoke" onConfirm={async () => { if (!reason.trim()) { setError('Reason is required.'); return } try { await revokeCertificate(revokeId, reason.trim()); setRevokeId(null); await load() } catch (e: any) { setError(e?.message || 'Revoke failed.') } }} /></Modal>}
    {reissueId && <Modal title="Reissue certificate" onClose={() => setReissueId(null)}><div className="space-y-3"><Field label="Corrected display name"><Input value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Audit reason (required)"><Input value={reissueReason} onChange={e => setReissueReason(e.target.value)} /></Field></div><ModalActions onCancel={() => setReissueId(null)} confirm="Reissue" onConfirm={async () => { if (!reissueReason.trim()) { setError('Reason is required.'); return } try { await reissueCertificate(reissueId, name.trim(), reissueReason.trim()); setReissueId(null); await load() } catch (e: any) { setError(e?.message || 'Reissue failed.') } }} /></Modal>}
  </div>
}

function ReviewQueue() {
  const [reports, setReports] = useState<ContentReport[]>([])
  const [loading, setLoading] = useState(true)
  const [courseKey, setCourseKey] = useState('')
  const [reviews, setReviews] = useState<any[]>([])
  const [error, setError] = useState('')
  useEffect(() => { listContentReports().then(setReports).catch((e: any) => setError(e?.message || 'Could not load reports.')).finally(() => setLoading(false)) }, [])
  return <div className="grid gap-4 lg:grid-cols-2">
    {error && <p className="lg:col-span-2 text-sm text-rose-700">{error}</p>}
    <Card title="Flagged content issues">
      {loading ? <Loading /> : reports.length === 0 ? <Empty text="No content flags in queue." /> : <div className="space-y-2 max-h-[32rem] overflow-auto">{reports.map(r => <div key={r.id} className="rounded-lg border border-[var(--border)] p-3 text-sm"><div className="flex items-center justify-between gap-2"><p className="font-medium text-[var(--ink)]">{r.reason}</p><Badge tone={r.status === 'resolved' ? 'green' : 'amber'}>{r.status}</Badge></div><p className="text-xs text-[var(--muted)] mt-1">{r.details || 'No details provided.'}</p><p className="text-[11px] text-[var(--muted)] mt-1">{fmtDateTime(r.created_at)}</p></div>)}</div>}
    </Card>
    <Card title="Course review moderation">
      <div className="flex gap-2 mb-3"><Input value={courseKey} onChange={e => setCourseKey(e.target.value)} placeholder="Course id or slug" /><Btn variant="ghost" onClick={async () => { try { setReviews(await fetchCourseReviews(courseKey)); setError('') } catch (e: any) { setError(e?.message || 'Could not load reviews.') } }}>Load</Btn></div>
      <div className="space-y-2 max-h-[32rem] overflow-auto">{reviews.length === 0 ? <Empty text="Load a course to moderate reviews." /> : reviews.map(rv => <div key={rv.id} className="rounded-lg border border-[var(--border)] p-3 text-sm"><p className="font-medium">{rv.rating}/5 {rv.reported ? <span className="text-amber-700">· reported</span> : ''}</p><p className="text-xs text-[var(--muted)] mt-1">{rv.review_text || 'No text'}</p><div className="mt-2"><Btn variant="ghost" onClick={async () => { await hideCourseReview(rv.id); setReviews(await fetchCourseReviews(courseKey).catch(() => [])) }}>Hide review</Btn></div></div>)}</div>
    </Card>
  </div>
}

function Modal({ title, children, onClose }: { title: string; children: any; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onClick={e => { if (e.target === e.currentTarget) onClose() }}><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="text-lg font-semibold mb-3">{title}</h2>{children}</div></div>
}
function ModalActions({ onCancel, onConfirm, confirm }: { onCancel: () => void; onConfirm: () => void | Promise<void>; confirm: string }) {
  return <div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={onCancel}>Cancel</Btn><Btn onClick={() => void onConfirm()}>{confirm}</Btn></div>
}
