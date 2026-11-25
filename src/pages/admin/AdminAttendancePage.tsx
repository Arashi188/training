import { Fragment, useMemo, useState } from 'react'
import { useActor, useAttendance, useLecturerAssignments, useSaveAttendance, useSessions, useStudents, useUnits } from '../../lib/admin/hooks'
import {
  ATTENDANCE_STATUSES, LATE_ABSENCE_EQUIVALENT, attendancePenalty,
  type AttendanceStatus,
} from '../../lib/academics'
import { assignedUnitCodes } from '../../lib/api/admin'
import { normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, downloadCsv, fmtDate } from './adminUi'

const today = () => new Date().toISOString().slice(0, 10)

export function AdminAttendancePage() {
  const students = useStudents()
  const sessions = useSessions()
  const units = useUnits()
  const assignments = useLecturerAssignments()
  const actor = useActor()
  const pushToast = useLmsStore((s) => s.pushToast)

  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)

  const [unitCode, setUnitCode] = useState('')
  const [date, setDate] = useState(today())
  const records = useAttendance(unitCode ? { unitCode, date } : { date })
  const save = useSaveAttendance()

  /** A lecturer only sees their assigned units. */
  const allowedCodes = useMemo(
    () => (role === 'lecturer' ? assignedUnitCodes(assignments.data ?? [], actor) : null),
    [role, assignments.data, actor],
  )

  const unitOptions = useMemo(() => {
    const list = (units.data ?? []).filter((u) => !allowedCodes || allowedCodes.includes(u.code))
    return list
  }, [units.data, allowedCodes])

  const effectiveUnit = unitCode || unitOptions[0]?.code || ''

  /** All attendance records — unexcused totals are per unit, chronic referral counts other units too (§3.7). */
  const history = useAttendance()

  const marks = useMemo(() => {
    const map = new Map<string, AttendanceStatus>()
    for (const r of records.data ?? []) if (r.unitCode === effectiveUnit && r.date === date) map.set(r.studentId, r.status)
    return map
  }, [records.data, effectiveUnit, date])

  const [draft, setDraft] = useState<Record<string, AttendanceStatus>>({})

  const valueFor = (studentId: string) => draft[studentId] ?? marks.get(studentId) ?? 'present'

  const unexcusedByStudent = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of history.data ?? []) {
      if (r.unitCode !== effectiveUnit) continue
      if (r.status === 'absent' || r.status === 'late') {
        map.set(r.studentId, (map.get(r.studentId) ?? 0) + (r.status === 'late' ? LATE_ABSENCE_EQUIVALENT : 1))
      }
    }
    return map
  }, [history.data, effectiveUnit])

  /** Units where this student already has 3+ unexcused absences (chronic → Dean referral, §3.7). */
  const chronicByStudent = useMemo(() => {
    const perStudentUnits = new Map<string, Map<string, number>>()
    for (const r of history.data ?? []) {
      if (r.status !== 'absent' && r.status !== 'late') continue
      const byUnit = perStudentUnits.get(r.studentId) ?? new Map<string, number>()
      const inc = r.status === 'late' ? LATE_ABSENCE_EQUIVALENT : 1
      byUnit.set(r.unitCode, (byUnit.get(r.unitCode) ?? 0) + inc)
      perStudentUnits.set(r.studentId, byUnit)
    }
    const map = new Map<string, number>()
    for (const [sid, byUnit] of perStudentUnits) {
      map.set(sid, [...byUnit.values()].filter((n) => n >= 3).length)
    }
    return map
  }, [history.data])

  const roster = useMemo(() => {
    const list = (students.data ?? []).filter((s) => s.status === 'active')
    return list
  }, [students.data])

  /** Records shown in the history table (current unit only). */
  const unitHistory = useMemo(
    () => (history.data ?? []).filter((r) => !effectiveUnit || r.unitCode === effectiveUnit),
    [history.data, effectiveUnit],
  )

  const saveSheet = () => {
    if (!effectiveUnit) { pushToast('Choose a unit first', 'error'); return }
    const rows = roster.map((s) => ({
      studentId: s.id, unitCode: effectiveUnit, date, status: valueFor(s.id),
    }))
    if (!rows.length) { pushToast('No active students to mark', 'error'); return }
    const sessionId = (sessions.data ?? []).find((s) => s.isCurrent)?.id
    save.mutate({ rows, sessionId }, {
      onSuccess: () => {
        setDraft({})
        const counts = rows.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {})
        pushToast(`Saved ${rows.length} marks for ${effectiveUnit} — ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}`, 'success')
      },
      onError: (err: Error) => pushToast(err.message || 'Could not save the attendance sheet', 'error'),
    })
  }

  const exportCsv = () => downloadCsv(`cctsrc-attendance-${effectiveUnit || 'all'}-${date}.csv`, [
    ['Student', 'Student ID', 'Unit', 'Date', 'Mark', 'Unexcused total', 'Penalty (§3.7)'],
    ...roster.map((s) => {
      const total = unexcusedByStudent.get(s.id) ?? 0
      const chronic = chronicByStudent.get(s.id) ?? 0
      return [
        s.name, s.code ?? s.id, effectiveUnit, date, valueFor(s.id), total,
        attendancePenalty(total, Math.max(0, chronic - (total >= 3 ? 1 : 0))).message,
      ]
    }),
  ])

  if (students.isLoading || units.isLoading || sessions.isLoading) return <Loading text="Loading attendance…" />
  if (assignments.isLoading) return <Loading text="Loading unit assignments…" />

  const currentSession = (sessions.data ?? []).find((s) => s.isCurrent)

  return (
    <div className="space-y-4">
      <PageTitle
        title="Attendance"
        sub="§3.7/§3.9 — mark each class meeting. Unexcused absences accumulate: 1–2 drop the grade one letter, 3 fail the course; late arrivals count as 0.5."
        actions={<Btn variant="ghost" onClick={exportCsv} disabled={!roster.length}>Export CSV</Btn>}
      />

      {role === 'lecturer' && !allowedCodes?.length && (
        <Card>
          <p className="text-xs text-[var(--muted)]">
            You are not assigned to any unit yet. The registrar assigns units in Academics → Units & lecturers.
          </p>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap gap-3 items-end">
          <Field label="Unit">
            <Select value={effectiveUnit} onChange={(e) => setUnitCode(e.target.value)} className="max-w-[320px]">
              {!unitOptions.length && <option value="">No units available</option>}
              {unitOptions.map((u) => (
                <option key={u.key} value={u.code}>{u.code} — {u.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => { setDate(e.target.value); setDraft({}) }} />
          </Field>
          <div className="pb-1 text-xs text-slate-500">
            {currentSession
              ? <span>Current session: <span className="text-[var(--muted)]">{currentSession.name}</span></span>
              : <span>No current session set — marks are saved without a session link.</span>}
          </div>
        </div>
      </Card>

      <Card
        title={`Mark sheet — ${effectiveUnit || 'no unit'} · ${fmtDate(date)}`}
        actions={roster.length > 0 && (
          <>
            <Btn variant="ghost" onClick={() => setDraft(Object.fromEntries(roster.map((s) => [s.id, 'present' as AttendanceStatus])))}>
              All present
            </Btn>
            <Btn variant="gold" onClick={saveSheet} disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save sheet'}
            </Btn>
          </>
        )}
      >
        {!effectiveUnit && <Empty text="Choose a unit to load its roster." />}
        {effectiveUnit && !roster.length && <Empty text="No active students enrolled." />}
        {!!roster.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Mark</th>
                  <th className="py-2 pr-3">Unexcused (all dates)</th>
                  <th className="py-2">§3.7 penalty</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((s) => {
                  const total = unexcusedByStudent.get(s.id) ?? 0
                  const chronic = chronicByStudent.get(s.id) ?? 0
                  // Other units at 3+ (the current unit is judged by `total` itself).
                  const others = Math.max(0, chronic - (total >= 3 ? 1 : 0))
                  const penalty = attendancePenalty(total, others)
                  return (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3">
                        <p className="font-medium text-[var(--ink)]">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.code ?? s.id} · {s.programme || '—'}</p>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {ATTENDANCE_STATUSES.map((st) => {
                            const active = valueFor(s.id) === st
                            const tone = active
                              ? st === 'present' ? 'bg-emerald-600 text-white border-emerald-600'
                                : st === 'absent' ? 'bg-red-600 text-white border-red-600'
                                : st === 'late' ? 'bg-amber-500 text-white border-amber-500'
                                : 'bg-sky-600 text-white border-sky-600'
                              : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)]'
                            return (
                              <button
                                key={st}
                                type="button"
                                className={`px-2 py-1 rounded border text-xs font-medium ${tone}`}
                                aria-pressed={active}
                                aria-label={`${st} — ${s.name}`}
                                onClick={() => setDraft((d) => ({ ...d, [s.id]: st }))}
                              >
                                {st}
                              </button>
                            )
                          })}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <span className={`font-medium ${total >= 3 ? 'text-red-600' : total >= 1 ? 'text-amber-600' : 'text-[var(--muted)]'}`}>
                          {total}
                        </span>
                        <span className="text-xs text-slate-400"> (late = {LATE_ABSENCE_EQUIVALENT})</span>
                      </td>
                      <td className="py-2 text-xs">
                        <span className={penalty.fail ? 'text-red-700' : penalty.dropOneLetter ? 'text-amber-700' : 'text-slate-500'}>
                          {penalty.message}
                        </span>
                        {penalty.referral && (
                          <span className="block text-red-700 font-medium">Chronic absence — refer to the Academic Dean.</span>
                        )}
                        {!penalty.fail && !penalty.dropOneLetter && total > 0 && (
                          <span className="block text-slate-400">No penalty yet.</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-500 pt-2">
          Penalties are applied by staff — marking a student “absent” three times does not change the grade by itself.
          Excused absences (hospitalisation, bereavement, holy days with 14 days’ notice — §3.7) never count toward the
          penalty.
        </p>
      </Card>

      <Card title={`Recorded marks — ${effectiveUnit || 'all units'}`}>
        {!unitHistory.length && <Empty text="No attendance recorded for this unit yet." />}
        {!!unitHistory.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Unexcused to date</th>
                </tr>
              </thead>
              <tbody>
                {unitHistory
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((r) => {
                    const s = (students.data ?? []).find((x) => x.id === r.studentId)
                    const total = unexcusedByStudent.get(r.studentId) ?? 0
                    return (
                      <Fragment key={r.id}>
                        <tr className="border-b border-slate-100">
                          <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDate(r.date)}</td>
                          <td className="py-2 pr-3">{s?.name ?? r.studentId}</td>
                          <td className="py-2 pr-3">
                            <Badge tone={r.status === 'present' ? 'green' : r.status === 'absent' ? 'red' : r.status === 'late' ? 'amber' : 'navy'}>
                              {r.status}
                            </Badge>
                          </td>
                          <td className="py-2 text-right font-medium">{total}</td>
                        </tr>
                      </Fragment>
                    )
                  })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Policy reference (§3.7 / §3.9)">
        <ul className="text-xs text-[var(--muted)] list-disc pl-4 space-y-1">
          <li>Expected attendance: 100% of class sessions, in person or via Zoom.</li>
          <li>Excused only for: hospitalisation/serious illness (doctor’s note), death or critical illness of immediate family, natural disaster, military/jury duty, religious holy days (14 days’ pre-approval).</li>
          <li>Not excused: work, family vacations, ministry services, transport difficulties, minor illness.</li>
          <li>1–2 unexcused absences: grade reduced by one letter. 3: automatic “F”. 3+ across multiple courses: referral to the Academic Dean.</li>
          <li>Late arrival without justification counts as 0.5 absence.</li>
        </ul>
      </Card>
    </div>
  )
}
