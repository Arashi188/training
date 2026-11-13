import { Fragment, useMemo, useState } from 'react'
import { useGrades, useStudents, useUpdateStudent } from '../../lib/admin/hooks'
import type { StudentRow } from '../../lib/admin/store'
import { computeTotal, letterAndPoints } from '../../lib/logic'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import {
  Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, StatusBadge,
  Textarea, downloadCsv, fmtDate, fmtDateTime,
} from './adminUi'

const levels = ['Certificate', 'Diploma', 'Bachelor', 'Master', 'Doctoral', 'Professional']
/** §3.4 academic statuses. */
const statuses: StudentRow['status'][] = ['active', 'interrupted', 'inactive', 'withdrawn', 'graduated', 'dismissed']
const tracks: NonNullable<StudentRow['track']>[] = ['residential', 'distance']
const studyModes: NonNullable<StudentRow['studyMode']>[] = ['full_time', 'part_time']

const STATUS_GUIDANCE: Record<StudentRow['status'], string> = {
  active: 'Enrolled and in good standing.',
  interrupted: '§3.4: approved leave of absence — 1 to 12 months, maximum 1 year. Reactivation needs a written request to the Dean at least 60 days before the intended return.',
  inactive: '§3.4: 13–36 months since last enrolment, maximum 3 years. Reactivation is not automatic — written Dean’s request, ≥60 days before return.',
  withdrawn: 'Student withdrew voluntarily. Readmission is by fresh application.',
  graduated: 'Completed all requirements for the award.',
  dismissed: 'Dismissed under the probation rules. Re-entry is by fresh application.',
}

type SortKey = 'name' | 'programme' | 'level' | 'status' | 'admitted'
const PAGE_SIZE = 10

