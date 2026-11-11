import { useMemo, useState } from 'react'
import { useDeleteGrade, useGrades, usePublishGrades, useSaveGrade, useStudents } from '../../lib/admin/hooks'
import { gradeSessions } from '../../lib/api/admin'
import { computeGpa, computeTotal, letterAndPoints } from '../../lib/logic'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, downloadCsv } from './adminUi'

export function AdminAcademicsPage() {
  const students = useStudents()
  const [sessionFilter, setSessionFilter] = useState<string>(gradeSessions[0])
  const grades = useGrades(sessionFilter)
  const saveGrade = useSaveGrade()
  const publish = usePublishGrades()
  const removeGrade = useDeleteGrade()

  const blank = { studentId: '', session: gradeSessions[0] as string, unitCode: '', unitTitle: '', units: '3', ca: '30', exam: '70' }
  const [form, setForm] = useState(blank)

  const studentName = (id: string) => (students.data ?? []).find(s => s.id === id)?.name || id

  const preview = useMemo(() => {
    const total = computeTotal(Number(form.ca), Number(form.exam))
    const { letter, points } = letterAndPoints(total)
    return { total, letter, points }
  }, [form.ca, form.exam])

  const rows = grades.data ?? []
  const gpa = useMemo(() => computeGpa(rows.map(r => ({
    units: r.units,
    points: letterAndPoints(computeTotal(r.ca, r.exam)).points,
  }))), [rows])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.studentId || !form.unitCode.trim() || !form.unitTitle.trim()) return
    saveGrade.mutate({
      studentId: form.studentId,
      session: form.session,
      unitCode: form.unitCode.trim().toUpperCase(),
      unitTitle: form.unitTitle.trim(),
      units: Number(form.units) || 0,
      ca: Number(form.ca) || 0,
      exam: Number(form.exam) || 0,
      published: false,
    }, { onSuccess: () => setForm({ ...blank, session: form.session }) })
  }

  const exportCsv = () => downloadCsv('cctsrc-grades.csv', [
    ['Student', 'Session', 'Unit', 'Title', 'Units', 'CA', 'Exam', 'Total', 'Letter', 'Points', 'State'],
    ...rows.map(g => {
      const total = computeTotal(g.ca, g.exam)
      const { letter, points } = letterAndPoints(total)
      return [studentName(g.studentId), g.session, g.unitCode, g.unitTitle, g.units, g.ca, g.exam, total, letter, points, g.published ? 'Published' : 'Draft']
    }),
  ])

  const drafts = rows.filter(g => !g.published)

  return (
    <div className="space-y-4">
      <PageTitle
        title="Academics — grade entry"
        sub="Enter continuous assessment and examination scores per unit. Totals, letters and grade points follow the prospectus 4.0 scale (A ≥ 80, B ≥ 70, C ≥ 60, D ≥ 50, F below). Draft grades become visible to students when published."
        actions={<>
          <Select value={sessionFilter} onChange={e => setSessionFilter(e.target.value)} className="w-auto" aria-label="Session">
            {gradeSessions.map(s => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
        </>}
      />

      <Card title={`Record grades — ${sessionFilter}`}>
        <form onSubmit={submit} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Field label="Student">
            <Select value={form.studentId} onChange={e => setForm({ ...form, studentId: e.target.value })} required>
              <option value="">Select student…</option>
              {(students.data ?? []).map(s => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
            </Select>
          </Field>
          <Field label="Session">
            <Select value={form.session} onChange={e => setForm({ ...form, session: e.target.value })}>
              {gradeSessions.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Unit code">
            <Input value={form.unitCode} onChange={e => setForm({ ...form, unitCode: e.target.value })} placeholder="BTH 101" required />
          </Field>
          <Field label="Unit title">
            <Input value={form.unitTitle} onChange={e => setForm({ ...form, unitTitle: e.target.value })} placeholder="Introduction to Theology" required />
          </Field>
          <Field label="Credit units">
            <Input type="number" min={0} max={10} value={form.units} onChange={e => setForm({ ...form, units: e.target.value })} />
          </Field>
          <Field label="CA (out of 40)">
            <Input type="number" min={0} max={100} value={form.ca} onChange={e => setForm({ ...form, ca: e.target.value })} />
          </Field>
          <Field label="Exam (out of 60)">
            <Input type="number" min={0} max={100} value={form.exam} onChange={e => setForm({ ...form, exam: e.target.value })} />
          </Field>
          <div className="flex items-center gap-3">
            <div className="text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 whitespace-nowrap">
              <span className="text-slate-500 text-xs">Preview</span>{' '}
              <strong>{preview.total}</strong> → <strong>{preview.letter}</strong> ({preview.points}.0)
            </div>
            <Btn type="submit" disabled={saveGrade.isPending}>{saveGrade.isPending ? 'Saving…' : 'Add grade'}</Btn>
          </div>
        </form>
        {saveGrade.isError && <p className="text-xs text-red-600 mt-2">Could not save the grade. Check the inputs (CA and exam are 0–100).</p>}
        <p className="text-xs text-slate-500 mt-2">New grades are saved as drafts. Publish them below to release results to students.</p>
      </Card>

      <Card
        title={`Grades — ${sessionFilter}`}
        actions={
          <>
            <span className="text-xs text-slate-500 self-center">GPA of view: <strong>{gpa.toFixed(2)}</strong></span>
            <Btn
              variant="gold"
              disabled={!drafts.length || publish.isPending}
              onClick={() => publish.mutate({ ids: drafts.map(g => g.id), published: true })}
            >
              Publish all drafts ({drafts.length})
            </Btn>
          </>
        }
      >
        {grades.isLoading && <Loading />}
        {!grades.isLoading && !rows.length && <Empty text="No grades for this session yet — use the form above." />}
        {!!rows.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Student</th>
                  <th className="py-2 pr-3 font-medium">Unit</th>
                  <th className="py-2 pr-3 font-medium text-right">Units</th>
                  <th className="py-2 pr-3 font-medium text-right">CA</th>
                  <th className="py-2 pr-3 font-medium text-right">Exam</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 pr-3 font-medium">Grade</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(g => {
                  const total = computeTotal(g.ca, g.exam)
                  const { letter, points } = letterAndPoints(total)
                  return (
                    <tr key={g.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3">
                        <p className="font-medium text-slate-900">{studentName(g.studentId)}</p>
                        <p className="text-xs text-slate-500 font-mono">{g.studentId}</p>
                      </td>
                      <td className="py-2 pr-3">{g.unitCode} — {g.unitTitle}</td>
                      <td className="py-2 pr-3 text-right">{g.units}</td>
                      <td className="py-2 pr-3 text-right">{g.ca}</td>
                      <td className="py-2 pr-3 text-right">{g.exam}</td>
                      <td className="py-2 pr-3 text-right font-medium">{total}</td>
                      <td className="py-2 pr-3">{letter} <span className="text-xs text-slate-500">({points}.0)</span></td>
                      <td className="py-2 pr-3">{g.published ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}</td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <Btn
                          variant="ghost"
                          className="mr-2"
                          disabled={publish.isPending}
                          onClick={() => publish.mutate({ ids: [g.id], published: !g.published })}
                        >
                          {g.published ? 'Unpublish' : 'Publish'}
                        </Btn>
                        <Btn variant="danger" disabled={removeGrade.isPending} onClick={() => {
                          if (window.confirm(`Delete ${g.unitCode} for ${studentName(g.studentId)}?`)) removeGrade.mutate(g.id)
                        }}>Delete</Btn>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {(publish.isError || removeGrade.isError) && <p className="text-xs text-red-600 mt-2">Action failed.</p>}
      </Card>
    </div>
  )
}
