import { useMemo, useState } from 'react'
import { useDecideRequest, useRequests, useStudents } from '../../lib/admin/hooks'
import { canDecide, daysLeft, dueAt, isOverdue, requestLabel, statusLabel } from '../../lib/requests'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, Textarea, downloadCsv, fmtDate, fmtDateTime } from './adminUi'
import type { RequestRow } from '../../lib/admin/store'

type SortKey = 'submitted' | 'due' | 'student' | 'type'
const PAGE_SIZE = 15

const statusTone: Record<string, string> = {
  submitted: 'amber', under_review: 'navy', approved: 'green', denied: 'red', withdrawn: 'slate',
}

export function AdminRequestsPage() {
  const requests = useRequests()
  const students = useStudents()
  const decide = useDecideRequest()
  const pushToast = useLmsStore((s) => s.pushToast)

  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const mayDecide = canDo(role, 'canDecideRequests') && canDecide(role)

  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('open')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'due', dir: 'asc' })
  const [page, setPage] = useState(0)
  const [deciding, setDeciding] = useState<RequestRow | null>(null)
  const [decision, setDecision] = useState<{ status: 'under_review' | 'approved' | 'denied'; notes: string }>({ status: 'approved', notes: '' })
  const [open, setOpen] = useState<string | null>(null)

  const studentName = (id: string) => (students.data ?? []).find((s) => s.id === id)?.name || id

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (requests.data ?? []).filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false
      if (statusFilter === 'open' && ['approved', 'denied', 'withdrawn'].includes(r.status)) return false
      if (statusFilter !== 'all' && statusFilter !== 'open' && r.status !== statusFilter) return false
      if (!needle) return true
      return [r.subject, r.details, studentName(r.studentId), requestLabel(r.type)]
        .some((v) => String(v ?? '').toLowerCase().includes(needle))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const va = sort.key === 'submitted' ? a.submittedAt
        : sort.key === 'due' ? dueAt(a.type, a.submittedAt)
        : sort.key === 'student' ? studentName(a.studentId)
        : requestLabel(a.type)
      const vb = sort.key === 'submitted' ? b.submittedAt
        : sort.key === 'due' ? dueAt(b.type, b.submittedAt)
        : sort.key === 'student' ? studentName(b.studentId)
        : requestLabel(b.type)
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests.data, typeFilter, statusFilter, q, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const openCount = (requests.data ?? []).filter((r) => !['approved', 'denied', 'withdrawn'].includes(r.status)).length
  const overdueCount = (requests.data ?? []).filter((r) => isOverdue(r)).length

  const exportCsv = () => downloadCsv('cctsrc-requests.csv', [
    ['Student', 'Type', 'Subject', 'Details', 'Status', 'Submitted', 'Due', 'Days left', 'Overdue', 'Decision', 'Decided'],
    ...rows.map((r) => {
      const overdue = isOverdue(r)
      const left = daysLeft(r)
      return [
        studentName(r.studentId), requestLabel(r.type), r.subject, r.details, statusLabel(r.status),
        fmtDateTime(r.submittedAt), fmtDateTime(dueAt(r.type, r.submittedAt)),
        ['approved', 'denied', 'withdrawn'].includes(r.status) ? '' : left,
        overdue ? 'YES' : 'no', r.decisionNotes ?? '', r.decidedAt ? fmtDateTime(r.decidedAt) : '',
      ]
    }),
  ])

  const submitDecision = () => {
    if (!deciding) return
    if (decision.status !== 'under_review' && !decision.notes.trim()) {
      pushToast('Add a decision note — students see why (§3.15)', 'error')
      return
    }
    decide.mutate(
      { id: deciding.id, status: decision.status, notes: decision.notes.trim() || undefined },
      {
        onSuccess: () => {
          setDeciding(null)
          pushToast(`Request marked ${statusLabel(decision.status)}`, 'success')
        },
        onError: (err: Error) => pushToast(err.message || 'Could not save the decision', 'error'),
      },
    )
  }

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  if (requests.isLoading || students.isLoading) return <Loading text="Loading requests…" />
  if (requests.isError) {
    return (
      <Card title="Requests">
        <p className="text-red-700">{(requests.error as Error)?.message || 'Could not load requests.'}</p>
        <Btn variant="ghost" onClick={() => requests.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Requests"
        sub="Student forms from the portal — course add/drop (§3.8), excused absence (§3.7), grade appeals and extensions (§3.15), transcripts (§3.5). Due dates run in business days; overdue rows are highlighted."
        actions={<>
          <span className="text-xs text-slate-500 self-center">{openCount} open · {overdueCount} overdue</span>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
        </>}
      />

      {!mayDecide && (
        <Card>
          <p className="text-xs text-slate-500">
            Your role can view requests. The registrar or super admin records decisions.
          </p>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(0) }} className="max-w-[200px]" aria-label="Filter by type">
            <option value="all">All request types</option>
            <option value="add_drop">Course add/drop</option>
            <option value="excused_absence">Excused absence</option>
            <option value="appeal">Grade appeal</option>
            <option value="extension">Assignment extension</option>
            <option value="transcript">Official transcript</option>
          </Select>
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} className="max-w-[180px]" aria-label="Filter by status">
            <option value="open">Open only</option>
            <option value="all">All statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under review</option>
            <option value="approved">Approved</option>
            <option value="denied">Denied</option>
            <option value="withdrawn">Withdrawn</option>
          </Select>
          <Input placeholder="Search subject or student…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} className="max-w-[240px]" />
          <span className="text-xs text-slate-500">{rows.length} of {(requests.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card title="Requests">
        {!rows.length && (
          <Empty text={(requests.data ?? []).length ? 'No requests match your filters.' : 'No student requests yet — students file them from the portal.'} />
        )}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('student')}>Student{sortIndicator('student')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('type')}>Type{sortIndicator('type')}</th>
                  <th className="py-2 pr-3">Subject</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('submitted')}>Submitted{sortIndicator('submitted')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('due')}>Due{sortIndicator('due')}</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const overdue = isOverdue(r)
                  const left = daysLeft(r)
                  const decided = ['approved', 'denied', 'withdrawn'].includes(r.status)
                  return (
                    <tr key={r.id} className={`border-b border-slate-100 align-top ${overdue ? 'bg-red-50/60' : ''}`}>
                      <td className="py-2 pr-3">
                        <p className="font-medium text-[var(--ink)]">{studentName(r.studentId)}</p>
                      </td>
                      <td className="py-2 pr-3 text-[var(--muted)] whitespace-nowrap">{requestLabel(r.type)}</td>
                      <td className="py-2 pr-3">
                        <p className="text-slate-800">{r.subject}</p>
                        <button
                          className="text-xs text-[#0b2a4a] underline"
                          onClick={() => setOpen(open === r.id ? null : r.id)}
                        >
                          {open === r.id ? 'Hide details' : 'Details'}
                        </button>
                      </td>
                      <td className="py-2 pr-3 text-[var(--muted)] whitespace-nowrap">{fmtDateTime(r.submittedAt)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <span className={overdue ? 'text-red-700 font-medium' : 'text-[var(--muted)]'}>
                          {fmtDateTime(dueAt(r.type, r.submittedAt))}
                        </span>
                        {!decided && (
                          <span className={`block text-[11px] ${overdue ? 'text-red-600' : 'text-slate-400'}`}>
                            {overdue ? `${Math.abs(left)}d overdue` : `${left}d left`}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge tone={(statusTone[r.status] ?? 'slate') as string}>{statusLabel(r.status)}</Badge>
                        {r.decidedAt && <span className="block text-[11px] text-slate-400">{fmtDate(r.decidedAt)}</span>}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {mayDecide && !decided && (
                          <Btn variant="gold" onClick={() => { setDeciding(r); setDecision({ status: 'approved', notes: '' }) }}>
                            Decide
                          </Btn>
                        )}
                        {decided && r.decisionNotes && (
                          <Btn variant="ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>Decision</Btn>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Expanded detail */}
        {open && (() => {
          const r = (requests.data ?? []).find((x) => x.id === open)
          if (!r) return null
          return (
            <div className="mt-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-4 text-xs space-y-2">
              <p><span className="text-slate-500">Request:</span> {requestLabel(r.type)} — {r.subject}</p>
              <p><span className="text-slate-500">From:</span> {studentName(r.studentId)} · filed {fmtDateTime(r.submittedAt)}</p>
              <p><span className="text-slate-500">Decision due:</span> {fmtDateTime(dueAt(r.type, r.submittedAt))} ({r.type === 'appeal' ? '15 business days, §3.15' : r.type === 'extension' ? '10 business days, §3.15' : r.type === 'transcript' ? '5–7 business days, §3.15' : 'see policy'})</p>
              <p className="whitespace-pre-wrap"><span className="text-slate-500">Details:</span> {r.details || '—'}</p>
              {r.decisionNotes && (
                <p className="whitespace-pre-wrap text-slate-800">
                  <span className="text-slate-500">Decision ({statusLabel(r.status)}{r.decidedAt ? `, ${fmtDateTime(r.decidedAt)}` : ''}):</span> {r.decisionNotes}
                </p>
              )}
            </div>
          )
        })()}

        {rows.length > 0 && (
          <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
            <span>{safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, rows.length)} of {rows.length}</span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>

      <Card title="Deadlines at a glance (§3.15 / §3.7 / §3.8)">
        <ul className="text-xs text-[var(--muted)] list-disc pl-4 space-y-1">
          <li>Grade appeal: student files within 30 days of grade posting; Dean issues a written decision within 15 business days; Provost appeal within 10 business days.</li>
          <li>Assignment extension: Dean decides within 10 business days; maximum 4 weeks undergraduate / 8 weeks graduate.</li>
          <li>Excused absence: permission requested before the absence; denial may be appealed to the Dean within 48 hours.</li>
          <li>Course add/drop: additions only in the first 7 calendar days with instructor + Dean written approval; drop refunds follow the §3.8 tiers.</li>
          <li>Transcript: ₦5,000 per copy, 5–7 business days; withheld while a balance hold is active (§3.5).</li>
        </ul>
      </Card>

      {deciding && (
        <Modal title={`Decide — ${requestLabel(deciding.type)}`} onClose={() => setDeciding(null)}>
          <p className="text-xs text-[var(--muted)]">
            {studentName(deciding.studentId)} · “{deciding.subject}” · filed {fmtDateTime(deciding.submittedAt)}
          </p>
          <p className="text-xs text-slate-500 whitespace-pre-wrap">{deciding.details}</p>
          <Field label="Decision">
            <Select value={decision.status} onChange={(e) => setDecision({ ...decision, status: e.target.value as typeof decision.status })}>
              <option value="under_review">Under review (keep open)</option>
              <option value="approved">Approve</option>
              <option value="denied">Deny</option>
            </Select>
          </Field>
          <Field label="Decision note (required to approve or deny)">
            <Textarea rows={3} value={decision.notes} onChange={(e) => setDecision({ ...decision, notes: e.target.value })}
              placeholder="e.g. Approved — dropped within the first 7 days, 20% refund applies (§3.8)." />
          </Field>
          <div className="flex gap-2 justify-end pt-2">
            <Btn variant="ghost" onClick={() => setDeciding(null)}>Cancel</Btn>
            <Btn onClick={submitDecision} disabled={decide.isPending}>
              {decide.isPending ? 'Saving…' : 'Record decision'}
            </Btn>
          </div>
          <p className="text-xs text-slate-500">
            The decision is written to the request and shows in the student’s portal immediately; the audit log records who decided it.
          </p>
        </Modal>
      )}
    </div>
  )
}
