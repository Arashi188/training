import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { useLmsStore } from '../store/useLmsStore'
import { useAuth } from '../lib/auth/useAuth'
import { brand } from '../config/brand'
import { courseLessonCount } from '../lib/readingTime'
import { computeTotal } from '../lib/logic'
import { useCourseCatalog } from '../lib/courses/useCourseCatalog'
import {
  DROP_REFUNDS, LATE_ABSENCE_EQUIVALENT, attendancePenalty, degreeClass, gpaOf,
  incompleteOverdue, letterFor, registrationWindow, daysLeftInWindow,
} from '../lib/academics'
import {
  REQUEST_TYPES, daysLeft, dueAt, isOverdue, requestLabel, statusLabel,
} from '../lib/requests'
import {
  useAnnouncements, useAttendance, useGrades, useHolds, useInvoices, usePayments,
  useRequests, useStudents, useSubmitRequest, useWithdrawRequest,
} from '../lib/admin/hooks'
import { claimStudentRecord } from '../lib/api/admin'
import type { GradeRow } from '../lib/admin/store'
import { fmtDate, fmtDateTime } from '../pages/admin/adminUi'
import { listMyCertificates, setScoreVisibility, type CertificateRow } from '../lib/api/certificates'
import { fetchMySavedCourses, removeCourseBookmark } from '../lib/api/portal'

