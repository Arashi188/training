import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, RefreshCw, Search, ShieldX, XCircle } from 'lucide-react'
import { listAllCertificates, reissueCertificate, revokeCertificate, type CertificateRow } from '../../lib/api/certificates'
import {
  fetchCourseReviews,
  hideCourseReview,
  listContentReports,
  listReportedCourseReviews,
  updateContentReportStatus,
  type ContentReport,
} from '../../lib/api/feedback'
import { recordAudit } from '../../lib/api/admin'
import { useActor } from '../../lib/admin/hooks'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, fmtDateTime } from './adminUi'

type Tab = 'registry' | 'review'

export default function AdminCertificatesWorkspace() {
  const role = normalizeRole(useLmsStore(s => s.session.role || s.session.user?.role))
  const canManageCerts = canDo(role, 'canManageCertificates')
  const [params, setParams] = useSearchParams()
  const requestedReview = params.get('tab') === 'review' || !canManageCerts
  const [tab, setTab] = useState<Tab>(requestedReview ? 'review' : 'registry')

  useEffect(() => {
    setTab(requestedReview ? 'review' : 'registry')
  }, [requestedReview])

  return (
    <div className="space-y-4">
      <PageTitle title="Certificates & Quality Moderation" sub="Manage credential lifecycle and review learner-reported content issues." />
      <div className="flex flex-wrap gap-2">
        {canManageCerts && (
          <button
            type="button"
            onClick={() => { setTab('registry'); setParams({}) }}
            className={`min-h-11 px-4 rounded-lg text-sm font-medium ${tab === 'registry' ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)]'}`}
          >
            Credential Registry
          </button>
        )}
        <button
          type="button"
          onClick={() => { setTab('review'); setParams({ tab: 'review' }) }}
          className={`min-h-11 px-4 rounded-lg text-sm font-medium ${tab === 'review' ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)]'}`}
        >
          Content Flags &amp; Reviews Moderation
        </button>
      </div>
      {tab === 'registry' && canManageCerts ? <Registry /> : <ReviewQueue />}
    </div>
  )
}

function Registry() {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'valid' | 'revoked'>('all')
  const [error, setError] = useState('')
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [reissueId, setReissueId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [reissueReason, setReissueReason] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      setRows(await listAllCertificates())
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Could not load certificates.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [])

  const filtered = useMemo(
    () =>
      rows.filter(c => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false
        return `${c.credential_code} ${c.learner_name_snapshot} ${c.course_title_snapshot}`
          .toLowerCase()
          .includes(q.toLowerCase())
      }),
    [rows, q, statusFilter],
  )

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{error}</span>
          <Btn variant="ghost" onClick={() => void load()}>Retry</Btn>
        </div>
      )}
      <Card title="Credential Registry">
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <div className="sm:col-span-2 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <Input
              value={q}
              onChange={e => setQ(e.target.value)}
              placeholder="Lookup CCT-XXXX-XXXX-XXXX, learner, or course"
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}>
            <option value="all">All statuses</option>
            <option value="valid">Valid</option>
            <option value="revoked">Revoked</option>
          </Select>
        </div>
        {loading ? <Loading /> : filtered.length === 0 ? <Empty text="No certificates match." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase text-[var(--muted)]">
                  <th className="py-2 pr-2">Code</th>
                  <th className="pr-2">Learner</th>
                  <th className="pr-2">Course</th>
                  <th className="pr-2">Issued</th>
                  <th className="pr-2">Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-2 font-mono text-xs">{c.credential_code}</td>
                    <td className="py-2 pr-2">{c.learner_name_snapshot}</td>
                    <td className="py-2 pr-2">{c.course_title_snapshot}</td>
                    <td className="py-2 pr-2 text-xs text-[var(--muted)]">{fmtDateTime(c.issued_at)}</td>
                    <td className="py-2 pr-2">
                      <Badge tone={c.status === 'valid' ? 'green' : 'red'}>{c.status}</Badge>
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-1">
                        {c.status === 'valid' && (
                          <Btn variant="ghost" onClick={() => { setRevokeId(c.id); setReason('') }}>
                            <ShieldX size={14} /> Revoke
                          </Btn>
                        )}
                        <Btn variant="ghost" onClick={() => { setReissueId(c.id); setName(c.learner_name_snapshot); setReissueReason('') }}>
                          <RefreshCw size={14} /> Reissue
                        </Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {revokeId && (
        <Modal title="Revoke certificate" onClose={() => setRevokeId(null)}>
          <Field label="Audit reason (required)">
            <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="State reason for audit log" />
          </Field>
          <ModalActions
            onCancel={() => setRevokeId(null)}
            confirm="Revoke"
            onConfirm={async () => {
              if (!reason.trim()) { setError('Audit reason is required to revoke.'); return }
              try {
                await revokeCertificate(revokeId, reason.trim())
                setRevokeId(null)
                await load()
              } catch (e: any) {
                setError(e?.message || 'Revoke failed.')
              }
            }}
          />
        </Modal>
      )}
      {reissueId && (
        <Modal title="Reissue certificate" onClose={() => setReissueId(null)}>
          <div className="space-y-3">
            <Field label="Corrected display name">
              <Input value={name} onChange={e => setName(e.target.value)} />
            </Field>
            <Field label="Audit reason (required)">
              <Input value={reissueReason} onChange={e => setReissueReason(e.target.value)} placeholder="State reason for audit log" />
            </Field>
          </div>
          <ModalActions
            onCancel={() => setReissueId(null)}
            confirm="Reissue"
            onConfirm={async () => {
              if (!name.trim()) { setError('Corrected name is required.'); return }
              if (!reissueReason.trim()) { setError('Audit reason is required to reissue.'); return }
              try {
                await reissueCertificate(reissueId, name.trim(), reissueReason.trim())
                setReissueId(null)
                await load()
              } catch (e: any) {
                setError(e?.message || 'Reissue failed.')
              }
            }}
          />
        </Modal>
      )}
    </div>
  )
}

