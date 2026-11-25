import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  useAdmitApplication, useApplications, useChecklist, useSetChecklist, useUpdateApplicationStatus,
} from '../../lib/admin/hooks'
import { APPLICATION_STATUSES, type ApplicationRow } from '../../lib/admin/store'
import { documentUrls, type ApplicationStatus } from '../../lib/api/admin'
import {
  CLASSIFICATION_INFO, isExpired, validUntil, type AdmissionClassification,
} from '../../lib/admissions'
import { waLink } from '../../config/brand'
import { useLmsStore } from '../../store/useLmsStore'
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, StatusBadge,
  Textarea, downloadCsv, fmtDate,
} from './adminUi'

type SortKey = 'ref' | 'name' | 'submitted' | 'status'
const PAGE_SIZE = 10

/** Statuses that are terminal — no Admit action offered. */
const CLOSED = ['Admitted', 'Offer accepted', 'Not admitted', 'Denied']
const CLASSIFICATIONS: AdmissionClassification[] = ['unconditional', 'provisional', 'conditional']

/** Uploaded documents — signed URLs under Supabase, plain names locally. */
function DocList({ paths }: { paths: string[] }) {
  const [docs, setDocs] = useState<{ name: string; url: string | null }[]>(
    paths.map((p) => ({ name: p, url: null })),
  )
  useEffect(() => {
    let alive = true
    documentUrls(paths)
      .then((list) => { if (alive) setDocs(list) })
      .catch(() => { /* keep plain names */ })
    return () => { alive = false }
  }, [paths])
  return (
    <p className="text-xs">
      <span className="text-slate-500">Documents: </span>
      {docs.map((d, i) => (
        <Fragment key={d.name + i}>
          {i > 0 && ', '}
          {d.url ? (
            <a className="text-[var(--accent-text)] underline" href={d.url} target="_blank" rel="noreferrer">{d.name}</a>
          ) : (
            <span>{d.name}</span>
          )}
        </Fragment>
      ))}
    </p>
  )
}