// ───────────────────────────────────────────────── portal shell ───────────
export function PortalPage() {
  useTitle('Student Portal')
  const { user } = useAuth()
  const { courses, isError: coursesIsError, error: coursesError, refetch: refetchCourses, fallbackAllowed: coursesFallbackAllowed } = useCourseCatalog()
  const coursesLoadError = !!coursesIsError && !coursesFallbackAllowed
  const progress = useLmsStore(s => s.progress)
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const orders = useLmsStore(s => s.orders)
  const [tab, setTab] = useState('Overview')

  const students = useStudents()
  const gradesQ = useGrades()
  const attendanceQ = useAttendance()
  const announcementsQ = useAnnouncements()
  const requestsQ = useRequests()
  const invoicesQ = useInvoices()
  const paymentsQ = usePayments()
  const holdsQ = useHolds()
  const submitReq = useSubmitRequest()
  const withdrawReq = useWithdrawRequest()

  /** The student record behind this sign-in (matched by id, then email). */
  const me = useMemo(() => {
    const list = students.data ?? []
    const email = user?.email?.toLowerCase() ?? ''
    return list.find(s => s.id === user?.id) ?? list.find(s => s.email.toLowerCase() === email) ?? null
  }, [students.data, user])

  const myId = me?.id ?? ''
  const loading = students.isLoading || gradesQ.isLoading || attendanceQ.isLoading
    || announcementsQ.isLoading || requestsQ.isLoading || invoicesQ.isLoading || paymentsQ.isLoading

  /** Published grades only — drafts are invisible to students (§3.12). */
  const myGrades = useMemo(
    () => (gradesQ.data ?? []).filter(g => g.published && g.studentId === myId),
    [gradesQ.data, myId],
  )
  const myAttendance = useMemo(
    () => (attendanceQ.data ?? []).filter(a => a.studentId === myId),
    [attendanceQ.data, myId],
  )
  const myRequests = useMemo(
    () => (requestsQ.data ?? []).filter(r => r.studentId === myId),
    [requestsQ.data, myId],
  )
  const myInvoices = useMemo(
    () => (invoicesQ.data ?? []).filter(i => i.studentId === myId),
    [invoicesQ.data, myId],
  )
  const myPayments = useMemo(
    () => (paymentsQ.data ?? []).filter(p => p.studentId === myId),
    [paymentsQ.data, myId],
  )
  const myHold = (holdsQ.data ?? []).find(h => h.studentId === myId && h.active)
  const publishedAnnouncements = useMemo(
    () => (announcementsQ.data ?? []).filter(a => a.published),
    [announcementsQ.data],
  )

  const balance = useMemo(() => {
    const invoiced = myInvoices.filter(i => i.status !== 'void').reduce((s, i) => s + i.total, 0)
    const paid = myPayments.reduce((s, p) => s + p.amount, 0)
    return invoiced - paid
  }, [myInvoices, myPayments])

  /** Letter for a grade row, honouring W/I/AU overrides and the I→F 30-day rule. */
  const letterOf = (g: GradeRow): string => {
    const letter = g.letter ?? letterFor(computeTotal(g.ca, g.exam))
    return incompleteOverdue(g.gradedAt) && letter === 'I' ? 'F' : letter
  }

  const cgpa = gpaOf(myGrades.map(g => ({ units: g.units, letter: letterOf(g) })))

  const tabs = [
    'Overview', 'My learning', 'Saved courses', 'Grades & GPA', 'Attendance', 'Registration',
    'Requests', 'Fees & receipts', 'Timetable', 'Announcements', 'Orders', 'My certificates', 'Profile',
  ]

  const loadError = students.error ?? gradesQ.error ?? attendanceQ.error ?? announcementsQ.error
    ?? requestsQ.error ?? invoicesQ.error ?? paymentsQ.error ?? holdsQ.error ?? null

  const [claimStudentId, setClaimStudentId] = useState('')
  const [claimCode, setClaimCode] = useState('')
  const [claimBusy, setClaimBusy] = useState(false)
  const [claimMsg, setClaimMsg] = useState<string | null>(null)
  const doClaim = async () => {
    setClaimMsg(null)
    if (!claimStudentId.trim() || !claimCode.trim()) { setClaimMsg('Enter your student ID and claim code.'); return }
    try {
      setClaimBusy(true)
      await claimStudentRecord(claimStudentId.trim(), claimCode.trim())
      setClaimMsg('Student record linked. Refreshing…')
      window.location.reload()
    } catch (e: any) {
      setClaimMsg(e?.message || 'Could not link student record.')
    } finally {
      setClaimBusy(false)
    }
  }
  const missingRecord = !loading && !loadError && !me && (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 mb-4 space-y-3">
      <p>No student record is linked to this account yet. Admissions links your record once you are admitted, or you can link it with the student ID and one-time claim code provided to you.</p>
      <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
        <label className="text-xs">Student ID<input className="mt-1 w-full h-9 px-3 rounded-lg border border-amber-300 bg-[var(--surface)]" value={claimStudentId} onChange={e=>setClaimStudentId(e.target.value)} placeholder="CCT/2026/0001" /></label>
        <label className="text-xs">Claim code<input className="mt-1 w-full h-9 px-3 rounded-lg border border-amber-300 bg-[var(--surface)]" value={claimCode} onChange={e=>setClaimCode(e.target.value)} placeholder="One-time code" /></label>
        <button className="h-9 px-3 rounded-lg bg-[var(--ink)] text-white text-sm disabled:opacity-50" onClick={doClaim} disabled={claimBusy}>{claimBusy ? 'Linking…' : 'Link my student record'}</button>
      </div>
      {claimMsg && <p className="text-xs text-amber-900">{claimMsg}</p>}
      <p>Need help? Contact <a className="underline" href={`mailto:${brand.email}`}>{brand.email}</a>.</p>
    </div>
  )

  if (loading) {
    return <div className="py-10 text-center text-sm text-slate-500">Loading your portal…</div>
  }

  if (loadError) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-4 inline-block">
          Could not load your portal data: {loadError.message}
        </p>
        <div className="mt-3">
          <button onClick={() => window.location.reload()} className="h-10 px-4 rounded-lg border border-[var(--border)] text-sm">
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
        <div>
          <p className="text-sm text-slate-500">Student Portal</p>
          <h1 className="font-display text-3xl font-semibold text-[var(--ink)]">Welcome{user ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          {me && <p className="text-sm text-slate-500 mt-1">{me.programme} · {me.code ?? me.level}</p>}
        </div>
        <Link to="/courses" className="h-10 px-4 inline-flex items-center rounded-lg bg-[var(--ink)] text-white">Browse short courses</Link>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <aside className="lg:w-56 shrink-0">
          <nav className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 flex lg:flex-col gap-1 overflow-auto" data-testid="portal-tabs">
            {tabs.map(t => (
              <button key={t} onClick={() => setTab(t)} data-testid={`portal-tab-${t.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`}
                className={`text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap ${tab === t ? 'bg-[var(--ink)] text-white' : 'hover:bg-[var(--surface-2)] text-[var(--muted)]'}`}>
                {t}
              </button>
            ))}
          </nav>
        </aside>
        <section className="flex-1 min-w-0 space-y-4">
          {missingRecord && !['Overview', 'Timetable', 'Announcements', 'Orders', 'Profile', 'My learning'].includes(tab) && missingRecord}
          {tab === 'Overview' && (
            <Overview
              me={me} balance={balance} cgpa={cgpa}
              announcements={publishedAnnouncements} requests={myRequests}
              progress={progress} purchases={purchases} enrollments={enrollments} courses={courses}
            />
          )}
          {tab === 'My learning' && (
            coursesLoadError ? (
              <div className="bg-[var(--surface)] border border-rose-200 rounded-xl p-5">
                <h2 className="font-semibold mb-2">My learning</h2>
                <p className="text-[var(--ink)] font-medium mb-1">Unable to load short courses right now.</p>
                <p className="text-sm text-[var(--muted)] mb-3">{String((coursesError as any)?.message || 'Please check your connection and try again.')}</p>
                <button type="button" onClick={() => refetchCourses?.()} className="h-10 px-4 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--surface-2)]">Retry</button>
              </div>
            ) : (
              <MyLearning progress={progress} purchases={purchases} enrollments={enrollments} courses={courses} />
            )
          )}
          {tab === 'Saved courses' && <SavedCourses courses={courses} />}
          {tab === 'Grades & GPA' && <Grades grades={myGrades} letterOf={letterOf} cgpa={cgpa} me={me} />}
          {tab === 'Attendance' && <Attendance records={myAttendance} />}
          {tab === 'Registration' && <Registration />}
          {tab === 'Requests' && (
            <Requests
              requests={myRequests} me={me} submit={submitReq} withdraw={withdrawReq} studentId={myId}
            />
          )}
          {tab === 'Fees & receipts' && <Fees invoices={myInvoices} payments={myPayments} balance={balance} hold={myHold} me={me} />}
          {tab === 'Timetable' && <Timetable />}
          {tab === 'Announcements' && <Announcements items={publishedAnnouncements} />}
          {tab === 'Orders' && <Orders orders={orders} />}
          {tab === 'My certificates' && <MyCertificates />}
          {tab === 'Profile' && <Profile user={user} me={me} />}
        </section>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────── overview ─────────────
function Overview({ me, balance, cgpa, announcements, requests, progress, purchases, enrollments, courses = [] }: any) {
  const mine = courses.filter((c: any) => purchases.includes(c.id) || enrollments.includes(c.id))
  const inProg = mine.map((c: any) => {
    const total = courseLessonCount(c)
    const done = (progress[c.id]?.completedLessonIds || []).length
    const flat = c.chapters.flatMap((ch: any) => ch.lessons)
    const next = flat.find((l: any) => !(progress[c.id]?.completedLessonIds || []).includes(l.id)) || flat[0]
    return { c, done, total, pct: total ? Math.round((done / total) * 100) : 0, next }
  }).filter((x: any) => x.pct < 100)[0]
  const openRequests = requests.filter((r: any) => !['approved', 'denied', 'withdrawn'].includes(r.status)).length

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card title="Programme" value={me?.programme || 'Not linked'} />
        <Card title="CGPA" value={cgpa.toFixed(2)} sub={`of ${brand.gradingScale.type} (§3.12)`} />
        <Card title="Fee balance" value={`₦${Math.round(balance).toLocaleString()}`} sub={balance > 0 ? 'Settle to lift the hold' : 'Account settled'} />
        <Card title="Open requests" value={String(openRequests)} sub={`${announcements.length} announcement(s)`} />
      </div>
      {inProg && (
        <div className="bg-[var(--ink)] text-white rounded-xl p-5 flex flex-col sm:flex-row justify-between gap-3">
          <div>
            <p className="text-slate-200 text-sm">Continue learning</p>
            <h2 className="text-xl font-semibold">{inProg.c.title}</h2>
            <p className="text-slate-200 text-sm">Next: {inProg.next.title} · {inProg.pct}%</p>
          </div>
          <Link to={`/learn/${inProg.c.slug}/${inProg.next.id}`} className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-[#0b2a4a] font-semibold">Resume</Link>
        </div>
      )}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-2">Latest announcements</h2>
        {announcements.length === 0 && <p className="text-[var(--muted)]">No announcements yet.</p>}
        {announcements.slice(0, 3).map((a: any) => (
          <div key={a.id} className="py-2 border-t border-slate-100 first:border-0">
            <p className="font-medium">{a.title}</p>
            <p className="text-sm text-[var(--muted)]">{a.body}</p>
            <p className="text-xs text-slate-400 mt-0.5">{fmtDate(a.at)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function MyLearning({ progress, purchases, enrollments, courses = [] }: any) {
  const mine = courses.filter((c: any) => purchases.includes(c.id) || enrollments.includes(c.id)).map((c: any) => {
    const total = courseLessonCount(c)
    const done = (progress[c.id]?.completedLessonIds || []).length
    const flat = c.chapters.flatMap((ch: any) => ch.lessons)
    const next = flat.find((l: any) => !(progress[c.id]?.completedLessonIds || []).includes(l.id)) || flat[0]
    return { c, pct: total ? Math.round((done / total) * 100) : 0, next }
  })
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
      <h2 className="font-semibold mb-3">My learning</h2>
      {mine.length === 0
        ? <p className="text-[var(--muted)]">No enrolled short courses yet. <Link to="/courses" className="text-[var(--accent-text)] underline">Browse short courses</Link></p>
        : (
          <div className="space-y-3">
            {mine.map(({ c, pct, next }: any) => (
              <div key={c.id} className="border border-[var(--border)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{c.title}</p>
                  <p className="text-sm text-[var(--muted)]">{pct}% complete</p>
                </div>
                <Link to={`/learn/${c.slug}/${next.id}`} className="h-10 px-4 inline-flex items-center rounded-lg bg-[var(--ink)] text-white">Open</Link>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

// ─────────────────────────────────────────────── grades & GPA ─────────────
function Grades({ grades, letterOf, cgpa, me }: { grades: GradeRow[]; letterOf: (g: GradeRow) => string; cgpa: number; me: any }) {
  const bySession = useMemo(() => {
    const map = new Map<string, GradeRow[]>()
    for (const g of grades) map.set(g.session, [...(map.get(g.session) ?? []), g])
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [grades])

  const cls = degreeClass(cgpa)

  const printStatement = () => {
    const rows = bySession.map(([session, list]) => `
      <h3>${session}</h3>
      <table><thead><tr><th>Code</th><th>Course</th><th>Units</th><th>Score</th><th>Grade</th></tr></thead>
      <tbody>${list.map(g => {
        const special = !!g.letter && ['W', 'I', 'AU'].includes(g.letter)
        return `<tr><td>${g.unitCode}</td><td>${g.unitTitle}</td><td>${g.units}</td><td>${special ? '—' : computeTotal(g.ca, g.exam)}</td><td>${letterOf(g)}</td></tr>`
      }).join('')}</tbody></table>`).join('')
    const w = window.open('', '_blank', 'width=760,height=900')
    if (!w) return
    w.document.write(`<!doctype html><html><head><title>Statement of Result</title><style>
      body{font-family:Georgia,serif;margin:40px;color:#111;line-height:1.5}
      h1{font-size:20px;margin:0} h3{font-size:14px;margin:18px 0 6px;color:#444}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border-bottom:1px solid #ddd;padding:5px 6px;text-align:left}
      th{background:#f3f4f6} .muted{color:#666;font-size:12px}
      .brand{border-bottom:2px solid #0b2a4a;padding-bottom:8px;margin-bottom:14px}
      .tot{font-size:15px;font-weight:bold;margin-top:14px}
    </style></head><body>
      <div class="brand"><h1>${brand.shortName} — Statement of Result</h1>
      <div class="muted">Grades as published by the Registrar (§3.12)</div></div>
      <p class="muted"><b>Student:</b> ${me?.name ?? ''} · ${me?.code ?? ''} · ${me?.programme ?? ''}</p>
      ${rows}
      <p class="tot">CGPA: ${cgpa.toFixed(2)} / ${brand.gradingScale.type} — ${cls.label} (${cls.range})</p>
      <p class="muted">CGPA is advisory until graduation review (§3.16/§3.17).</p>
    </body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  return (
    <div className="space-y-4" data-testid="portal-grades">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h2 className="font-semibold">Grades & GPA</h2>
          <button onClick={printStatement} disabled={!grades.length} data-testid="portal-print-statement"
            className="h-9 px-4 rounded-lg border border-[var(--border)] text-sm disabled:opacity-50">
            Print statement
          </button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Published grades only · scale {brand.gradingScale.type} (A 80–100 = 4.0, §3.12). Incomplete “I” grades
          become “F” 30 days after the semester ends if the work is not submitted.
        </p>
        {!grades.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">No published grades yet.</p>}
        {bySession.map(([session, list]) => {
          const gpa = gpaOf(list.map(g => ({ units: g.units, letter: letterOf(g) })))
          return (
            <div key={session} className="mb-4">
              <div className="flex justify-between items-baseline">
                <h3 className="text-sm font-semibold text-[var(--muted)]">{session}</h3>
                <span className="text-xs text-slate-500">Semester GPA {gpa.toFixed(2)}</span>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b text-slate-500">
                      <th className="py-2">Code</th><th>Course</th><th>Units</th><th>Score</th><th>Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map(g => {
                      const special = !!g.letter && ['W', 'I', 'AU'].includes(g.letter)
                      const letter = letterOf(g)
                      return (
                        <tr key={g.id} className="border-b border-slate-100">
                          <td className="py-2">{g.unitCode}</td>
                          <td>{g.unitTitle}</td>
                          <td>{g.units}</td>
                          <td>{special ? '—' : computeTotal(g.ca, g.exam)}</td>
                          <td className={`font-medium ${letter === 'F' ? 'text-red-700' : ''}`}>{letter}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        })}
        {!!grades.length && (
          <div className="border-t border-slate-100 pt-3 text-sm space-y-1">
            <p><strong>CGPA:</strong> {cgpa.toFixed(2)} / {brand.gradingScale.type}</p>
            <p><strong>Class of degree (projected):</strong> {cls.label} <span className="text-slate-400">({cls.range})</span></p>
            <p className="text-xs text-slate-500">
              Probation (§3.16) below 2.0 undergraduate / 2.5 graduate; graduation minimum (§3.17) 1.5 / 2.5 —
              reviewed by staff, nothing changes automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

// ───────────────────────────────────────────────── attendance ─────────────
function Attendance({ records }: { records: { id: string; unitCode: string; date: string; status: string }[] }) {
  const byUnit = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; excused: number; late: number; dates: Set<string> }>()
    for (const r of records) {
      const e = map.get(r.unitCode) ?? { present: 0, absent: 0, excused: 0, late: 0, dates: new Set<string>() }
      e[r.status as 'present' | 'absent' | 'excused' | 'late'] += 1
      e.dates.add(r.date.slice(0, 10))
      map.set(r.unitCode, e)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [records])

  // Real month view: days this month with a recorded mark.
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstWeekday = new Date(year, month, 1).getDay()
  const markByDay = useMemo(() => {
    const map = new Map<number, string>()
    for (const r of records) {
      const d = new Date(r.date)
      if (d.getFullYear() === year && d.getMonth() === month) map.set(d.getDate(), r.status)
    }
    return map
  }, [records, year, month])

  const tone: Record<string, string> = {
    present: 'bg-emerald-100 border-emerald-300 text-emerald-800',
    absent: 'bg-red-100 border-red-300 text-red-800',
    late: 'bg-amber-100 border-amber-300 text-amber-800',
    excused: 'bg-sky-100 border-sky-300 text-sky-800',
  }

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-1">Attendance</h2>
        <p className="text-xs text-slate-500 mb-3">
          §3.7 — late arrivals count as 0.5 unexcused. 1–2 unexcused absences drop the grade one letter; 3 fail the
          course. Penalties are applied by staff.
        </p>
        {!byUnit.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">No attendance recorded yet.</p>}
        <div className="space-y-4">
          {byUnit.map(([code, s]) => {
            const total = s.present + s.absent + s.excused + s.late
            const unexcused = s.absent + s.late * LATE_ABSENCE_EQUIVALENT
            const percent = total ? Math.round(((s.present + s.late * LATE_ABSENCE_EQUIVALENT) / total) * 100) : 0
            const penalty = attendancePenalty(unexcused, 0)
            return (
              <div key={code}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium">{code}</span>
                  <span className="text-[var(--muted)]">{percent}% · {s.present} present, {s.absent} absent, {s.late} late, {s.excused} excused</span>
                </div>
                <div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden">
                  <div className={`h-full ${percent >= 75 ? 'bg-emerald-600' : percent >= 50 ? 'bg-amber-500' : 'bg-red-600'}`} style={{ width: `${percent}%` }} />
                </div>
                {unexcused > 0 && (
                  <p className={`text-xs mt-1 ${penalty.fail ? 'text-red-700' : penalty.dropOneLetter ? 'text-amber-700' : 'text-slate-500'}`}>
                    {penalty.message}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-3">{now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="grid grid-cols-7 gap-2 text-xs">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="font-medium text-slate-500 text-center">{d}</div>)}
          {Array.from({ length: firstWeekday }, (_, i) => <div key={`pad-${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(d => {
            const st = markByDay.get(d)
            return (
              <div key={d} className={`h-10 rounded-lg border flex flex-col items-center justify-center ${st ? tone[st] : 'border-[var(--border)] text-slate-500'}`}>
                <span>{d}</span>
                {st && <span className="text-[9px] leading-none capitalize">{st}</span>}
              </div>
            )
          })}
        </div>
        <p className="text-xs text-slate-500 mt-2">
          Green = present · amber = late (0.5) · red = absent · blue = excused. Blank days have no class recorded.
        </p>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────── registration ─────────────
function Registration() {
  const open = registrationWindow()
  const days = daysLeftInWindow()
  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-1">Registration windows (§3.8)</h2>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          {[
            { label: 'First semester (Fall)', window: 'July 1 – August 31', id: 'fall' },
            { label: 'Second semester (Spring)', window: 'November 1 – December 31', id: 'spring' },
          ].map(w => {
            const isOpen = open?.id === w.id
            return (
              <div key={w.id} className={`border rounded-lg p-3 ${isOpen ? 'border-emerald-300 bg-emerald-50' : 'border-[var(--border)] bg-[var(--surface-2)]'}`}>
                <p className="font-medium flex items-center gap-2">
                  {w.label}
                  {isOpen && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">Open</span>}
                </p>
                <p className="text-sm text-[var(--muted)]">Registration: {w.window}</p>
                {isOpen && <p className="text-xs text-slate-500 mt-1">{days} day{days === 1 ? '' : 's'} left in this window.</p>}
              </div>
            )
          })}
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Courses are added only in the first 7 calendar days of the semester, with written instructor + Dean approval.
          File a “Course add/drop” request under the Requests tab.
        </p>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-3">Add/drop refunds (§3.8)</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500 border-b border-[var(--border)]">
              <th className="py-2 pr-3">When dropped</th><th className="py-2 pr-3">Refund</th>
              <th className="py-2 pr-3">Transcript</th><th className="py-2">Grade</th>
            </tr>
          </thead>
          <tbody>
            {DROP_REFUNDS.map(t => (
              <tr key={t.days} className="border-b border-slate-100">
                <td className="py-2 pr-3">{t.days}</td>
                <td className="py-2 pr-3 font-medium">{t.refund}%</td>
                <td className="py-2 pr-3 text-[var(--muted)]">{t.notation}</td>
                <td className="py-2 text-[var(--muted)]">{t.grade}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────── requests ─────────────
function Requests({ requests, me, submit, withdraw, studentId }: {
  requests: any[]
  me: any
  submit: ReturnType<typeof useSubmitRequest>
  withdraw: ReturnType<typeof useWithdrawRequest>
  studentId: string
}) {
  const pushToast = useLmsStore(s => s.pushToast)
  const [type, setType] = useState('transcript')
  const [subject, setSubject] = useState('')
  const [details, setDetails] = useState('')

  const file = () => {
    if (!me) { pushToast('No student record linked to this account yet', 'error'); return }
    if (!subject.trim()) { pushToast('Enter a subject', 'error'); return }
    submit.mutate(
      { type, subject: subject.trim(), details: details.trim(), studentId },
      {
        onSuccess: () => { setSubject(''); setDetails(''); pushToast('Request submitted — you will see the decision here', 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not submit the request', 'error'),
      },
    )
  }

  const doWithdraw = (id: string) => {
    if (!window.confirm('Withdraw this request?')) return
    withdraw.mutate(id, {
      onSuccess: () => pushToast('Request withdrawn', 'success'),
      onError: (err: Error) => pushToast(err.message || 'Could not withdraw the request', 'error'),
    })
  }

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-1">File a request</h2>
        <p className="text-xs text-slate-500 mb-3">
          Appeals must be filed within 30 days of grade posting; extensions are decided within 10 business days
          (max 4 weeks undergraduate / 8 weeks graduate); transcripts take 5–7 business days and are withheld while a
          balance hold is active (§3.5/§3.15).
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="block text-[var(--muted)] mb-1">Type</span>
            <select className="w-full h-9 px-3 rounded-lg border border-[var(--border)] text-sm bg-[var(--surface)]" value={type} onChange={e => setType(e.target.value)}>
              {REQUEST_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <label className="text-sm">
            <span className="block text-[var(--muted)] mb-1">Subject</span>
            <input className="w-full h-9 px-3 rounded-lg border border-[var(--border)] text-sm" value={subject}
              onChange={e => setSubject(e.target.value)} placeholder="e.g. Official transcript (1 copy)" />
          </label>
          <label className="text-sm sm:col-span-2">
            <span className="block text-[var(--muted)] mb-1">Details</span>
            <textarea className="w-full px-3 py-2 rounded-lg border border-[var(--border)] text-sm" rows={3} value={details}
              onChange={e => setDetails(e.target.value)} placeholder="Include unit, semester and any documentation reference." />
          </label>
        </div>
        <div className="flex justify-end mt-2">
          <button onClick={file} disabled={submit.isPending}
            className="h-10 px-5 rounded-lg bg-[var(--ink)] text-white text-sm disabled:opacity-50">
            {submit.isPending ? 'Submitting…' : 'Submit request'}
          </button>
        </div>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-3">My requests</h2>
        {!requests.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">You have not filed any requests yet.</p>}
        <div className="space-y-3">
          {requests.map(r => {
            const decided = ['approved', 'denied', 'withdrawn'].includes(r.status)
            const overdue = isOverdue(r)
            const left = daysLeft(r)
            return (
              <div key={r.id} className={`border rounded-xl p-4 ${overdue ? 'border-red-200 bg-red-50/40' : 'border-[var(--border)]'}`}>
                <div className="flex flex-wrap justify-between gap-2 items-start">
                  <div>
                    <p className="font-medium">{requestLabel(r.type)} — {r.subject}</p>
                    <p className="text-xs text-slate-500">Filed {fmtDateTime(r.submittedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      r.status === 'approved' ? 'bg-emerald-100 text-emerald-800'
                        : r.status === 'denied' ? 'bg-red-100 text-red-800'
                          : r.status === 'withdrawn' ? 'bg-[var(--surface-2)] text-[var(--muted)]'
                            : 'bg-amber-100 text-amber-800'
                    }`}>
                      {statusLabel(r.status)}
                    </span>
                    {!decided && (
                      <button onClick={() => doWithdraw(r.id)} className="text-xs text-slate-500 underline">Withdraw</button>
                    )}
                  </div>
                </div>
                {r.details && <p className="text-sm text-[var(--muted)] mt-1">{r.details}</p>}
                {!decided && (
                  <p className={`text-xs mt-2 ${overdue ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
                    Decision due {fmtDateTime(dueAt(r.type, r.submittedAt))} · {overdue ? `${Math.abs(left)} day(s) overdue` : `${left} day(s) left`}
                  </p>
                )}
                {r.decisionNotes && (
                  <p className="text-xs mt-2 text-[var(--muted)] border-t border-slate-100 pt-2">
                    <strong>Decision:</strong> {r.decisionNotes}
                    {r.decidedAt && <span className="text-slate-400"> — {fmtDateTime(r.decidedAt)}</span>}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────── fees & receipts ───────────
function Fees({ invoices, payments, balance, hold, me }: {
  invoices: any[]
  payments: any[]
  balance: number
  hold: any
  me: any
}) {
  const pushToast = useLmsStore(s => s.pushToast)

  const printReceipt = (p: any) => {
    const inv = invoices.find((i: any) => i.id === p.invoiceId)
    const w = window.open('', '_blank', 'width=640,height=760')
    if (!w) { pushToast('Allow pop-ups to print receipts', 'error'); return }
    w.document.write(`<!doctype html><html><head><title>${p.receiptNumber}</title><style>
      body{font-family:Georgia,serif;color:#111;margin:40px;line-height:1.5}
      h1{font-size:20px;margin:0 0 4px} .muted{color:#666;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
      td{padding:6px 0;border-bottom:1px solid #ddd} .r{text-align:right}
      .tot{font-size:16px;font-weight:bold} .foot{margin-top:24px;font-size:11px;color:#666}
      .brand{border-bottom:2px solid #0b2a4a;padding-bottom:8px;margin-bottom:16px}
    </style></head><body>
      <div class="brand"><h1>${brand.shortName}</h1><div class="muted">Official Receipt — manual payment</div></div>
      <table>
        <tr><td>Receipt number</td><td class="r"><b>${p.receiptNumber}</b></td></tr>
        <tr><td>Date</td><td class="r">${fmtDate(p.paidAt)}</td></tr>
        <tr><td>Received from</td><td class="r">${me?.name ?? ''}</td></tr>
        <tr><td>Against invoice</td><td class="r">${inv ? `${inv.number} — ${inv.title}` : '—'}</td></tr>
        <tr><td>Method</td><td class="r">${String(p.method).replace('_', ' ')}</td></tr>
        <tr><td>Reference</td><td class="r">${p.reference || '—'}</td></tr>
        <tr><td class="tot">Amount received</td><td class="r tot">₦${Math.round(p.amount).toLocaleString()}</td></tr>
      </table>
      <p class="foot">Generated by the CCTSRC finance dashboard. Retain for your records.</p>
    </body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  const printStatement = () => {
    const w = window.open('', '_blank', 'width=760,height=900')
    if (!w) return
    w.document.write(`<!doctype html><html><head><title>Fee statement</title><style>
      body{font-family:Georgia,serif;margin:40px;color:#111;line-height:1.5}
      h1{font-size:20px;margin:0} table{width:100%;border-collapse:collapse;font-size:13px;margin-top:14px}
      th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left} th{background:#f3f4f6}
      .r{text-align:right} .brand{border-bottom:2px solid #0b2a4a;padding-bottom:8px;margin-bottom:14px}
      .muted{color:#666;font-size:12px} .tot{font-size:15px;font-weight:bold;margin-top:14px}
    </style></head><body>
      <div class="brand"><h1>${brand.shortName} — Fee Statement</h1><div class="muted">${me?.name ?? ''} · ${me?.programme ?? ''}</div></div>
      <table><thead><tr><th>Invoice</th><th>Title</th><th class="r">Total</th><th class="r">Paid</th><th class="r">Balance</th><th>Status</th></tr></thead>
      <tbody>${invoices.map((i: any) => `<tr><td>${i.number}</td><td>${i.title}</td><td class="r">₦${i.total.toLocaleString()}</td><td class="r">₦${i.paid.toLocaleString()}</td><td class="r">₦${(i.total - i.paid).toLocaleString()}</td><td>${i.status}</td></tr>`).join('')}</tbody></table>
      <p class="tot">Balance: ₦${Math.round(balance).toLocaleString()} ${balance <= 0 ? '(settled)' : '(outstanding — transcripts/diplomas withheld, §3.5)'}</p>
      <table><thead><tr><th>Receipt</th><th>Date</th><th>Method</th><th class="r">Amount</th></tr></thead>
      <tbody>${payments.map((p: any) => `<tr><td>${p.receiptNumber}</td><td>${fmtDate(p.paidAt)}</td><td>${String(p.method).replace('_', ' ')}</td><td class="r">₦${p.amount.toLocaleString()}</td></tr>`).join('')}</tbody></table>
    </body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
          <p className="text-sm text-[var(--muted)]">Balance</p>
          <p className={`font-semibold mt-1 ${balance > 0 ? 'text-red-700' : 'text-emerald-700'}`}>₦{Math.round(balance).toLocaleString()}</p>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
          <p className="text-sm text-[var(--muted)]">Account status</p>
          <p className="font-semibold mt-1">{hold ? 'On hold' : balance > 0 ? 'Payment due' : 'Clear'}</p>
          {hold && <p className="text-xs text-red-600 mt-1">{hold.reason}</p>}
        </div>
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex items-end">
          <button onClick={printStatement} disabled={!invoices.length}
            className="h-10 px-4 rounded-lg border border-[var(--border)] text-sm disabled:opacity-50">
            Print fee statement
          </button>
        </div>
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-3">Invoices</h2>
        {!invoices.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">No invoices yet.</p>}
        {!!invoices.length && (
          <div className="overflow-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Invoice</th><th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3 text-right">Total</th><th className="py-2 pr-3 text-right">Paid</th>
                  <th className="py-2 pr-3 text-right">Balance</th><th className="py-2">Due</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((i: any) => (
                  <tr key={i.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-mono text-xs">{i.number}</td>
                    <td className="py-2 pr-3">{i.title}</td>
                    <td className="py-2 pr-3 text-right">₦{i.total.toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right text-[var(--muted)]">₦{i.paid.toLocaleString()}</td>
                    <td className={`py-2 pr-3 text-right font-medium ${i.total - i.paid > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      ₦{(i.total - i.paid).toLocaleString()}
                    </td>
                    <td className="py-2 text-[var(--muted)] whitespace-nowrap">{fmtDate(i.dueDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
        <h2 className="font-semibold mb-3">Receipts</h2>
        {!payments.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">No payments recorded yet.</p>}
        {!!payments.length && (
          <ul className="divide-y divide-slate-100">
            {payments.map((p: any) => (
              <li key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium font-mono text-xs sm:text-sm">{p.receiptNumber}</p>
                  <p className="text-xs text-slate-500">{fmtDate(p.paidAt)} · {String(p.method).replace('_', ' ')}{p.reference ? ` · ${p.reference}` : ''}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">₦{p.amount.toLocaleString()}</span>
                  <button onClick={() => printReceipt(p)} className="h-9 px-3 rounded-lg border border-[var(--border)] text-xs">Print</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500 mt-3">
          Payments are recorded manually by the finance office (§3.5 — no online payment). 3–4 interest-free
          installments are available on request.
        </p>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────── timetable ────────────
function Timetable() {
  // Days/times are not fixed in the prospectus — exact dates are published annually
  // on Eskooly and in the Academic Catalog (Prospectus §3.2).
  const rows = [
    { day: 'Live class session', mode: 'Zoom (synchronous)', time: 'As scheduled for your programme', note: 'Distance and working students; video on required' },
    { day: 'On-campus session', mode: 'Campus', time: 'As scheduled for your programme', note: 'Residential students; lectures, practicum, spiritual formation' },
    { day: 'Campus/Online intensive', mode: 'Hybrid', time: 'January, June & August (3–5 days)', note: 'Lectures, exams, community worship/dialogue, networking' },
    { day: 'Eskooly check-in', mode: 'LMS', time: 'At least every 48 hours', note: 'Course materials, assignments, quizzes, grades' },
  ]
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
      <h2 className="font-semibold mb-3">Weekly rhythm</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        {rows.map(r => (
          <div key={r.day} className="border border-[var(--border)] rounded-xl p-4">
            <p className="font-medium">{r.day} <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-2)] ml-1">{r.mode}</span></p>
            <p className="text-sm text-[var(--muted)]">{r.time}</p>
            <p className="text-sm text-[var(--muted)]">{r.note}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500 mt-3">Exact dates are published annually on Eskooly and in the Academic Catalog.</p>
    </div>
  )
}

// ─────────────────────────────────────────────── announcements ────────────
function Announcements({ items }: { items: any[] }) {
  const [read, setRead] = useState<Set<string>>(new Set())
  const mark = (id: string) => setRead(prev => new Set(prev).add(id))
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
      <h2 className="font-semibold mb-3">Announcements</h2>
      {!items.length && <p className="text-[var(--muted)] text-sm py-4 text-center border border-dashed border-[var(--border)] rounded-lg">No announcements yet.</p>}
      <div className="space-y-2">
        {items.map(a => (
          <button key={a.id} onClick={() => mark(a.id)}
            className={`w-full text-left border rounded-xl p-4 ${read.has(a.id) ? 'border-[var(--border)]' : 'border-indigo-200 bg-[var(--surface-2)]/40'}`}>
            <div className="flex justify-between gap-2">
              <p className="font-medium">{a.title}</p>
              <span className="text-xs text-slate-500 shrink-0">{read.has(a.id) ? 'Read' : 'Unread'} · {fmtDate(a.at)}</span>
            </div>
            <p className="text-sm text-[var(--muted)] mt-1">{a.body}</p>
            {a.target !== 'all' && <p className="text-xs text-slate-400 mt-1">For: {a.target}</p>}
          </button>
        ))}
      </div>
    </div>
  )
}

function Orders({ orders }: any) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
      <h2 className="font-semibold mb-3">Orders</h2>
      {(!orders || orders.length === 0)
        ? <p className="text-[var(--muted)]">No orders yet.</p>
        : (
          <div className="space-y-2">
            {orders.map((o: any) => (
              <Link key={o.id} to={`/orders/${o.id}`} className="block border border-[var(--border)] rounded-lg p-3 hover:bg-[var(--surface-2)]">
                <p className="font-medium">{o.id}</p>
                <p className="text-sm text-[var(--muted)]">{o.items.map((i: any) => i.title).join(', ')}</p>
              </Link>
            ))}
          </div>
        )}
    </div>
  )
}

function Profile({ user, me }: any) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
      <h2 className="font-semibold mb-3">Profile</h2>
      <p className="text-[var(--muted)] mb-1"><strong>Name:</strong> {user?.name}</p>
      <p className="text-[var(--muted)] mb-1"><strong>Email:</strong> {user?.email}</p>
      {me && (
        <>
          <p className="text-[var(--muted)] mb-1"><strong>Student ID:</strong> {me.code || '—'}</p>
          <p className="text-[var(--muted)] mb-1"><strong>Programme:</strong> {me.programme}</p>
          <p className="text-[var(--muted)] mb-1"><strong>Status:</strong> {me.status}</p>
          <p className="text-[var(--muted)] mb-1"><strong>Advisor:</strong> {me.advisor || '—'}</p>
        </>
      )}
      <Link to="/account" className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)] mt-2">Manage account settings</Link>
    </div>
  )
}

function Card({ title, value, sub }: { title: string; value: string; sub?: string }) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <p className="font-semibold text-[var(--ink)] mt-1">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  )
}

function SavedCourses({ courses = [] }: { courses: any[] }) {
  const { user } = useAuth()
  const [rows, setRows] = useState<Array<{ course_id: string; created_at: string }>>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const refresh = async () => {
    if (!user?.id) { setRows([]); setLoading(false); return }
    try {
      setLoading(true)
      const data = await fetchMySavedCourses(user.id)
      setRows(data)
      setError('')
    } catch (e: any) {
      setError(e?.message || 'Could not load saved courses.')
    } finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [user?.id])
  const saved = rows.map(r => courses.find(c => c.id === r.course_id)).filter(Boolean) as any[]
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">Saved courses</h2>
        <p className="text-sm text-[var(--muted)]">Bookmark courses to study later.</p>
      </div>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {loading && <p className="text-sm text-[var(--muted)]">Loading saved courses…</p>}
      {!loading && saved.length === 0 && <p className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">No saved courses yet. Browse the catalog and save courses you want to study later.</p>}
      {saved.map((c: any) => (
        <div key={c.id} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <Link to={`/courses/${c.slug}`} className="font-semibold text-[var(--ink)] hover:text-[var(--accent-text)]">{c.title}</Link>
            <p className="text-sm text-[var(--muted)]">{c.category} · {c.level} · {c.credentialType === 'diploma' ? 'Diploma' : 'Certificate'}</p>
          </div>
          <div className="flex gap-2">
            <Link to={`/courses/${c.slug}`} className="h-9 px-3 inline-flex items-center rounded-lg border border-[var(--border)] text-sm">View</Link>
            <button onClick={async () => { if (!user?.id) return; await removeCourseBookmark(user.id, c.id); await refresh() }} className="h-9 px-3 rounded-lg border border-rose-200 text-sm text-rose-700">Remove</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function MyCertificates() {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    listMyCertificates().then(r => { if (!cancelled) setRows(r) }).catch(e => { if (!cancelled) setError(e?.message || 'Could not load certificates.') })
    return () => { cancelled = true }
  }, [])
  return (
    <div className="space-y-4" data-testid="my-certificates">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">My certificates</h2>
        <p className="text-sm text-[var(--muted)]">Short-course completion certificates issued by CCTSRC.</p>
      </div>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {!error && rows.length === 0 && <p className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--muted)]">No certificates issued yet.</p>}
      {rows.map(c => (
        <div key={c.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-[var(--ink)]">{c.course_title_snapshot}</p>
              <p className="mt-1 font-mono text-xs text-[var(--muted)]">{c.credential_code}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">Issued {fmtDate(c.issued_at)} · {c.status}</p>
            </div>
            <div className="flex gap-2">
              <Link to={`/certificates/${c.credential_code}`} className="h-9 px-3 inline-flex items-center rounded-lg border border-[var(--border)] text-sm text-[var(--ink)]">View</Link>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
                <input type="checkbox" checked={c.show_score} onChange={async e => {
                  const next = e.target.checked
                  setRows(prev => prev.map(r => r.id === c.id ? { ...r, show_score: next } : r))
                  try { await setScoreVisibility(c.id, next) } catch { setError('Could not update score visibility.') }
                }} /> Show score
              </label>
            </div>
          </div>
        </div>
      ))}
      <p className="text-xs text-[var(--muted)]">Certificate of completion for a short course issued by CCTSRC. It is not an academic degree or diploma.</p>
    </div>
  )
}
