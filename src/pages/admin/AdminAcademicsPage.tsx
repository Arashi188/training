import { Fragment, useMemo, useState } from 'react'
import {
  useAssignLecturer, useLecturerAssignments, useRemoveLecturer, useSaveSession, useSessions, useUnits,
} from '../../lib/admin/hooks'
import { programmes, type Programme } from '../../data/programmes'
import {
  DROP_REFUNDS, REGISTRATION_WINDOWS, canAddCourse, checkCreditLoad, courseLoad, daysLeftInWindow, registrationWindow,
} from '../../lib/academics'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, Tabs, fmtDate } from './adminUi'

type TabKey = 'programmes' | 'sessions' | 'units'

const LEVEL_ORDER: Programme['level'][] = ['certificate', 'diploma', 'bachelor', 'master', 'doctoral', 'professional']

export function AdminAcademicsPage() {
  const [tab, setTab] = useState<TabKey>('programmes')
  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const canManage = canDo(role, 'canEditStudentRecords') // registrar / super_admin

  return (
    <div className="space-y-4">
      <PageTitle
        title="Academics"
        sub="Programme catalogue and curricula from the prospectus, academic sessions with §3.8 registration windows, and unit–lecturer assignments."
      />
      <Tabs
        tabs={[
          { key: 'programmes', label: 'Programmes' },
          { key: 'sessions', label: 'Sessions & registration' },
          { key: 'units', label: 'Units & lecturers' },
        ]}
        active={tab}
        onChange={(k) => setTab(k as TabKey)}
      />
      {tab === 'programmes' && <ProgrammesTab />}
      {tab === 'sessions' && <SessionsTab canManage={canManage} />}
      {tab === 'units' && <UnitsTab canManage={canManage} role={role} />}
    </div>
  )
}

