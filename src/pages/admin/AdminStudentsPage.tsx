import { Fragment, useMemo, useState } from 'react'
import { useGrades, useStudents, useUpdateStudent } from '../../lib/admin/hooks'
import type { StudentRow } from '../../lib/admin/store'
import { computeTotal, letterAndPoints } from '../../lib/logic'
import { Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, StatusBadge, downloadCsv, fmtDate } from './adminUi'

const levels = ['Certificate', 'Diploma', 'Bachelor', 'Master', 'Doctoral', 'Professional']
const statuses: StudentRow['status'][] = ['active', 'interrupted', 'graduated', 'withdrawn']

export function AdminStudentsPage() {
  const students = useStudents()
  const grades = useGrades()
  const update = useUpdateStudent()
  const [q, setQ] = useState('')
  const [levelFilter, setLevelFilter] = useState('all')
  const [editing, setEditing] = useState<StudentRow | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', email: '', programme: '', level: 'Bachelor', status: 'active' as StudentRow['status'] })

  const rows = useMemo(() => {
    const all = students.data ?? []
    const needle = q.trim().toLowerCase()
    return all.filter(s => {
      if (levelFilter !== 'all' && s.level !== levelFilter) return false
      if (!needle) return true
      return [s.id, s.name, s.email, s.programme].some(v => String(v || '').toLowerCase().includes(needle))
    })
  }, [students.data, q, levelFilter])

  const exportCsv = () => downloadCsv('cctsrc-students.csv', [
    ['Student ID', 'Name', 'Email', 'Programme', 'Level', 'Status', 'Admitted'],
    ...rows.map(s => [s.id, s.name, s.email, s.programme, s.level, s.status, s.admittedAt]),
  ])

  const startEdit = (s: StudentRow) => {
    setForm({ name: s.name, email: s.email, programme: s.programme, level: s.level, status: s.status })
    setEditing(s)
  }

  const save = () => {
    if (!editing) return
    update.mutate(
      { id: editing.id, patch: { name: form.name, email: form.email, programme: form.programme, level: form.level, status: form.status } },
      { onSuccess: () => setEditing(null) },
    )
  }

  const gradesFor = (id: string) => (grades.data ?? []).filter(g => g.studentId === id)

  return (
    <div className="space-y-4">
      <PageTitle
        title="Students"
        sub="Enrolled students with their programme, level and academic status. Expand a row to see recorded grades."
        actions={<Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>}
      />

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search ID, name, email…" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
          <Select value={levelFilter} onChange={e => setLevelFilter(e.target.value)} className="max-w-[180px]" aria-label="Filter by level">
            <option value="all">All levels</option>
            {levels.map(l => <option key={l} value={l}>{l}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {(students.data ?? []).length} shown</span>
        </div>
      </Card>

      {update.isError && <p className="text-xs text-red-600">Update failed.</p>}

      <Card title="All students">
        {students.isLoading && <Loading />}
        {!students.isLoading && !rows.length && <Empty text="No students yet. Admitting an application creates the first student record." />}
        {!!rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Student ID</th>
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 pr-3 font-medium">Programme</th>
                  <th className="py-2 pr-3 font-medium">Level</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Admitted</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(s => (
                  <Fragment key={s.id}>
                    <tr className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{s.id}</td>
                      <td className="py-2 pr-3">
                        <p className="font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.email}</p>
                        {s.sourceRef && <p className="text-xs text-slate-400">from {s.sourceRef}</p>}
                      </td>
                      <td className="py-2 pr-3 text-slate-700">{s.programme}</td>
                      <td className="py-2 pr-3">{s.level}</td>
                      <td className="py-2 pr-3"><StatusBadge status={s.status} /></td>
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{fmtDate(s.admittedAt)}</td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <Btn variant="ghost" onClick={() => setOpen(open === s.id ? null : s.id)} className="mr-2">
                          {open === s.id ? 'Hide grades' : 'Grades'}
                        </Btn>
                        <Btn variant="ghost" onClick={() => startEdit(s)}>Edit</Btn>
                      </td>
                    </tr>
                    {open === s.id && (
                      <tr className="border-b border-slate-100 bg-slate-50/60">
                        <td colSpan={7} className="py-3 px-2">
                          {gradesFor(s.id).length ? (
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-left text-slate-500 border-b border-slate-200">
                                  <th className="py-1 pr-3 font-medium">Session</th>
                                  <th className="py-1 pr-3 font-medium">Unit</th>
                                  <th className="py-1 pr-3 font-medium text-right">CA</th>
                                  <th className="py-1 pr-3 font-medium text-right">Exam</th>
                                  <th className="py-1 pr-3 font-medium text-right">Total</th>
                                  <th className="py-1 pr-3 font-medium">Grade</th>
                                  <th className="py-1 font-medium">State</th>
                                </tr>
                              </thead>
                              <tbody>
                                {gradesFor(s.id).map(g => {
                                  const total = computeTotal(g.ca, g.exam)
                                  const { letter, points } = letterAndPoints(total)
                                  return (
                                    <tr key={g.id} className="border-b border-slate-100">
                                      <td className="py-1 pr-3 text-slate-600 whitespace-nowrap">{g.session}</td>
                                      <td className="py-1 pr-3">{g.unitCode} — {g.unitTitle} ({g.units} cr)</td>
                                      <td className="py-1 pr-3 text-right">{g.ca}</td>
                                      <td className="py-1 pr-3 text-right">{g.exam}</td>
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

      {editing && (
        <Modal title={`Edit student — ${editing.id}`} onClose={() => setEditing(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Full name"><Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></Field>
            <div className="sm:col-span-2">
              <Field label="Programme"><Input value={form.programme} onChange={e => setForm({ ...form, programme: e.target.value })} /></Field>
            </div>
            <Field label="Level">
              <Select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })}>
                {levels.map(l => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as StudentRow['status'] })}>
                {statuses.map(s => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={save} disabled={update.isPending}>{update.isPending ? 'Saving…' : 'Save changes'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
