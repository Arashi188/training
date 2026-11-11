import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdmitApplication, useApplications, useUpdateApplicationStatus } from '../../lib/admin/hooks'
import { APPLICATION_STATUSES, type ApplicationRow } from '../../lib/admin/store'
import type { ApplicationStatus } from '../../lib/api/admin'
import { waLink } from '../../config/brand'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, StatusBadge, downloadCsv, fmtDate } from './adminUi'

export function AdminApplicationsPage() {
  const apps = useApplications()
  const updateStatus = useUpdateApplicationStatus()
  const admit = useAdmitApplication()
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const [note, setNote] = useState('')

  const rows = useMemo(() => {
    const all = apps.data ?? []
    const needle = q.trim().toLowerCase()
    return all.filter(a => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false
      if (!needle) return true
      return [a.ref, a.name, a.email, a.programmeLevel, a.specialization]
        .some(v => String(v || '').toLowerCase().includes(needle))
    })
  }, [apps.data, q, statusFilter])

  const exportCsv = () => downloadCsv('cctsrc-applications.csv', [
    ['Reference', 'Name', 'Email', 'Phone', 'Level', 'Specialization', 'Mode', 'Status', 'Submitted'],
    ...rows.map(a => [a.ref, a.name, a.email, a.phone, a.programmeLevel, a.specialization, a.mode, a.status, a.submittedAt]),
  ])

  const changeStatus = (ref: string, status: ApplicationStatus) =>
    updateStatus.mutate({ ref, status, note: note.trim() || undefined })

  const doAdmit = (a: ApplicationRow) => {
    if (window.confirm(`Admit ${a.name} (${a.ref})? This creates a student record with a generated student ID.`)) {
      admit.mutate(a.ref)
    }
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Applications"
        sub="Review applications, move them through the admissions workflow (Received → Under review → Interview → Admitted), and export for the admissions office."
        actions={<>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
          <Link to="/admissions/apply"><Btn variant="ghost">Open apply form</Btn></Link>
        </>}
      />

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search name, email, reference…" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
          <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="max-w-[200px]" aria-label="Filter by status">
            <option value="all">All statuses</option>
            {APPLICATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {(apps.data ?? []).length} shown</span>
        </div>
      </Card>

      {(updateStatus.isError || admit.isError) && <p className="text-xs text-red-600">{(updateStatus.error || admit.error) instanceof Error ? (updateStatus.error || admit.error)!.message : 'Update failed.'}</p>}

      <Card title="All applications">
        {apps.isLoading && <Loading />}
        {!apps.isLoading && !rows.length && (
          <Empty text="No applications yet. Submissions from the public apply form appear here instantly." />
        )}
        {!!rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Ref</th>
                  <th className="py-2 pr-3 font-medium">Applicant</th>
                  <th className="py-2 pr-3 font-medium">Programme</th>
                  <th className="py-2 pr-3 font-medium">Submitted</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium text-right">Admit</th>
                  <th className="py-2 font-medium text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(a => (
                  <Fragment key={a.ref}>
                    <tr className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{a.ref}</td>
                      <td className="py-2 pr-3">
                        <p className="font-medium text-slate-900">{a.name}</p>
                        <p className="text-xs text-slate-500">{a.email}</p>
                      </td>
                      <td className="py-2 pr-3 text-slate-700">
                        {a.programmeLevel}{a.specialization ? ` · ${a.specialization}` : ''}
                        <span className="block text-xs text-slate-500">{a.mode}</span>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{fmtDate(a.submittedAt)}</td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-col gap-1 items-start">
                          <StatusBadge status={a.status} />
                          <Select
                            value={a.status}
                            onChange={e => changeStatus(a.ref, e.target.value as ApplicationStatus)}
                            className="h-7 text-xs w-[150px]"
                            aria-label={`Status for ${a.ref}`}
                          >
                            {APPLICATION_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                          </Select>
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-right">
                        {!['Admitted', 'Offer accepted', 'Denied'].includes(a.status) ? (
                          <Btn variant="gold" onClick={() => doAdmit(a)} disabled={admit.isPending}>Admit</Btn>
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
                      <tr className="border-b border-slate-100 bg-slate-50/60">
                        <td colSpan={7} className="py-3 px-2">
                          <div className="grid md:grid-cols-3 gap-4">
                            <div className="md:col-span-2 space-y-2">
                              <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
                                <p><span className="text-slate-500">Phone:</span> {a.phone || '—'}</p>
                                <p><span className="text-slate-500">Location:</span> {a.location || '—'}</p>
                                <p><span className="text-slate-500">Education:</span> {a.education || '—'}</p>
                                <p><span className="text-slate-500">Acknowledged Official Notice:</span> {a.acknowledged ? 'Yes' : 'No'}</p>
                              </div>
                              {a.background && <p className="text-xs"><span className="text-slate-500">Background:</span> {a.background}</p>}
                              {a.faith && <p className="text-xs"><span className="text-slate-500">Faith tradition:</span> {a.faith}</p>}
                              {a.docs?.length > 0 && (
                                <p className="text-xs"><span className="text-slate-500">Documents:</span> {a.docs.join(', ')}</p>
                              )}
                              <div className="flex flex-wrap gap-3 pt-1">
                                <a className="text-xs text-indigo-700 underline" href={`mailto:${a.email}?subject=${encodeURIComponent(`CCTSRC application ${a.ref}`)}`}>Email applicant</a>
                                <a className="text-xs text-indigo-700 underline" target="_blank" rel="noreferrer"
                                   href={waLink(a.phone || undefined, `Hello ${a.name}, regarding your CCTSRC application ${a.ref}…`)}>WhatsApp</a>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Field label="Note for this status change (optional)">
                                <Input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Interview scheduled for Friday" />
                              </Field>
                              <p className="text-xs text-slate-500">Use the status dropdown on the row to move this application. Notes are appended to the audit log.</p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Workflow reference">
        <div className="flex flex-wrap gap-2">
          {APPLICATION_STATUSES.map(s => <Badge key={s}>{s}</Badge>)}
        </div>
        <p className="text-xs text-slate-500">
          Applications are valid for one year. Admitting creates a student record with a generated ID (CCT/YYYY/NNNN) and marks the application “Admitted”.
        </p>
      </Card>
    </div>
  )
}
