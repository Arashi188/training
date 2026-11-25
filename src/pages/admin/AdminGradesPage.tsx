import { Fragment, useMemo, useState } from 'react'
import {
  useDeleteGrade, useGrades, usePublishGrades, useSaveGrade, useSessions, useStudents,
} from '../../lib/admin/hooks'
import { gradeSessions } from '../../lib/api/admin'
import {
  DEGREE_CLASSES, LETTERS, degreeClass, evaluateStudentFlags, gpaOf, incompleteOverdue, letterFor, pointsFor, retakeTreatment,
} from '../../lib/academics'
import { computeTotal } from '../../lib/logic'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, downloadCsv, fmtDate,
} from './adminUi'
import type { GradeRow } from '../../lib/admin/store'

type SortKey = 'student' | 'unit' | 'letter' | 'total'
const PAGE_SIZE = 15

const blank = (session: string) => ({
  studentId: '', session, unitCode: '', unitTitle: '', units: '3',
  ca: '', exam: '', letter: '',
})

export function AdminGradesPage() {
  const students = useStudents()
  const sessions = useSessions()
  const sessionOptions = useMemo(() => {
    const names = new Set<string>(gradeSessions as readonly string[])
    for (const s of sessions.data ?? []) names.add(s.name)
    return [...names]
  }, [sessions.data])

  const [sessionFilter, setSessionFilter] = useState<string>(sessionOptions[0] ?? gradeSessions[0])
  const grades = useGrades(sessionFilter)
  const allGrades = useGrades() // every session — CGPA spans all of them
  const save = useSaveGrade()
  const publish = usePublishGrades()
  const remove = useDeleteGrade()
  const pushToast = useLmsStore((s) => s.pushToast)

  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const canPublish = canDo(role, 'canPublishGrades')

  const [q, setQ] = useState('')
  const [studentFilter, setStudentFilter] = useState('all')
  const [stateFilter, setStateFilter] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'unit', dir: 'asc' })
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<(ReturnType<typeof blank> & { id?: string }) | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])

  const studentName = (id: string) => (students.data ?? []).find((s) => s.id === id)?.name || id
  const studentLevel = (id: string) => (students.data ?? []).find((s) => s.id === id)?.level || ''

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = (grades.data ?? []).filter((g) => {
      if (studentFilter !== 'all' && g.studentId !== studentFilter) return false
      if (stateFilter !== 'all' && (stateFilter === 'published' ? !g.published : g.published)) return false
      if (!needle) return true
      return [g.unitCode, g.unitTitle, studentName(g.studentId), g.letter ?? '']
        .some((v) => String(v ?? '').toLowerCase().includes(needle))
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const va = sort.key === 'student' ? studentName(a.studentId)
        : sort.key === 'unit' ? `${a.unitCode} ${a.unitTitle}`
        : sort.key === 'letter' ? (a.letter ?? letterFor(computeTotal(a.ca, a.exam)))
        : computeTotal(a.ca, a.exam)
      const vb = sort.key === 'student' ? studentName(b.studentId)
        : sort.key === 'unit' ? `${b.unitCode} ${b.unitTitle}`
        : sort.key === 'letter' ? (b.letter ?? letterFor(computeTotal(b.ca, b.exam)))
        : computeTotal(b.ca, b.exam)
      return String(va).localeCompare(String(vb), undefined, { numeric: true }) * dir
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grades.data, q, studentFilter, stateFilter, sort])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  /** Per-student attempts for the selected session (GPA) + fail count. */
  const perStudent = useMemo(() => {
    const map = new Map<string, { attempts: { units: number; letter: string }[]; fails: number }>()
    for (const g of grades.data ?? []) {
      const entry = map.get(g.studentId) ?? { attempts: [], fails: 0 }
      const letter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
      const resolved = incompleteOverdue(g.gradedAt) && letter === 'I' ? 'F' : letter
      entry.attempts.push({ units: g.units, letter: resolved })
      if (resolved === 'F') entry.fails += 1
      map.set(g.studentId, entry)
    }
    return map
  }, [grades.data])

  const semesterGpaFor = (studentId: string) => gpaOf(perStudent.get(studentId)?.attempts ?? [])

  /** CGPA = every grade held across all sessions for that student (§3.12). */
  const cgpaFor = (studentId: string): number => {
    const attempts: { units: number; letter: string }[] = []
    for (const g of allGrades.data ?? []) {
      if (g.studentId !== studentId) continue
      const letter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
      attempts.push({ units: g.units, letter: incompleteOverdue(g.gradedAt) && letter === 'I' ? 'F' : letter })
    }
    return gpaOf(attempts)
  }

  const flagsFor = (studentId: string) => {
    const level = studentLevel(studentId).toLowerCase()
    const isGrad = level === 'master' || level === 'doctoral' || level === 'phd' || level === 'professional'
    return evaluateStudentFlags({
      level: isGrad ? 'graduate' : 'undergraduate',
      cgpa: cgpaFor(studentId),
      semesterFails: perStudent.get(studentId)?.fails ?? 0,
    })
  }

  const overdueIncomplete = (grades.data ?? []).filter(
    (g) => (g.letter ?? letterFor(computeTotal(g.ca, g.exam))) === 'I' && incompleteOverdue(g.gradedAt),
  )

  const exportCsv = () => downloadCsv('cctsrc-grades.csv', [
    ['Student', 'Student ID', 'Session', 'Unit', 'Title', 'Credits', 'CA', 'Exam', 'Total', 'Letter', 'Points', 'Retake counts', 'State', 'Graded'],
    ...rows.map((g) => {
      const letter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
      const scored = ['A', 'B', 'C', 'D', 'F'].includes(letter)
      return [
        studentName(g.studentId), g.studentId, g.session, g.unitCode, g.unitTitle, g.units,
        g.ca, g.exam, scored ? computeTotal(g.ca, g.exam) : '', letter, pointsFor(letter), retakeTreatment(letter),
        g.published ? 'Published' : 'Draft', g.gradedAt ?? '',
      ]
    }),
  ])

  const startNew = () => setEditing(blank(sessionFilter))

  const saveRow = () => {
    if (!editing) return
    if (!editing.studentId) { pushToast('Choose a student', 'error'); return }
    if (!editing.unitCode.trim() || !editing.unitTitle.trim()) { pushToast('Enter the unit code and title', 'error'); return }
    const special = editing.letter && ['W', 'I', 'AU'].includes(editing.letter)
    const ca = Number(editing.ca || 0)
    const exam = Number(editing.exam || 0)
    if (!special && (ca < 0 || ca > 100 || exam < 0 || exam > 100)) {
      pushToast('CA and exam scores must be between 0 and 100', 'error')
      return
    }
    save.mutate(
      {
        id: editing.id,
        studentId: editing.studentId,
        session: editing.session,
        unitCode: editing.unitCode.trim().toUpperCase(),
        unitTitle: editing.unitTitle.trim(),
        units: Number(editing.units || 0),
        ca: special ? 0 : ca,
        exam: special ? 0 : exam,
        published: false,
        ...(special ? { letter: editing.letter } : {}),
      },
      {
        onSuccess: () => {
          const id = editing.id
          setEditing(null)
          pushToast(id ? 'Grade updated (draft)' : 'Grade added as draft', 'success')
        },
        onError: (err: Error) => pushToast(err.message || 'Could not save the grade', 'error'),
      },
    )
  }

  const togglePublish = (g: GradeRow, next: boolean) => {
    const letter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
    const message = next
      ? `Publish ${g.unitCode} for ${studentName(g.studentId)}? Students see published grades in the portal immediately.`
      : `Return ${g.unitCode} for ${studentName(g.studentId)} to draft? The portal hides it again.`
    if (!window.confirm(message)) return
    publish.mutate({ ids: [g.id], published: next }, {
      onSuccess: () => pushToast(`${g.unitCode} ${next ? 'published' : 'returned to draft'}${letter === 'I' ? ' (Incomplete — 30-day clock runs from the grade date)' : ''}`, 'success'),
      onError: (err: Error) => pushToast(err.message || 'Could not change the grade state', 'error'),
    })
  }

  const toggleAll = () => {
    const ids = pageRows.map((g) => g.id)
    const allSelected = ids.length > 0 && ids.every((id) => selected.includes(id))
    setSelected(allSelected ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])])
  }

  const bulkPublish = (next: boolean) => {
    if (!selected.length) return
    if (!window.confirm(`${next ? 'Publish' : 'Unpublish'} ${selected.length} grade(s)?`)) return
    publish.mutate({ ids: selected, published: next }, {
      onSuccess: () => { setSelected([]); pushToast(`${selected.length} grade(s) ${next ? 'published' : 'unpublished'}`, 'success') },
      onError: (err: Error) => pushToast(err.message || 'Could not update the grades', 'error'),
    })
  }

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))
  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  if (students.isLoading || sessions.isLoading) return <Loading text="Loading grade book…" />
  if (grades.isError) {
    return (
      <Card title="Grades">
        <p className="text-red-700">{(grades.error as Error)?.message || 'Could not load grades.'}</p>
        <Btn variant="ghost" onClick={() => grades.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Grades"
        sub="§3.12 grading (A 80–100 = 4.0 … F < 50 = 0.0, plus W/I/AU). Drafts stay private until a registrar publishes them; GPA and CGPA update automatically."
        actions={<>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
          <Btn variant="gold" onClick={startNew}>Add grade</Btn>
        </>}
      />

      {overdueIncomplete.length > 0 && (
        <Card>
          <p className="text-xs font-semibold text-amber-700">
            {overdueIncomplete.length} Incomplete grade(s) past the 30-day window (§3.12) — they convert to “F” when resolved.
          </p>
          <ul className="text-xs text-[var(--muted)] list-disc pl-4">
            {overdueIncomplete.slice(0, 5).map((g) => (
              <li key={g.id}>
                {g.unitCode} — {studentName(g.studentId)} · deadline was {fmtDate(g.gradedAt)}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={sessionFilter} onChange={(e) => { setSessionFilter(e.target.value); setPage(0); setSelected([]) }} className="max-w-[240px]" aria-label="Filter by session">
            {sessionOptions.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={studentFilter} onChange={(e) => { setStudentFilter(e.target.value); setPage(0) }} className="max-w-[220px]" aria-label="Filter by student">
            <option value="all">All students</option>
            {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          <Select value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0) }} className="max-w-[160px]" aria-label="Filter by state" data-testid="admin-grades-state-filter">
            <option value="all">Draft + published</option>
            <option value="draft">Draft only</option>
            <option value="published">Published only</option>
          </Select>
          <Input placeholder="Search unit or student…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} className="max-w-[220px]" />
          <span className="text-xs text-slate-500">{rows.length} of {(grades.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card
        title="Grade book"
        actions={canPublish && selected.length > 0 && (
          <>
            <Btn variant="ghost" onClick={() => bulkPublish(false)}>Unpublish {selected.length}</Btn>
            <Btn variant="gold" onClick={() => bulkPublish(true)}>Publish {selected.length}</Btn>
          </>
        )}
      >
        {!canPublish && (
          <p className="text-xs text-slate-500 mb-2">
            Your role can enter and edit grades (drafts). Publishing to students is done by the registrar.
          </p>
        )}
        {!rows.length && (
          <Empty text={(grades.data ?? []).length ? 'No grades match your filters.' : 'No grades yet for this session — “Add grade” to start the grade book.'} />
        )}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[900px]" data-testid="admin-grades-table">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  {canPublish && (
                    <th className="py-2 pr-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded accent-[#0b2a4a]"
                        aria-label="Select all on this page"
                        checked={pageRows.length > 0 && pageRows.every((g) => selected.includes(g.id))}
                        onChange={toggleAll}
                      />
                    </th>
                  )}
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('student')}>Student{sortIndicator('student')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('unit')}>Unit{sortIndicator('unit')}</th>
                  <th className="py-2 pr-3 text-right">CA / Exam</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('total')}>Total{sortIndicator('total')}</th>
                  <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('letter')}>Grade{sortIndicator('letter')}</th>
                  <th className="py-2 pr-3">Retake (§3.14)</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((g) => {
                  const baseLetter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
                  const isSpecial = !!g.letter && ['W', 'I', 'AU'].includes(g.letter)
                  const overdue = baseLetter === 'I' && incompleteOverdue(g.gradedAt)
                  const total = isSpecial ? '—' : computeTotal(g.ca, g.exam)
                  return (
                    <Fragment key={g.id}>
                      <tr className={`border-b border-slate-100 align-top ${overdue ? 'bg-amber-50/60' : ''}`}>
                        {canPublish && (
                          <td className="py-2 pr-2">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded accent-[#0b2a4a]"
                              aria-label={`Select ${g.unitCode} for ${studentName(g.studentId)}`}
                              checked={selected.includes(g.id)}
                              onChange={() => setSelected((s) => (s.includes(g.id) ? s.filter((i) => i !== g.id) : [...s, g.id]))}
                            />
                          </td>
                        )}
                        <td className="py-2 pr-3">
                          <p className="font-medium text-[var(--ink)]">{studentName(g.studentId)}</p>
                          <p className="text-xs text-slate-500">{g.session}</p>
                        </td>
                        <td className="py-2 pr-3">
                          <p className="font-mono text-xs text-slate-500">{g.unitCode}</p>
                          <p className="text-[var(--muted)]">{g.unitTitle}</p>
                          <p className="text-xs text-slate-400">{g.units} credits</p>
                        </td>
                        <td className="py-2 pr-3 text-right text-[var(--muted)]">{isSpecial ? '—' : `${g.ca} / ${g.exam}`}</td>
                        <td className="py-2 pr-3 text-right font-medium">{total}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={baseLetter === 'F' || overdue ? 'red' : baseLetter === 'A' ? 'green' : baseLetter === 'D' ? 'amber' : 'navy'}>
                            {baseLetter} ({pointsFor(baseLetter)}.0)
                          </Badge>
                          {overdue && <span className="block text-[11px] text-amber-700">I past 30 days</span>}
                        </td>
                        <td className="py-2 pr-3 text-xs text-[var(--muted)]">
                          {retakeTreatment(baseLetter) === 'both' && 'Both attempts count'}
                          {retakeTreatment(baseLetter) === 'original_only' && 'Only the original counts'}
                          {retakeTreatment(baseLetter) === 'new_only' && 'New grade counts (W)'}
                        </td>
                        <td className="py-2 pr-3">
                          {g.published ? <Badge tone="green">Published</Badge> : <Badge tone="amber">Draft</Badge>}
                          <span className="block text-[11px] text-slate-400">{g.gradedAt ? fmtDate(g.gradedAt) : ''}</span>
                        </td>
                        <td className="py-2 text-right whitespace-nowrap">
                          <Btn variant="ghost" onClick={() => setEditing({
                            id: g.id, studentId: g.studentId, session: g.session, unitCode: g.unitCode,
                            unitTitle: g.unitTitle, units: String(g.units), ca: String(g.ca), exam: String(g.exam),
                            letter: g.letter ?? '',
                          })}>Edit</Btn>
                          <Btn variant="ghost" onClick={() => setOpen(open === g.id ? null : g.id)}>
                            {open === g.id ? 'Hide' : 'Student'}
                          </Btn>
                          {canPublish && (
                            <Btn variant={g.published ? 'ghost' : 'gold'} onClick={() => togglePublish(g, !g.published)} data-testid="admin-grade-publish">
                              {g.published ? 'Unpublish' : 'Publish'}
                            </Btn>
                          )}
                          <Btn variant="danger" onClick={() => {
                            if (!window.confirm(`Delete the grade for ${g.unitCode} (${studentName(g.studentId)})?`)) return
                            remove.mutate(g.id, {
                              onSuccess: () => pushToast('Grade deleted', 'success'),
                              onError: (err: Error) => pushToast(err.message || 'Could not delete the grade', 'error'),
                            })
                          }}>Delete</Btn>
                        </td>
                      </tr>
                      {open === g.id && (
                        <tr className="border-b border-slate-100 bg-[var(--surface-2)]/60">
                          <td colSpan={canPublish ? 9 : 8} className="py-3 px-2">
                            <StudentSummary
                              studentId={g.studentId}
                              flags={flagsFor(g.studentId)}
                              cgpa={cgpaFor(g.studentId)}
                              semesterGpa={semesterGpaFor(g.studentId)}
                              session={g.session}
                            />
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
            <span>{safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, rows.length)} of {rows.length}</span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>

      <Card title="Grading scale (§3.12)">
        <div className="flex flex-wrap gap-2">
          {[
            ['A', '80–100', '4.0'], ['B', '70–79', '3.0'], ['C', '60–69', '2.0'],
            ['D', '50–59', '1.0'], ['F', '< 50', '0.0'], ['W', 'n/a', '0.0'], ['I', 'n/a', '0.0'], ['AU', 'n/a', '0.0'],
          ].map(([l, pct, pts]) => (
            <Badge key={l} tone={l === 'F' ? 'red' : l === 'A' ? 'green' : 'slate'}>{l} {pct} = {pts}</Badge>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 text-xs text-[var(--muted)]">
          {DEGREE_CLASSES.map((c) => (
            <p key={c.label}><span className="font-medium text-[var(--muted)]">{c.label}</span> — {c.range}</p>
          ))}
        </div>
        <p className="text-xs text-slate-500 pt-1">
          Probation (§3.16): CGPA below 2.0 undergraduate / 2.5 graduate, or two “F” grades in one semester.
          Graduation (§3.17): minimum CGPA 1.5 undergraduate / 2.5 graduate. Flags below inform staff — nothing changes
          a student’s status automatically.
        </p>
      </Card>

      {editing && (
        <Modal title={editing.id ? 'Edit grade' : 'Add grade'} onClose={() => setEditing(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Student">
                <Select value={editing.studentId} onChange={(e) => setEditing({ ...editing, studentId: e.target.value })}>
                  <option value="">Choose a student…</option>
                  {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code ?? s.id})</option>)}
                </Select>
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Session">
                <Select value={editing.session} onChange={(e) => setEditing({ ...editing, session: e.target.value })}>
                  {sessionOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Unit code"><Input value={editing.unitCode} onChange={(e) => setEditing({ ...editing, unitCode: e.target.value })} placeholder="BTH 101" /></Field>
            <Field label="Credit hours"><Input inputMode="numeric" value={editing.units} onChange={(e) => setEditing({ ...editing, units: e.target.value })} /></Field>
            <div className="sm:col-span-2">
              <Field label="Unit title"><Input value={editing.unitTitle} onChange={(e) => setEditing({ ...editing, unitTitle: e.target.value })} placeholder="Foundations of Practical Theology" /></Field>
            </div>
            <Field label="Letter (special grade, optional)">
              <Select value={editing.letter} onChange={(e) => setEditing({ ...editing, letter: e.target.value })}>
                <option value="">— derive from score —</option>
                {LETTERS.map((l) => <option key={l} value={l}>{l}</option>)}
              </Select>
            </Field>
            <div />
            <Field label="CA score (0–100)"><Input inputMode="decimal" value={editing.ca} onChange={(e) => setEditing({ ...editing, ca: e.target.value })} disabled={!!editing.letter} /></Field>
            <Field label="Exam score (0–100)"><Input inputMode="decimal" value={editing.exam} onChange={(e) => setEditing({ ...editing, exam: e.target.value })} disabled={!!editing.letter} /></Field>
          </div>
          <Preview ca={editing.ca} exam={editing.exam} letter={editing.letter} />
          <div className="flex gap-2 justify-end pt-3">
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={saveRow} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save as draft'}</Btn>
          </div>
          <p className="text-xs text-slate-500">
            Grades are saved as drafts. {canPublish ? 'You can publish them from the row once they are ready.' : 'The registrar publishes them for students to see.'}
          </p>
        </Modal>
      )}
    </div>
  )
}

function Preview({ ca, exam, letter }: { ca: string; exam: string; letter: string }) {
  if (letter && ['W', 'I', 'AU'].includes(letter)) {
    return (
      <p className="text-xs bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-2 mt-1">
        “{letter}” carries 0.0 grade points and no credit.
        {letter === 'I' && ' The student has 30 days from the semester end to finish the work — then it becomes “F”.'}
      </p>
    )
  }
  const total = computeTotal(Number(ca || 0), Number(exam || 0))
  const l = letterFor(total)
  return (
    <p className="text-xs bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-2 mt-1">
      Total {total} → <span className="font-medium">{l}</span> ({pointsFor(l)}.0 points)
    </p>
  )
}

/** Semester GPA, CGPA and advisory §3.16/§3.17 flags for one student. */
function StudentSummary({ studentId, flags, cgpa, semesterGpa, session }: {
  studentId: string
  flags: ReturnType<typeof evaluateStudentFlags>
  cgpa: number
  semesterGpa: number
  session: string
}) {
  const students = useStudents()
  const s = (students.data ?? []).find((x) => x.id === studentId)
  const cls = flags.classOfDegree ?? degreeClass(cgpa)
  return (
    <div className="grid md:grid-cols-3 gap-4 text-xs">
      <div>
        <p className="font-medium text-[var(--muted)] mb-1">GPA summary</p>
        <p><span className="text-slate-500">Student:</span> {s?.name ?? studentId}</p>
        <p><span className="text-slate-500">Programme:</span> {s?.programme || '—'} ({s?.level || '—'})</p>
        <p><span className="text-slate-500">Semester GPA ({session}):</span> <span className="font-medium">{semesterGpa.toFixed(2)}</span></p>
        <p><span className="text-slate-500">CGPA (all held grades):</span> <span className="font-medium">{cgpa.toFixed(2)}</span></p>
        <p><span className="text-slate-500">Class of degree:</span> {cls.label} <span className="text-slate-400">({cls.range})</span></p>
      </div>
      <div>
        <p className="font-medium text-[var(--muted)] mb-1">Probation review (§3.16)</p>
        {flags.probation ? (
          <ul className="list-disc pl-4 text-amber-700 space-y-0.5">
            {flags.probationReasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        ) : <p className="text-emerald-700">No probation indicators.</p>}
        {flags.dismissal && (
          <ul className="list-disc pl-4 text-red-700 space-y-0.5 mt-1">
            {flags.dismissalReasons.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
      </div>
      <div>
        <p className="font-medium text-[var(--muted)] mb-1">Graduation (§3.17)</p>
        {flags.graduationReady
          ? <p className="text-emerald-700">Meets the {flags.graduationMinCgpa.toFixed(1)} minimum CGPA — subject to completing all credit requirements.</p>
          : (
            <ul className="list-disc pl-4 text-[var(--muted)] space-y-0.5">
              {flags.graduationBlockers.map((r) => <li key={r}>{r}</li>)}
            </ul>
          )}
        <p className="text-slate-400 mt-1">Advisory only — staff act on these flags; nothing changes automatically.</p>
      </div>
    </div>
  )
}