/** §2.1 checklist for one application (ticks persist per level). */
function Checklist({ app }: { app: ApplicationRow }) {
  const items = useChecklist(app, true)
  const toggle = useSetChecklist(app)
  const pushToast = useLmsStore((s) => s.pushToast)
  if (items.isLoading) return <p className="text-xs text-slate-500">Loading §2.1 checklist…</p>
  const list = items.data ?? []
  const done = list.filter((i) => i.done).length
  return (
    <div>
      <p className="text-xs font-medium text-[var(--muted)] mb-1">
        §2.1 requirements ({done}/{list.length} satisfied)
      </p>
      <ul className="space-y-1">
        {list.map((item) => (
          <li key={item.key} className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-[var(--border)] accent-[#0b2a4a]"
              checked={item.done}
              aria-label={item.label}
              onChange={(e) => toggle.mutate(
                { item, done: e.target.checked },
                {
                  onSuccess: () => pushToast(`${item.label}: ${e.target.checked ? 'satisfied' : 'cleared'}`, 'success'),
                  onError: (err: Error) => pushToast(err.message || 'Could not update the checklist', 'error'),
                },
              )}
            />
            <span className={item.done ? 'text-slate-500 line-through' : 'text-[var(--muted)]'}>{item.label}</span>
          </li>
        ))}
      </ul>
      {toggle.isError && <p className="text-xs text-red-600 mt-1">Could not save the tick — try again.</p>}
    </div>
  )
}

export function AdminApplicationsPage() {
  const apps = useApplications()
  const updateStatus = useUpdateApplicationStatus()
  const admit = useAdmitApplication()
  const pushToast = useLmsStore((s) => s.pushToast)

  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'submitted', dir: 'desc' })
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [admitFor, setAdmitFor] = useState<ApplicationRow | null>(null)
  const [admitForm, setAdmitForm] = useState<{ classification: AdmissionClassification; notes: string }>({
    classification: 'unconditional', notes: '',
  })
  const [claimInfo, setClaimInfo] = useState<{ ref: string; name: string; email: string; phone?: string; studentId: string; claimCode: string; expiresAt?: string | null } | null>(null)

  const rows = useMemo(() => {
    const all = apps.data ?? []
    const needle = q.trim().toLowerCase()
    const filtered = all.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false
      if (!needle) return true
      return [a.ref, a.name, a.email, a.programmeLevel, a.specialization]
        .some((v) => String(v || '').toLowerCase().includes(needle))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const va = sort.key === 'submitted' ? a.submittedAt : a[sort.key]
      const vb = sort.key === 'submitted' ? b.submittedAt : b[sort.key]
      return String(va).localeCompare(String(vb)) * dir
    })
  }, [apps.data, q, statusFilter, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const exportCsv = () => downloadCsv('cctsrc-applications.csv', [
    ['Reference', 'Name', 'Email', 'Phone', 'Level', 'Specialization', 'Mode', 'Status', 'Classification', 'Valid until', 'Denied until', 'Submitted'],
    ...rows.map((a) => [
      a.ref, a.name, a.email, a.phone, a.programmeLevel, a.specialization, a.mode, a.status,
      a.classification ?? '', a.validUntil ?? validUntil(a.submittedAt) ?? '', a.deniedUntil ?? '', a.submittedAt,
    ]),
  ])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  const changeStatus = (a: ApplicationRow, status: ApplicationStatus) => {
    if (status === a.status) return
    // Admitting creates a student record — always go through the modal (§2.2).
    if (status === 'Admitted') { openAdmit(a); return }
    const message = status === 'Denied'
      ? `Deny ${a.name} (${a.ref})? Per §2.2 the applicant may reapply after one year and the application fee is not refunded.`
      : `Move ${a.ref} from “${a.status}” to “${status}”?`
    if (!window.confirm(message)) return
    updateStatus.mutate(
      { ref: a.ref, status, note: note.trim() || undefined },
      {
        onSuccess: () => pushToast(`${a.ref} → ${status}`, 'success'),
        onError: (err: Error) => pushToast(err.message || 'Status change failed', 'error'),
      },
    )
  }

  const openAdmit = (a: ApplicationRow) => {
    setAdmitForm({ classification: a.classification && a.classification !== 'denied' ? a.classification : 'unconditional', notes: a.classificationNotes ?? '' })
    setAdmitFor(a)
  }

  const doAdmit = () => {
    if (!admitFor) return
    admit.mutate(
      { ref: admitFor.ref, opts: { classification: admitForm.classification, notes: admitForm.notes.trim() || undefined } },
      {
        onSuccess: (student: any) => {
          setAdmitFor(null)
          const sid = student.code ?? student.id
          if (student.claimCode) {
            setClaimInfo({
              ref: admitFor.ref, name: admitFor.name, email: admitFor.email, phone: admitFor.phone,
              studentId: sid, claimCode: String(student.claimCode), expiresAt: student.claimExpiresAt ?? null,
            })
          }
          pushToast(`${admitFor.name} admitted — student ID ${sid}${student.claimCode ? ' (claim code generated)' : ''}`, 'success')
        },
        onError: (err: Error) => pushToast(err.message || 'Could not admit this application', 'error'),
      },
    )
  }

  if (apps.isLoading) return <Loading text="Loading applications…" />
  if (apps.isError) {
    return (
      <Card title="Applications">
        <p className="text-red-700">{(apps.error as Error)?.message || 'Could not load applications.'}</p>
        <Btn variant="ghost" onClick={() => apps.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Applications"
        sub="Review applications, tick off §2.1 requirements, move them through the admissions workflow, and admit successful applicants (§2.2 classification)."
        actions={<>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
          <Link to="/admissions/apply"><Btn variant="ghost">Open apply form</Btn></Link>
        </>}
      />

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search name, email, reference…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} className="max-w-xs" />
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} className="max-w-[200px]" aria-label="Filter by status">
            <option value="all">All statuses</option>
            {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {(apps.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card title="All applications">
        {!rows.length && (
          <Empty text={(apps.data ?? []).length ? 'No applications match your search.' : 'No applications yet. Submissions from the public apply form appear here instantly.'} />
        )}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('ref')}>Ref{sortIndicator('ref')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('name')}>Applicant{sortIndicator('name')}</th>
                  <th className="py-2 pr-3">Programme</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('submitted')}>Submitted{sortIndicator('submitted')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('status')}>Status{sortIndicator('status')}</th>
                  <th className="py-2 pr-3 text-right">Admit</th>
                  <th className="py-2 font-medium text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((a) => {
                  const expiry = a.validUntil ?? validUntil(a.submittedAt)
                  const expired = isExpired(a.submittedAt)
                  const closed = CLOSED.includes(a.status)
                  return (
                    <Fragment key={a.ref}>
                      <tr className="border-b border-slate-100 align-top">
                        <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{a.ref}</td>
                        <td className="py-2 pr-3">
                          <p className="font-medium text-[var(--ink)]">{a.name}</p>
                          <p className="text-xs text-slate-500">{a.email}</p>
                        </td>
                        <td className="py-2 pr-3 text-[var(--muted)]">
                          {a.programmeLevel}{a.specialization ? ` · ${a.specialization}` : ''}
                          <span className="block text-xs text-slate-500">{a.mode}</span>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">
                          {fmtDate(a.submittedAt)}
                          {expired && !closed && (
                            <span className="block text-xs text-red-600">Expired {fmtDate(expiry ?? undefined)}</span>
                          )}
                        </td>
                        <td className="py-2 pr-3">
                          <div className="flex flex-col gap-1 items-start">
                            <StatusBadge status={a.status} />
                            {a.classification && (
                              <Badge tone={a.classification === 'denied' ? 'red' : a.classification === 'unconditional' ? 'green' : 'gold'}>
                                {CLASSIFICATION_INFO[a.classification].label}
                              </Badge>
                            )}
                            <Select
                              value={a.status}
                              onChange={(e) => changeStatus(a, e.target.value as ApplicationStatus)}
                              className="h-7 text-xs w-[160px]"
                              aria-label={`Status for ${a.ref}`}
                            >
                              {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </Select>
                          </div>
                        </td>
                        <td className="py-2 pr-3 text-right">
                          {!closed ? (
                            <div className="flex flex-col gap-1 items-end">
                              <Btn variant="gold" onClick={() => openAdmit(a)} disabled={admit.isPending}>Admit</Btn>
                              {expired && <span className="text-[11px] text-red-600 max-w-[130px]">Expired — deny or ask the applicant to reapply</span>}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          <Btn variant="ghost" onClick={() => setOpen(open === a.ref ? null : a.ref)}>
                            {open === a.ref ? 'Hide' : 'View'}
                          </Btn>
                        </td>
                      </tr>
                      {open === a.ref && (
                        <tr className="border-b border-slate-100 bg-[var(--surface-2)]/60">
                          <td colSpan={7} className="py-3 px-2">
                            <div className="grid md:grid-cols-3 gap-4">
                              <div className="space-y-2">
                                <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                                  <p><span className="text-slate-500">Phone:</span> {a.phone || '—'}</p>
                                  <p><span className="text-slate-500">Location:</span> {a.location || '—'}</p>
                                  <p><span className="text-slate-500">Education:</span> {a.education || '—'}</p>
                                  <p><span className="text-slate-500">Official Notice acknowledged:</span> {a.acknowledged ? 'Yes' : 'No'}</p>
                                  <p><span className="text-slate-500">Valid until:</span> {fmtDate(expiry ?? undefined)}</p>
                                  {a.deniedUntil && <p><span className="text-slate-500">May reapply after:</span> {fmtDate(a.deniedUntil)}</p>}
                                </div>
                                {a.background && <p className="text-xs"><span className="text-slate-500">Background:</span> {a.background}</p>}
                                {a.faith && <p className="text-xs"><span className="text-slate-500">Faith tradition:</span> {a.faith}</p>}
                                {!!a.docs?.length && <DocList paths={a.docs} />}
                                <div className="flex flex-wrap gap-3 pt-1">
                                  <a className="text-xs text-[var(--accent-text)] underline" href={`mailto:${a.email}?subject=${encodeURIComponent(`CCTSRC application ${a.ref}`)}`}>Email applicant</a>
                                  <a className="text-xs text-[var(--accent-text)] underline" target="_blank" rel="noreferrer"
                                     href={waLink(a.phone || undefined, `Hello ${a.name}, regarding your CCTSRC application ${a.ref}…`)}>WhatsApp</a>
                                </div>
                              </div>
                              <div className="space-y-3">
                                <Checklist app={a} />
                              </div>
                              <div className="space-y-2">
                                <Field label="Note for this status change (optional)">
                                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Interview scheduled for Friday" />
                                </Field>
                                <p className="text-xs text-slate-500">
                                  Use the status dropdown on the row to move this application. Notes are appended to the audit log.
                                </p>
                                {!CLOSED.includes(a.status) && (
                                  <Btn variant="danger" onClick={() => changeStatus(a, 'Denied')}>Deny application</Btn>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 && (
          <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
            <span>
              {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, rows.length)} of {rows.length}
            </span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>

      {admitFor && (
        <Modal title={`Admit ${admitFor.name} (${admitFor.ref})`} onClose={() => setAdmitFor(null)}>
          <p className="text-xs text-[var(--muted)]">
            Choose the §2.2 classification. This creates a student record with a generated student ID and marks the application “Admitted”.
          </p>
          <Field label="Classification of admission (§2.2)">
            <Select
              value={admitForm.classification}
              onChange={(e) => setAdmitForm({ ...admitForm, classification: e.target.value as AdmissionClassification })}
            >
              {CLASSIFICATIONS.map((c) => <option key={c} value={c}>{CLASSIFICATION_INFO[c].label}</option>)}
            </Select>
          </Field>
          <p className="text-xs bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-2">
            {CLASSIFICATION_INFO[admitForm.classification].condition}
          </p>
          {admitForm.classification === 'provisional' && (
            <p className="text-xs text-amber-700">Record: limited course load — maximum 9 credits in the first semester until the missing requirement is satisfied.</p>
          )}
          {admitForm.classification === 'conditional' && (
            <p className="text-xs text-amber-700">Record: student must maintain a minimum GPA of 2.5 for the first year (remedial courses as required).</p>
          )}
          <Field label="Notes (optional)">
            <Textarea
              value={admitForm.notes}
              onChange={(e) => setAdmitForm({ ...admitForm, notes: e.target.value })}
              placeholder="e.g. Outstanding transcript expected before registration closes"
            />
          </Field>
          <div className="flex gap-2 justify-end pt-2">
            <Btn variant="ghost" onClick={() => setAdmitFor(null)}>Cancel</Btn>
            <Btn variant="gold" onClick={doAdmit} disabled={admit.isPending}>
              {admit.isPending ? 'Admitting…' : 'Admit & create student'}
            </Btn>
          </div>
        </Modal>
      )}

      {claimInfo && (
        <Modal title={`Student record created — ${claimInfo.studentId}`} onClose={() => setClaimInfo(null)}>
          <p className="text-xs text-[var(--muted)]">Share this one-time claim code with the admitted learner so they can link their portal account. It is shown once.</p>
          <div className="bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-3 text-sm space-y-1">
            <p><span className="text-slate-500">Student ID:</span> <span className="font-mono font-semibold">{claimInfo.studentId}</span></p>
            <p><span className="text-slate-500">Claim code:</span> <span className="font-mono font-semibold tracking-wide">{claimInfo.claimCode}</span></p>
            {claimInfo.expiresAt && <p className="text-xs text-slate-500">Expires: {fmtDate(claimInfo.expiresAt)}</p>}
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <a className="text-xs text-[var(--accent-text)] underline" href={`mailto:${claimInfo.email}?subject=${encodeURIComponent('CCTSRC student record claim details')}&body=${encodeURIComponent(`Hello ${claimInfo.name},\n\nYour student record has been created.\nStudent ID: ${claimInfo.studentId}\nClaim code: ${claimInfo.claimCode}\n\nSign in to the portal and use "Link my student record" with these details.`)}`}>Email claim details</a>
            <a className="text-xs text-[var(--accent-text)] underline" target="_blank" rel="noreferrer" href={waLink(claimInfo.phone || undefined, `Hello ${claimInfo.name}, your CCTSRC student ID is ${claimInfo.studentId} and claim code is ${claimInfo.claimCode}. Sign in to the portal and use "Link my student record".`)}>WhatsApp</a>
          </div>
          <div className="flex justify-end pt-2"><Btn onClick={() => setClaimInfo(null)}>Done</Btn></div>
        </Modal>
      )}

      <Card title="Workflow reference">
        <div className="flex flex-wrap gap-2">
          {APPLICATION_STATUSES.map((s) => <Badge key={s}>{s}</Badge>)}
        </div>
        <p className="text-xs text-slate-500">
          Applications are valid for one year from submission. Admission is classified as unconditional, provisional
          (max 9 credits first semester), conditional (GPA 2.5 for the first year), or denied (reapply after one year,
          no refund). Admitting generates a student ID from the format in Settings.
        </p>
      </Card>
    </div>
  )
}