// ───────────────────────────────────────────── programmes ──────────────────
function ProgrammesTab() {
  const [q, setQ] = useState('')
  const [level, setLevel] = useState('all')
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return programmes
      .filter((p) => (level === 'all' ? true : p.level === level))
      .filter((p) => !needle || [p.name, p.code, p.slug, p.focus, p.audience].some((v) => String(v ?? '').toLowerCase().includes(needle)))
      .sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) || a.name.localeCompare(b.name))
  }, [q, level])

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search programmes…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <Select value={level} onChange={(e) => setLevel(e.target.value)} className="max-w-[180px]" aria-label="Filter by level">
            <option value="all">All levels</option>
            {LEVEL_ORDER.map((l) => <option key={l} value={l}>{l}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {programmes.length} programmes</span>
        </div>
      </Card>

      <Card title="Prospectus programme catalogue">
        {!rows.length && <Empty text="No programmes match your search." />}
        <ul className="divide-y divide-slate-100">
          {rows.map((p) => {
            const units = [...(p.curriculum ?? []), ...(p.categories ?? [])]
            const creditTotal = units.reduce((sum, b) => sum + (b.courses ?? []).reduce((s, c) => s + Number(c[2] || 0), 0), 0)
            const unitCount = units.reduce((s, b) => s + (b.courses ?? []).length, 0)
            return (
              <li key={p.slug} className="py-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-[var(--ink)]">{p.name} <span className="text-xs text-slate-400">({p.code})</span></p>
                    <p className="text-xs text-slate-500">
                      <Badge>{p.level}</Badge> {p.duration} · {p.credits}
                      {unitCount > 0 && ` · ${unitCount} units, ${creditTotal} credit hours catalogued`}
                    </p>
                    {p.focus && <p className="text-xs text-[var(--muted)] mt-1">{p.focus}</p>}
                  </div>
                  <Btn variant="ghost" onClick={() => setOpen(open === p.slug ? null : p.slug)}>
                    {open === p.slug ? 'Hide curriculum' : 'View curriculum'}
                  </Btn>
                </div>
                {open === p.slug && (
                  <div className="mt-3 space-y-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-3">
                    {units.length === 0 && (
                      <p className="text-xs text-slate-500">
                        The prospectus does not publish a semester-by-semester curriculum for this programme.
                      </p>
                    )}
                    {units.map((block) => (
                      <div key={block.label}>
                        <p className="text-xs font-semibold text-[var(--muted)] mb-1">{block.label}</p>
                        <table className="w-full text-xs">
                          <tbody>
                            {(block.courses ?? []).map(([code, title, credits]) => (
                              <tr key={code} className="border-b border-slate-100 last:border-0">
                                <td className="py-1 pr-3 font-mono whitespace-nowrap text-[var(--muted)]">{code}</td>
                                <td className="py-1 pr-3 text-[var(--muted)]">{title}</td>
                                <td className="py-1 text-right text-slate-500 whitespace-nowrap">{credits} cr</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                    {!!p.notes?.length && (
                      <ul className="text-xs text-amber-700 list-disc pl-4 space-y-0.5">
                        {p.notes.map((n) => <li key={n}>{n}</li>)}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

// ───────────────────────────────────────────── sessions ────────────────────
function SessionsTab({ canManage }: { canManage: boolean }) {
  const sessions = useSessions()
  const save = useSaveSession()
  const pushToast = useLmsStore((s) => s.pushToast)
  const [editing, setEditing] = useState<{ id?: string; name: string; semester: '1' | '2'; startDate: string; endDate: string; isCurrent: boolean } | null>(null)

  const open = registrationWindow()
  const days = daysLeftInWindow()

  const startNew = () => setEditing({ name: '', semester: '1', startDate: '', endDate: '', isCurrent: false })

  const saveRow = () => {
    if (!editing) return
    if (!editing.name.trim()) { pushToast('Enter a session name (e.g. 2026/2027 First Semester)', 'error'); return }
    save.mutate(
      {
        id: editing.id,
        name: editing.name.trim(),
        semester: Number(editing.semester) as 1 | 2,
        startDate: editing.startDate,
        endDate: editing.endDate,
        isCurrent: editing.isCurrent,
      },
      {
        onSuccess: () => { setEditing(null); pushToast(`Session ${editing.name} saved`, 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not save the session', 'error'),
      },
    )
  }

  if (sessions.isLoading) return <Loading text="Loading sessions…" />
  if (sessions.isError) {
    return (
      <Card title="Sessions">
        <p className="text-red-700">{(sessions.error as Error)?.message || 'Could not load sessions.'}</p>
        <Btn variant="ghost" onClick={() => sessions.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <Card title="Registration windows (§3.8)">
        <div className="grid sm:grid-cols-2 gap-3">
          {REGISTRATION_WINDOWS.map((w) => {
            const isOpen = open?.id === w.id
            return (
              <div key={w.id} className={`border rounded-lg p-3 ${isOpen ? 'border-emerald-300 bg-emerald-50' : 'border-[var(--border)] bg-[var(--surface-2)]'}`}>
                <p className="font-medium text-[var(--ink)] flex items-center gap-2">
                  {w.label}
                  {isOpen && <Badge tone="green">Open</Badge>}
                </p>
                <p className="text-xs text-[var(--muted)]">Registration: {w.opens.replace('-', '/')} – {w.closes.replace('-', '/')} (inclusive)</p>
                <p className="text-xs text-slate-500 mt-1">
                  {isOpen
                    ? `${days} day${days === 1 ? '' : 's'} left in this window.`
                    : 'Closed — students cannot add courses outside this window.'}
                </p>
              </div>
            )
          })}
        </div>
        <p className="text-xs text-slate-500">
          First semester runs Sep 1 – Dec 31, second semester Jan 1 – Jun 30. Adding a course is allowed only in the
          first 7 calendar days of the semester.
        </p>
      </Card>

      <Card title="Add/drop refunds (§3.8)">
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                <th className="py-2 pr-3">When the course is dropped</th>
                <th className="py-2 pr-3">Refund</th>
                <th className="py-2 pr-3">Transcript notation</th>
                <th className="py-2">Possible grade</th>
              </tr>
            </thead>
            <tbody>
              {DROP_REFUNDS.map((t) => (
                <tr key={t.days} className="border-b border-slate-100">
                  <td className="py-2 pr-3 text-[var(--muted)]">{t.days}</td>
                  <td className="py-2 pr-3 font-medium">{t.refund}%</td>
                  <td className="py-2 pr-3 text-[var(--muted)]">{t.notation}</td>
                  <td className="py-2 text-[var(--muted)]">{t.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 pt-2">
          Refund is a percentage of semester fees. Example: dropping on day 10 refunds 20% and records a “W”.
          Adding a course: {canAddCourse(7) ? 'allowed' : 'not allowed'} through day 7 — see dropRefund() for the tiers.
        </p>
      </Card>

      <Card title="Course loads (§3.8)">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {(['undergraduate', 'graduate'] as const).map((lvl) =>
            ([true, false] as const).map((ft) => {
              const load = courseLoad(lvl, ft)
              return (
                <div key={`${lvl}-${ft}`} className="border border-[var(--border)] rounded-lg p-3 bg-[var(--surface-2)]">
                  <p className="font-medium text-slate-800 capitalize">{lvl} {ft ? 'full-time' : 'part-time'}</p>
                  <p className="text-[var(--muted)] mt-1">{load.min}–{load.max} credits</p>
                  <p className="text-slate-500">Overload ceiling {load.overloadMax} (CGPA 3.5+ + Dean approval)</p>
                </div>
              )
            }),
          )}
        </div>
        <p className="text-xs text-slate-500 pt-2">
          Try the checker: the same rules the database enforces when a student registers — an overload above the normal
          maximum needs CGPA 3.5+ and the Dean’s written approval.
        </p>
        <LoadChecker />
      </Card>

      <Card
        title="Academic sessions"
        actions={canManage && <Btn variant="gold" onClick={startNew}>New session</Btn>}
      >
        {!canManage && (
          <p className="text-xs text-slate-500 mb-2">Your role can view sessions but not edit them.</p>
        )}
        {!sessions.data?.length && <Empty text="No academic sessions yet." />}
        {!!sessions.data?.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Session</th>
                  <th className="py-2 pr-3">Semester</th>
                  <th className="py-2 pr-3">Runs</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(sessions.data ?? []).map((s) => {
                  const startDate = s.startDate ? new Date(s.startDate) : null
                  const sinceStart = startDate ? Math.floor((Date.now() - startDate.getTime()) / 86400000) : null
                  return (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium text-[var(--ink)]">{s.name}</td>
                      <td className="py-2 pr-3">{s.semester === 1 ? 'First' : 'Second'}</td>
                      <td className="py-2 pr-3 text-[var(--muted)] whitespace-nowrap">
                        {s.startDate ? fmtDate(s.startDate) : '—'} → {s.endDate ? fmtDate(s.endDate) : '—'}
                        {sinceStart !== null && sinceStart >= 0 && (
                          <span className="block text-xs text-slate-400">day {sinceStart} of semester</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">
                        {s.isCurrent ? <Badge tone="green">Current</Badge> : <Badge>Archived</Badge>}
                      </td>
                      <td className="py-2 text-right">
                        <Btn variant="ghost" disabled={!canManage} onClick={() => setEditing({
                          id: s.id, name: s.name, semester: String(s.semester) as '1' | '2',
                          startDate: s.startDate, endDate: s.endDate, isCurrent: s.isCurrent,
                        })}>Edit</Btn>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <Modal title={editing.id ? `Edit ${editing.name}` : 'New academic session'} onClose={() => setEditing(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label="Session name">
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="2027/2028 First Semester" />
              </Field>
            </div>
            <Field label="Semester">
              <Select value={editing.semester} onChange={(e) => setEditing({ ...editing, semester: e.target.value as '1' | '2' })}>
                <option value="1">First semester (Sep 1 – Dec 31)</option>
                <option value="2">Second semester (Jan 1 – Jun 30)</option>
              </Select>
            </Field>
            <Field label="Current session">
              <Select value={editing.isCurrent ? 'yes' : 'no'} onChange={(e) => setEditing({ ...editing, isCurrent: e.target.value === 'yes' })}>
                <option value="no">No</option>
                <option value="yes">Yes — only one session may be current</option>
              </Select>
            </Field>
            <Field label="Start date"><Input type="date" value={editing.startDate} onChange={(e) => setEditing({ ...editing, startDate: e.target.value })} /></Field>
            <Field label="End date"><Input type="date" value={editing.endDate} onChange={(e) => setEditing({ ...editing, endDate: e.target.value })} /></Field>
          </div>
          <div className="flex gap-2 justify-end pt-3">
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn onClick={saveRow} disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save session'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Interactive §3.8 credit-load checker. */
function LoadChecker() {
  const [credits, setCredits] = useState('15')
  const [level, setLevel] = useState<'undergraduate' | 'graduate'>('undergraduate')
  const [fullTime, setFullTime] = useState(true)
  const [cgpa, setCgpa] = useState('3.8')
  const [dean, setDean] = useState(false)

  const result = checkCreditLoad(Number(credits), { level, fullTime, cgpa: Number(cgpa), deanApproved: dean })
  const tone = result.band === 'exceeds' || (result.band === 'overload' && !result.ok)
    ? 'text-red-700 bg-red-50 border-red-200'
    : result.band === 'below'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200'

  return (
    <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100">
      <Field label="Credits"><Input className="w-24" inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value)} /></Field>
      <Field label="Level">
        <Select value={level} onChange={(e) => setLevel(e.target.value as 'undergraduate' | 'graduate')}>
          <option value="undergraduate">Undergraduate</option>
          <option value="graduate">Graduate</option>
        </Select>
      </Field>
      <Field label="Study mode">
        <Select value={fullTime ? 'ft' : 'pt'} onChange={(e) => setFullTime(e.target.value === 'ft')}>
          <option value="ft">Full-time</option>
          <option value="pt">Part-time</option>
        </Select>
      </Field>
      <Field label="CGPA"><Input className="w-24" inputMode="decimal" value={cgpa} onChange={(e) => setCgpa(e.target.value)} /></Field>
      <label className="flex items-center gap-1.5 text-xs text-[var(--muted)] pb-2">
        <input type="checkbox" className="h-4 w-4 rounded accent-[#0b2a4a]" checked={dean} onChange={(e) => setDean(e.target.checked)} />
        Dean approved the overload
      </label>
      <p className={`text-xs border rounded-lg px-3 py-2 ${tone}`}>{result.message}</p>
    </div>
  )
}

// ────────────────────────────────────────── units & lecturers ──────────────
function UnitsTab({ canManage, role }: { canManage: boolean; role: string }) {
  const [q, setQ] = useState('')
  const [programmeSlug, setProgrammeSlug] = useState('all')
  const [open, setOpen] = useState<string | null>(null)
  const [assignFor, setAssignFor] = useState<{ unitKey: string; code: string; title: string; programmeSlug: string } | null>(null)
  const [email, setEmail] = useState('')

  const units = useUnits(programmeSlug === 'all' ? undefined : programmeSlug)
  const assignments = useLecturerAssignments()
  const assign = useAssignLecturer()
  const remove = useRemoveLecturer()
  const pushToast = useLmsStore((s) => s.pushToast)

  const assignedByUnit = useMemo(() => {
    const map = new Map<string, string>()
    for (const a of assignments.data ?? []) map.set(a.unitKey, a.lecturerEmail)
    return map
  }, [assignments.data])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (units.data ?? []).filter((u) =>
      !needle || [u.code, u.title, u.programmeName, u.term].some((v) => String(v ?? '').toLowerCase().includes(needle)))
  }, [units.data, q])

  const grouped = useMemo(() => {
    const byProgramme = new Map<string, typeof rows>()
    for (const u of rows) {
      const list = byProgramme.get(u.programmeSlug) ?? []
      list.push(u)
      byProgramme.set(u.programmeSlug, list)
    }
    return [...byProgramme.entries()].sort((a, b) => (a[1][0]?.programmeName ?? '').localeCompare(b[1][0]?.programmeName ?? ''))
  }, [rows])

  const doAssign = () => {
    if (!assignFor) return
    assign.mutate(
      { ...assignFor, lecturerEmail: email },
      {
        onSuccess: () => { setAssignFor(null); setEmail(''); pushToast(`${assignFor.code} assigned`, 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not assign the lecturer', 'error'),
      },
    )
  }

  const doRemove = (unitKey: string, code: string) => {
    if (!window.confirm(`Remove the lecturer assigned to ${code}? They will lose access to its grade book and attendance sheet.`)) return
    remove.mutate({ unitKey, code }, {
      onSuccess: () => pushToast(`Lecturer removed from ${code}`, 'success'),
      onError: (err: Error) => pushToast(err.message || 'Could not remove the lecturer', 'error'),
    })
  }

  if (units.isLoading || assignments.isLoading) return <Loading text="Loading units…" />

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search unit code or title…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <Select value={programmeSlug} onChange={(e) => setProgrammeSlug(e.target.value)} className="max-w-[260px]" aria-label="Filter by programme">
            <option value="all">All programmes</option>
            {programmes.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{rows.length} unit(s)</span>
        </div>
      </Card>

      <Card title="Units & lecturer assignment">
        {!canManage && (
          <p className="text-xs text-slate-500 mb-2">
            Your role can view unit assignments. The registrar or super admin assigns lecturers.
          </p>
        )}
        {!rows.length && <Empty text="No units match your search." />}
        <div className="space-y-4">
          {grouped.map(([slug, list]) => (
            <div key={slug}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">{list[0]?.programmeName}</p>
              <ul className="divide-y divide-slate-100">
                {list.map((u) => {
                  const lecturer = assignedByUnit.get(u.key) ?? assignedByUnit.get(u.code)
                  return (
                    <Fragment key={u.key}>
                      <li className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-[var(--ink)]">
                            <span className="font-mono text-xs text-slate-500 mr-2">{u.code}</span>{u.title}
                          </p>
                          <p className="text-xs text-slate-500">{u.credits} credits · {u.term || '—'}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {lecturer
                            ? <Badge tone="navy">{lecturer}</Badge>
                            : <Badge tone="slate">Unassigned</Badge>}
                          {canManage && (
                            <>
                              <Btn variant="ghost" onClick={() => { setAssignFor({ unitKey: u.key, code: u.code, title: u.title, programmeSlug: u.programmeSlug }); setEmail(lecturer ?? '') }}>
                                {lecturer ? 'Change' : 'Assign'}
                              </Btn>
                              {lecturer && <Btn variant="danger" onClick={() => doRemove(u.key, u.code)}>Remove</Btn>}
                            </>
                          )}
                          <Btn variant="ghost" onClick={() => setOpen(open === u.key ? null : u.key)}>
                            {open === u.key ? 'Hide' : 'Curriculum'}
                          </Btn>
                        </div>
                      </li>
                      {open === u.key && (
                        <li className="py-2 bg-[var(--surface-2)] border-l-2 border-[var(--border)] pl-3 text-xs text-[var(--muted)]">
                          <p><span className="text-slate-500">Programme:</span> {u.programmeName}</p>
                          <p><span className="text-slate-500">Catalogue block:</span> {u.term || '—'}</p>
                          <p><span className="text-slate-500">Credit hours:</span> {u.credits}</p>
                          <p><span className="text-slate-500">Assigned lecturer:</span> {lecturer || 'none yet'}</p>
                          {role === 'lecturer' && lecturer && (
                            <p className="text-emerald-700 mt-1">You are assigned to this unit — open Grades or Attendance to work on it.</p>
                          )}
                        </li>
                      )}
                    </Fragment>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      {assignFor && (
        <Modal title={`Assign lecturer — ${assignFor.code}`} onClose={() => setAssignFor(null)}>
          <p className="text-xs text-[var(--muted)]">{assignFor.title}</p>
          <Field label="Lecturer email (the account they sign in with)">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="lecturer@cctsrc.test" />
          </Field>
          <p className="text-xs text-slate-500">
            The lecturer must already have an account. They will see only their assigned units in Grades and Attendance.
          </p>
          <div className="flex gap-2 justify-end pt-3">
            <Btn variant="ghost" onClick={() => setAssignFor(null)}>Cancel</Btn>
            <Btn onClick={doAssign} disabled={assign.isPending}>{assign.isPending ? 'Assigning…' : 'Assign lecturer'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