function ReviewQueue() {
  const actor = useActor()
  const [reports, setReports] = useState<ContentReport[]>([])
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'reviewed' | 'resolved' | 'dismissed'>('all')
  const [loading, setLoading] = useState(true)
  const [courseKey, setCourseKey] = useState('')
  const [reviews, setReviews] = useState<any[]>([])
  const [error, setError] = useState('')

  const loadReports = async () => {
    setLoading(true)
    try {
      setReports(await listContentReports())
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Could not load reports.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadReports() }, [])

  const filteredReports = useMemo(
    () => reports.filter(r => statusFilter === 'all' || r.status === statusFilter),
    [reports, statusFilter],
  )

  const handleReportStatus = async (id: string, nextStatus: 'reviewed' | 'resolved' | 'dismissed') => {
    try {
      await updateContentReportStatus(id, nextStatus)
      recordAudit(actor, `content_report.${nextStatus}`, 'content_report', id, `Status -> ${nextStatus}`)
      await loadReports()
    } catch (e: any) {
      setError(e?.message || 'Could not update report status.')
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {error && (
        <div className="lg:col-span-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>{error}</span>
          <Btn variant="ghost" onClick={() => void loadReports()}>Retry</Btn>
        </div>
      )}
      <Card
        title="Flagged content issues"
        actions={
          <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)} className="w-36">
            <option value="all">All flags</option>
            <option value="open">Open</option>
            <option value="reviewed">Reviewed</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </Select>
        }
      >
        {loading ? <Loading /> : filteredReports.length === 0 ? <Empty text="No content flags in queue." /> : (
          <div className="space-y-2 max-h-[32rem] overflow-auto">
            {filteredReports.map(r => (
              <div key={r.id} className="rounded-lg border border-[var(--border)] p-3 text-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-[var(--ink)]">{r.reason.replace(/_/g, ' ')}</p>
                  <Badge tone={r.status === 'resolved' ? 'green' : r.status === 'dismissed' ? 'slate' : 'amber'}>{r.status}</Badge>
                </div>
                <p className="text-xs text-[var(--muted)]">{r.details || 'No details provided.'}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-[var(--muted)]">
                    {r.lesson_id ? `Lesson: ${r.lesson_id} · ` : ''}{fmtDateTime(r.created_at)}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {r.status === 'open' && (
                      <Btn variant="ghost" onClick={() => void handleReportStatus(r.id, 'reviewed')}>Mark reviewed</Btn>
                    )}
                    {r.status !== 'resolved' && (
                      <Btn variant="ghost" onClick={() => void handleReportStatus(r.id, 'resolved')}>
                        <CheckCircle2 size={13} /> Resolve
                      </Btn>
                    )}
                    {r.status !== 'dismissed' && (
                      <Btn variant="ghost" onClick={() => void handleReportStatus(r.id, 'dismissed')}>
                        <XCircle size={13} /> Dismiss
                      </Btn>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Course review moderation">
        <div className="flex flex-wrap gap-2 mb-3">
          <Input value={courseKey} onChange={e => setCourseKey(e.target.value)} placeholder="Course id or slug" className="flex-1 min-w-[160px]" />
          <Btn
            variant="ghost"
            onClick={async () => {
              try {
                setReviews(await fetchCourseReviews(courseKey))
                setError('')
              } catch (e: any) {
                setError(e?.message || 'Could not load reviews.')
              }
            }}
          >
            Load
          </Btn>
          <Btn
            variant="ghost"
            onClick={async () => {
              try {
                setReviews(await listReportedCourseReviews())
                setError('')
              } catch (e: any) {
                setError(e?.message || 'Could not load reported reviews.')
              }
            }}
          >
            Load reported
          </Btn>
        </div>
        <div className="space-y-2 max-h-[32rem] overflow-auto">
          {reviews.length === 0 ? <Empty text="Load a course or reported reviews to moderate." /> : reviews.map(rv => (
            <div key={rv.id} className="rounded-lg border border-[var(--border)] p-3 text-sm">
              <p className="font-medium">
                {rv.rating}/5 {rv.reported ? <span className="text-amber-700">· reported</span> : ''}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1">{rv.review_text || 'No text'}</p>
              <div className="mt-2">
                <Btn
                  variant="ghost"
                  onClick={async () => {
                    await hideCourseReview(rv.id)
                    recordAudit(actor, 'course_review.hide', 'course_review', rv.id, 'Hidden by moderator')
                    setReviews(prev => prev.filter(item => item.id !== rv.id))
                  }}
                >
                  Hide review
                </Btn>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

function Modal({ title, children, onClose }: { title: string; children: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-lg font-semibold mb-3">{title}</h2>
        {children}
      </div>
    </div>
  )
}

function ModalActions({ onCancel, onConfirm, confirm }: { onCancel: () => void; onConfirm: () => void | Promise<void>; confirm: string }) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
      <Btn onClick={() => void onConfirm()}>{confirm}</Btn>
    </div>
  )
}