export function AdminStudentsPage() {
  const students = useStudents()
  const grades = useGrades()
  const update = useUpdateStudent()
  const pushToast = useLmsStore((s) => s.pushToast)

  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const canEdit = canDo(normalizeRole(sessionRole), 'canEditStudentRecords')

  const [q, setQ] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' })
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<StudentRow | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '', email: '', programme: '', level: 'Bachelor',
    status: 'active' as StudentRow['status'], track: 'residential' as StudentRow['track'],
    studyMode: 'full_time' as StudentRow['studyMode'], advisor: '', statusNote: '',
  })

  const rows = useMemo(() => {
    const all = students.data ?? []
    const needle = q.trim().toLowerCase()
    const filtered = all.filter((s) => {
      if (levelFilter !== 'all' && s.level !== levelFilter) return false
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      if (!needle) return true
      return [s.id, s.code, s.name, s.email, s.programme, s.advisor]
        .some((v) => String(v || '').toLowerCase().includes(needle))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      const va = sort.key === 'admitted' ? a.admittedAt : a[sort.key]
      const vb = sort.key === 'admitted' ? b.admittedAt : b[sort.key]
      return String(va).localeCompare(String(vb)) * dir
    })
  }, [students.data, q, levelFilter, statusFilter, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const exportCsv = () => downloadCsv('cctsrc-students.csv', [
    ['Student ID', 'Name', 'Email', 'Programme', 'Level', 'Status', 'Track', 'Study mode', 'Advisor', 'Admitted'],
    ...rows.map((s) => [
      s.code ?? s.id, s.name, s.email, s.programme, s.level, s.status,
      s.track ?? '', s.studyMode ?? '', s.advisor ?? '', s.admittedAt,
    ]),
  ])

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  const startEdit = (s: StudentRow) => {
    setForm({
      name: s.name, email: s.email, programme: s.programme, level: s.level, status: s.status,
      track: s.track ?? 'residential', studyMode: s.studyMode ?? 'full_time',
      advisor: s.advisor ?? '', statusNote: '',
    })
    setEditing(s)
  }

  /** §3.4 — a note is mandatory for interrupted / inactive / reactivation. */
  const noteRequired = !!editing
    && ((form.status !== editing.status)
      && (form.status === 'interrupted' || form.status === 'inactive' || form.status === 'active'))

  const save = () => {
    if (!editing) return
    if (noteRequired && !form.statusNote.trim()) {
      pushToast('Add a note explaining this status change (§3.4 requires a written record)', 'error')
      return
    }
    const statusChanged = form.status !== editing.status
    const patch = {
      name: form.name, email: form.email, programme: form.programme, level: form.level,
      status: form.status, track: form.track, studyMode: form.studyMode, advisor: form.advisor,
      ...(statusChanged ? { statusNote: form.statusNote.trim() || undefined } : {}),
    }
    update.mutate(
      { id: editing.id, patch },
      {
        onSuccess: () => {
          setEditing(null)
          pushToast(`${form.name} updated${statusChanged ? ` — status ${form.status}` : ''}`, 'success')
        },
        onError: (err: Error) => pushToast(err.message || 'Could not save the student', 'error'),
      },
    )
  }

  const gradesFor = (id: string) => (grades.data ?? []).filter((g) => g.studentId === id)

  if (students.isLoading) return <Loading text="Loading students…" />
  if (students.isError) {
    return (
      <Card title="Students">
        <p className="text-red-700">{(students.error as Error)?.message || 'Could not load students.'}</p>
        <Btn variant="ghost" onClick={() => students.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Students"
        sub="Enrolled students with programme, track, advisor and §3.4 academic status history. Expand a row for grades and status timeline."
        actions={<Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>}
      />

      {!canEdit && (
        <Card>
          <p className="text-xs text-slate-600">
            Your role can view student records but not edit them. Contact the registrar or super admin for changes.
          </p>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search ID, name, email, advisor…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} className="max-w-xs" />
          <Select value={levelFilter} onChange={(e) => { setLevelFilter(e.target.value); setPage(0) }} className="max-w-[180px]" aria-label="Filter by level">
            <option value="all">All levels</option>
            {levels.map((l) => <option key={l} value={l}>{l}</option>)}
          </Select>
          <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} className="max-w-[180px]" aria-label="Filter by status">
            <option value="all">All statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {(students.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card title="All students">
        {!rows.length && (
          <Empty text={(students.data ?? []).length ? 'No students match your search.' : 'No students yet. Admitting an application creates the first student record.'} />
        )}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[880px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('name')}>Student{sortIndicator('name')}</th>
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('programme')}>Programme{sortIndicator('programme')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('level')}>Level{sortIndicator('level')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('status')}>Status{sortIndicator('status')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('admitted')}>Admitted{sortIndicator('admitted')}</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((s) => (
                  <Fragment key={s.id}>
                    <tr className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3">
                        <p className="font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.email}</p>
                        {s.sourceRef && <p className="text-xs text-slate-400">from {s.sourceRef}</p>}
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{s.code ?? s.id}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        {s.programme || '—'}
                        <span className="block text-xs text-slate-500">
                          {s.track === 'distance' ? 'Distance' : 'Residential'} · {s.studyMode === 'part_time' ? 'Part-time' : 'Full-time'}
                          {s.advisor ? ` · ${s.advisor}` : ''}
                        </span>
                      </td>
                      <td className="py-2 pr-3">{s.level}</td>
                      <td className="py-2 pr-3"><StatusBadge status={s.status} /></td>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{fmtDate(s.admittedAt)}</td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <Btn variant="ghost" onClick={() => setOpen(open === s.id ? null : s.id)} className="mr-2">
                          {open === s.id ? 'Hide' : 'Record'}
                        </Btn>
                        <Btn variant="ghost" onClick={() => startEdit(s)} disabled={!canEdit}>Edit</Btn>
                      </td>
                    </tr>
                    {open === s.id && (
                      <tr className="border-b border-slate-100 bg-slate-50/60">
                        <td colSpan={7} className="py-3 px-2 space-y-4">
                          <div className="grid md:grid-cols-2 gap-4">
                            <div>
                              <p className="text-xs font-medium text-slate-600 mb-1">Status history (§3.4)</p>
                              <ol className="space-y-2">
                                {(s.history ?? []).slice().reverse().map((h, i) => (
                                  <li key={`${h.at}-${i}`} className="text-xs border-l-2 border-slate-200 pl-2">
                                    <span className="font-medium text-slate-700">
                                      {h.from ? `${h.from} → ${h.to}` : h.to}
                                    </span>
                                    <span className="block text-slate-500">{fmtDateTime(h.at)}</span>
                                    {h.note && <span className="block text-slate-600">{h.note}</span>}
                                  </li>
                                ))}
                                {!s.history?.length && <li className="text-xs text-slate-500">No status changes recorded.</li>}
                              </ol>
                              <p className="text-xs text-slate-500 mt-2">{STATUS_GUIDANCE[s.status]}</p>
                            </div>
                            <div>
                              <p className="text-xs font-medium text-slate-600 mb-1">Recorded grades</p>
                              {gradesFor(s.id).length ? (
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left text-slate-500 border-b border-slate-200">
                                      <th className="py-1 pr-3 font-medium">Session</th>
                                      <th className="py-1 pr-3 font-medium">Unit</th>
                                      <th className="py-1 pr-3 font-medium text-right">Total</th>
                                      <th className="py-1 pr-3 font-medium">Grade</th>
                                      <th className="py-1 font-medium">State</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {gradesFor(s.id).map((g) => {
                                      const total = computeTotal(g.ca, g.exam)
                                      const { letter, points } = letterAndPoints(total)
                                      return (
                                        <tr key={g.id} className="border-b border-slate-100">
                                          <td className="py-1 pr-3 text-slate-600 whitespace-nowrap">{g.session}</td>
                                          <td className="py-1 pr-3">{g.unitCode} — {g.unitTitle} ({g.units} cr)</td>
                                          <td className="py-1 pr-3 text-right font-medium">{total}</td>
                                          <td className="py-1 pr-3">{letter} ({points}.0)</td>
                                          <td className="py-1">{g.published ? 'Published' : 'Draft'}</td>
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                </table>
                              ) : (
                                <p className="text-xs text-slate-500">No grades recorded yet — add them in Academics.</p>
                              )}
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

      {editing && (
        <Modal title={`Edit student — ${editing.code ?? editing.id}`} onClose={() => setEditing(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Full name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <div className="sm:col-span-2">
              <Field label="Programme"><Input value={form.programme} onChange={(e) => setForm({ ...form, programme: e.target.value })} /></Field>
            </div>
            <Field label="Level">
              <Select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {levels.map((l) => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Advisor">
              <Input value={form.advisor} onChange={(e) => setForm({ ...form, advisor: e.target.value })} placeholder="e.g. Dr. O. Adeyemi" />
            </Field>
            <Field label="Track">
              <Select value={form.track} onChange={(e) => setForm({ ...form, track: e.target.value as StudentRow['track'] })}>
                {tracks.map((t) => <option key={t} value={t}>{t === 'distance' ? 'Distance' : 'Residential'}</option>)}
              </Select>
            </Field>
            <Field label="Study mode">
              <Select value={form.studyMode} onChange={(e) => setForm({ ...form, studyMode: e.target.value as StudentRow['studyMode'] })}>
                {studyModes.map((m) => <option key={m} value={m}>{m === 'part_time' ? 'Part-time' : 'Full-time'}</option>)}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label={`Academic status (§3.4)${noteRequired ? ' — note required' : ''}`}>
                <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as StudentRow['status'] })}>
                  {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              <p className="text-xs text-slate-500 mt-1">{STATUS_GUIDANCE[form.status]}</p>
            </div>
            {noteRequired && (
              <div className="sm:col-span-2">
                <Field label="Note for this status change (required)">
                  <Textarea
                    value={form.statusNote}
                    onChange={(e) => setForm({ ...form, statusNote: e.target.value })}
                    placeholder={form.status === 'active'
                      ? 'e.g. Dean approved reactivation — written request received, return next semester'
                      : 'e.g. Approved leave of absence, expected back in September'}
                  />
                </Field>
              </div>
            )}
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={save} disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save changes'}</Btn>
          </div>
          <p className="text-xs text-slate-500">
            Changes are written to the audit log. Reactivation is never automatic — it follows a written request to the Dean (§3.4).
          </p>
        </Modal>
      )}
    </div>
  )
}
