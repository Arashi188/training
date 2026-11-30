import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, BarChart3, Bell, BookOpen, CheckCircle2, ChevronRight, Clock, Flame, Heart, Settings2, Target } from 'lucide-react'
import { useTitle } from '../lib/titles'
import { useLmsStore } from '../store/useLmsStore'
import { useAuth } from '../lib/auth/useAuth'
import { courseLessonCount } from '../lib/readingTime'
import { useCourseCatalog } from '../lib/courses/useCourseCatalog'
import { claimStudentRecord } from '../lib/api/admin'
import { listMyCertificates, setScoreVisibility, type CertificateRow } from '../lib/api/certificates'
import { fetchMySavedCourses, removeCourseBookmark } from '../lib/api/portal'
import { fetchActiveLearnerCount, fetchLeaderboardThreshold } from '../lib/api/achievements'
import { fetchMyAnnouncements, markAnnouncementRead, readLocalReminder, writeLocalReminder, type Announcement } from '../lib/api/notifications'
import { patchMyPreferences } from '../lib/api/preferences'
import { computeStreak, last7Days } from '../lib/streak'
import { brand } from '../config/brand'
import type { Course } from '../types'

const SECTIONS = [
  { id: 'continue', label: 'Continue learning', icon: BookOpen },
  { id: 'saved', label: 'Saved courses', icon: Heart },
  { id: 'certificates', label: 'Completed & certificates', icon: Award },
  { id: 'stats', label: 'Stats & activity', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'achievements', label: 'Achievements', icon: Flame },
  { id: 'account', label: 'Account & study goals', icon: Settings2 },
] as const

type SectionId = (typeof SECTIONS)[number]['id']
type ProgressMap = Record<string, { completedLessonIds?: string[]; lastLessonId?: string }>

export function PortalPage() {
  useTitle('Learner hub')
  const { user } = useAuth()
  const [section, setSection] = useState<SectionId>('continue')
  const { courses, isError, error, refetch, fallbackAllowed } = useCourseCatalog() as any
  const progress = useLmsStore(s => s.progress)
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const orders = useLmsStore(s => s.orders)
  const coursesLoadError = !!isError && !fallbackAllowed
  const list = (courses || []) as Course[]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Your learning</p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[var(--ink)]">Welcome{user ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">Pick up where you left off, or explore a new course.</p>
        </div>
        <Link to="/courses" className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent)] px-5 font-semibold text-[var(--accent-contrast)]">Explore courses</Link>
      </div>

      <nav aria-label="Learner hub sections" data-testid="portal-tabs" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setSection(id)} data-testid={`portal-section-${id}`} aria-current={section === id ? 'page' : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${section === id ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'}`}>
            <Icon size={16} /> {label}
          </button>
        ))}
      </nav>

      {section === 'continue' && (coursesLoadError ? <HubError message={(error as any)?.message} onRetry={() => refetch?.()} /> : <ContinueLearning courses={list} progress={progress} purchases={purchases} enrollments={enrollments} />)}
      {section === 'saved' && (coursesLoadError ? <HubError message={(error as any)?.message} onRetry={() => refetch?.()} /> : <SavedCourses courses={list} />)}
      {section === 'certificates' && <CompletedCertificates courses={list} progress={progress} />}
      {section === 'stats' && <StatsActivity courses={list} progress={progress} purchases={purchases} enrollments={enrollments} />}
      {section === 'notifications' && <NotificationsSection />}
      {section === 'achievements' && <AchievementsSection courses={list} progress={progress} />}
      {section === 'account' && <AccountGoals orders={orders} />}
    </div>
  )
}

export default PortalPage

function HubError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-[var(--surface)] p-6">
      <h2 className="font-semibold text-[var(--ink)]">Could not load your courses</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{message || 'Please try again shortly.'}</p>
      <button type="button" onClick={onRetry} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm hover:bg-[var(--surface-2)]">Retry</button>
    </div>
  )
}

function courseMatchesId(course: Course, id: string): boolean {
  return course.id === id || course.slug === id || (course as any)._server?.dbId === id
}

function courseRows(courses: Course[], progress: ProgressMap, purchases: string[], enrollments: string[]) {
  return courses
    .filter(c => purchases.some(id => courseMatchesId(c, id)) || enrollments.some(id => courseMatchesId(c, id)))
    .map(c => {
      const flat = c.chapters.flatMap(ch => ch.lessons)
      const doneIds = progress[c.id]?.completedLessonIds || []
      const done = flat.filter(l => doneIds.includes(l.id)).length
      const total = courseLessonCount(c)
      const pct = total ? Math.round((done / total) * 100) : 0
      const next = flat.find(l => !doneIds.includes(l.id)) || flat[0]
      return { course: c, done, total, pct, next }
    })
    .sort((a, b) => b.pct - a.pct)
}

function ContinueLearning({ courses, progress, purchases, enrollments }: { courses: Course[]; progress: ProgressMap; purchases: string[]; enrollments: string[] }) {
  const rows = useMemo(() => courseRows(courses, progress, purchases, enrollments), [courses, progress, purchases, enrollments])
  const current = rows.find(r => r.pct < 100)
  if (!rows.length) return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
      <BookOpen className="mx-auto text-[var(--accent-text)]" size={28} />
      <h2 className="mt-3 text-lg font-semibold text-[var(--ink)]">Your first course is waiting</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-[var(--muted)]">Choose a certificate or diploma course and start reading. Free courses need no payment.</p>
      <Link to="/courses" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[var(--accent)] px-5 font-semibold text-[var(--accent-contrast)]">Browse courses</Link>
    </section>
  )
  return (
    <section className="space-y-4">
      {current && (
        <div className="rounded-xl bg-[#102a43] p-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">Continue learning</p>
          <div className="mt-2 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0"><h2 className="font-display text-2xl font-semibold">{current.course.title}</h2><p className="mt-1 text-sm text-slate-200">{current.next ? `Next: ${current.next.title}` : 'Ready for the assessment'} · {current.pct}% complete</p><div className="mt-3 h-2 w-full max-w-md overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${current.pct}%` }} /></div></div>
            {current.next && <Link to={`/learn/${current.course.slug}/${current.next.id}`} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] px-6 font-semibold text-[var(--ink)]">Resume course <ChevronRight size={16} className="ml-1" /></Link>}
          </div>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ course, done, total, pct, next }) => (
          <article key={course.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold leading-snug text-[var(--ink)]">{course.title}</h3><p className="mt-1 text-xs text-[var(--muted)]">{course.category} · {course.credentialType === 'diploma' ? 'Diploma' : 'Certificate'}</p></div><span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs font-semibold text-[var(--ink)]">{pct}%</span></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} /></div>
            <p className="mt-2 flex items-center gap-1 text-xs text-[var(--muted)]"><Clock size={13} /> {done}/{total} lessons</p>
            <Link to={next ? `/learn/${course.slug}/${next.id}` : `/courses/${course.slug}`} className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent-text)] hover:underline">{pct === 100 ? 'Review course' : next ? 'Continue' : 'View course'} <ChevronRight size={14} /></Link>
          </article>
        ))}
      </div>
    </section>
  )
}

function SavedCourses({ courses }: { courses: Course[] }) {
  const { user } = useAuth()
  const [rows, setRows] = useState<Array<{ course_id: string; created_at: string; db_course_id?: string }>>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const refresh = async () => { if (!user?.id) { setRows([]); setLoading(false); return } try { setLoading(true); setRows(await fetchMySavedCourses(user.id)); setError('') } catch (e: any) { setError(e?.message || 'Could not load saved courses.') } finally { setLoading(false) } }
  useEffect(() => { void refresh() }, [user?.id])
  const saved = rows.map(r => ({ course: courses.find(c => courseMatchesId(c, r.course_id)), record: r })).filter(x => x.course) as Array<{ course: Course; record: any }>
  return (
    <section className="space-y-4">
      <div><h2 className="text-lg font-semibold text-[var(--ink)]">Saved courses</h2><p className="text-sm text-[var(--muted)]">Bookmarked courses stay here until you are ready to start.</p></div>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {loading && <p className="text-sm text-[var(--muted)]">Loading saved courses…</p>}
      {!loading && saved.length === 0 && <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--muted)]">No saved courses yet. Use the bookmark on any course page to add one.</p>}
      {saved.map(({ course, record }) => (
        <article key={record.course_id} className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1"><Link to={`/courses/${course.slug}`} className="font-semibold text-[var(--ink)] hover:text-[var(--accent-text)]">{course.title}</Link><p className="mt-1 text-sm text-[var(--muted)]">{course.category} · {course.level} · {course.credentialType === 'diploma' ? 'Diploma' : 'Certificate'}</p></div>
          <div className="flex gap-2"><Link to={`/courses/${course.slug}`} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm hover:bg-[var(--surface-2)]">View</Link><button type="button" onClick={async () => { if (!user?.id) return; try { await removeCourseBookmark(user.id, record.db_course_id || record.course_id); await refresh() } catch (e: any) { setError(e?.message || 'Could not remove saved course.') } }} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm text-[var(--muted)] hover:bg-[var(--surface-2)]">Remove</button></div>
        </article>
      ))}
    </section>
  )
}

function CompletedCertificates({ courses, progress }: { courses: Course[]; progress: ProgressMap }) {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => { let alive = true; listMyCertificates().then(data => { if (alive) setRows(data) }).catch((e: any) => { if (alive) setError(e?.message || 'Could not load certificates.') }).finally(() => { if (alive) setLoading(false) }); return () => { alive = false } }, [])
  const toggleScore = async (cert: CertificateRow) => { const next = !cert.show_score; setRows(prev => prev.map(r => r.id === cert.id ? { ...r, show_score: next } : r)); try { await setScoreVisibility(cert.id, next) } catch { setRows(prev => prev.map(r => r.id === cert.id ? { ...r, show_score: !next } : r)); setError('Could not update score visibility.') } }
  const completed = courses.filter(c => { const ids = progress[c.id]?.completedLessonIds || []; const total = courseLessonCount(c); return total > 0 && ids.length >= total })
  return (
    <section className="space-y-4" data-testid="my-certificates">
      <div><h2 className="text-lg font-semibold text-[var(--ink)]">Completed &amp; certificates</h2><p className="text-sm text-[var(--muted)]">Your finished courses and issued credentials. Score display is your choice.</p></div>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-center gap-2"><CheckCircle2 size={18} className="text-emerald-700" /><h3 className="font-semibold text-[var(--ink)]">Completed courses</h3></div>{completed.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">No completed courses yet. Reach 100% of lessons to see them here.</p> : <ul className="mt-3 grid gap-2 sm:grid-cols-2">{completed.map(c => <li key={c.id} className="rounded-lg border border-[var(--border)] p-3 text-sm text-[var(--ink)]">{c.title}</li>)}</ul>}</div>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"><div className="flex items-center gap-2"><Award size={18} className="text-[var(--accent-text)]" /><h3 className="font-semibold text-[var(--ink)]">Issued certificates</h3></div>{loading && <p className="mt-2 text-sm text-[var(--muted)]">Loading certificates…</p>}{!loading && rows.length === 0 && <p className="mt-2 text-sm text-[var(--muted)]">No certificates issued yet. Complete a course and pass its assessment to claim one.</p>}{rows.map(cert => <div key={cert.id} className="mt-3 flex flex-col gap-3 rounded-lg border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-medium text-[var(--ink)]">{cert.course_title_snapshot}</p><p className="mt-1 font-mono text-xs text-[var(--muted)]">{cert.credential_code} · {new Date(cert.issued_at).toLocaleDateString()} · <span className={cert.status === 'valid' ? 'text-emerald-700' : 'text-rose-700'}>{cert.status}</span></p></div><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => void toggleScore(cert)} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-3 text-xs hover:bg-[var(--surface-2)]">Score {cert.show_score ? `${cert.score}% (visible)` : 'hidden'}</button><Link to={`/certificates/${cert.credential_code}`} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-3 text-sm hover:bg-[var(--surface-2)]">View</Link></div></div>)}</div>
    </section>
  )
}

function StatsActivity({ courses, progress, purchases, enrollments }: { courses: Course[]; progress: ProgressMap; purchases: string[]; enrollments: string[] }) {
  const activity = useLmsStore(s => s.activity)
  const rows = courseRows(courses, progress, purchases, enrollments)
  const lessons = rows.reduce((a, r) => a + r.done, 0)
  const streak = computeStreak(activity)
  const last7 = last7Days(activity)
  const seconds = last7.reduce((a, d) => a + d.seconds, 0)
  return (
    <section className="space-y-4">
      <div><h2 className="text-lg font-semibold text-[var(--ink)]">Stats &amp; activity</h2><p className="text-sm text-[var(--muted)]">Your personal study progress, kept private to your account.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Streak</p><p className="mt-1 text-2xl font-semibold">{streak.current} day{streak.current === 1 ? '' : 's'}</p></div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Lessons completed</p><p className="mt-1 text-2xl font-semibold">{lessons}</p></div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Active courses</p><p className="mt-1 text-2xl font-semibold">{rows.length}</p></div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Last 7 days</p><p className="mt-1 text-2xl font-semibold">{Math.round(seconds / 60)} min</p></div>
      </div>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"><h3 className="font-semibold text-[var(--ink)] mb-3">Last 7 days</h3><div className="grid grid-cols-7 gap-2">{last7.map(d => <div key={d.key} className="text-center"><div className="mx-auto h-20 w-full max-w-10 rounded bg-[var(--surface-2)] flex items-end overflow-hidden"><div className="w-full bg-[var(--accent)]" style={{ height: `${Math.max(8, Math.min(100, (d.seconds / 1200) * 100))}%`, opacity: d.seconds ? 1 : 0.2 }} /></div><p className="mt-1 text-[10px] text-[var(--muted)]">{d.key.slice(5)}</p></div>)}</div></div>
    </section>
  )
}

function NotificationsSection() {
  const { user } = useAuth()
  const [items, setItems] = useState<Announcement[]>([])
  const [reminder, setReminder] = useState(readLocalReminder())
  useEffect(() => { if (!user?.id) return; fetchMyAnnouncements(user.id).then(setItems).catch(() => setItems([])) }, [user?.id])
  const saveReminder = async (next: { enabled: boolean; time: string }) => {
    setReminder(next); writeLocalReminder(next)
    if (user?.id) await patchMyPreferences(user.id, { studyReminder: next }).catch(() => {})
  }
  return (
    <section className="space-y-4">
      <div><h2 className="text-lg font-semibold text-[var(--ink)]">Notifications &amp; study reminders</h2><p className="text-sm text-[var(--muted)]">Course announcements and your personal study reminder.</p></div>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h3 className="font-semibold text-[var(--ink)]">Study reminder</h3>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={reminder.enabled} onChange={e => void saveReminder({ ...reminder, enabled: e.target.checked })} /> Enable a daily study reminder</label>
        <label className="mt-3 block text-sm text-[var(--muted)]">Reminder time<input type="time" value={reminder.time} onChange={e => void saveReminder({ ...reminder, time: e.target.value })} className="mt-1 h-11 w-full max-w-xs rounded-lg border border-[var(--border)] px-3" /></label>
      </div>
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h3 className="font-semibold text-[var(--ink)]">Announcements</h3>
        {items.length === 0 ? <p className="mt-2 text-sm text-[var(--muted)]">No announcements right now.</p> : <div className="mt-3 space-y-3">{items.map(a => <article key={a.id} className="rounded-lg border border-[var(--border)] p-3"><div className="flex items-start justify-between gap-3"><div><p className="font-medium text-[var(--ink)]">{a.title}</p><p className="mt-1 text-sm text-[var(--muted)]">{a.body}</p></div>{!a.read && user?.id && <button type="button" className="text-xs text-[var(--accent-text)] underline" onClick={async () => { await markAnnouncementRead(user.id, a.id); setItems(prev => prev.map(x => x.id === a.id ? { ...x, read: true } : x)) }}>Mark read</button>}</div></article>)}</div>}
      </div>
    </section>
  )
}

function AchievementsSection({ courses, progress }: { courses: Course[]; progress: ProgressMap }) {
  const activity = useLmsStore(s => s.activity)
  const [active, setActive] = useState<number | null>(null)
  const [threshold, setThreshold] = useState(50)
  useEffect(() => { fetchActiveLearnerCount().then(setActive).catch(() => setActive(null)); fetchLeaderboardThreshold().then(setThreshold).catch(() => setThreshold(50)) }, [])
  const completed = courses.filter(c => { const ids = progress[c.id]?.completedLessonIds || []; const total = courseLessonCount(c); return total > 0 && ids.length >= total }).length
  const streak = computeStreak(activity)
  const gated = active == null || active < threshold
  return (
    <section className="space-y-4">
      <div><h2 className="text-lg font-semibold text-[var(--ink)]">Achievements &amp; community milestones</h2><p className="text-sm text-[var(--muted)]">Personal milestones are private. Community comparisons appear only when enough learners are active.</p></div>
      {gated ? (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <p className="font-semibold text-[var(--ink)]">Coming soon — community milestone not yet reached</p>
          <p className="mt-2 text-sm text-[var(--muted)]">To avoid empty or skewed leaderboards in small cohorts, community rankings are hidden until at least {threshold} active learners are participating.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"><p className="font-semibold text-[var(--ink)]">Community milestones are active</p><p className="mt-2 text-sm text-[var(--muted)]">Rankings are privacy-preserving and show no learner identities.</p></div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Completed courses</p><p className="mt-1 text-2xl font-semibold">{completed}</p></div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Study streak</p><p className="mt-1 text-2xl font-semibold">{streak.current}</p></div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Active learner threshold</p><p className="mt-1 text-2xl font-semibold">{threshold}</p></div>
      </div>
    </section>
  )
}

function AccountGoals({ orders }: { orders: any[] }) {
  const { user } = useAuth()
  const prefs = useLmsStore(s => s.preferences)
  const setPrefs = useLmsStore(s => s.setPreferences)
  const setTextSize = useLmsStore(s => s.setTextSize)
  const setFocusMode = useLmsStore(s => s.setFocusMode)
  const interests = prefs.interests || []
  const toggleInterest = (name: string) => { const next = interests.includes(name) ? interests.filter(i => i !== name) : [...interests, name]; setPrefs({ interests: next }) }
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-2"><Target size={18} className="text-[var(--accent-text)]" /><h2 className="font-semibold text-[var(--ink)]">Study goals</h2></div>
        <p className="mt-1 text-sm text-[var(--muted)]">Preferences are saved in this browser and applied in the reader.</p>
        <div className="mt-4"><p className="text-sm font-medium text-[var(--ink)]">Daily reading goal</p><div className="mt-2 flex gap-2">{[5, 10, 20].map(m => <button key={m} type="button" onClick={() => setPrefs({ dailyGoal: m })} className={`inline-flex min-h-11 items-center rounded-lg border px-4 text-sm ${(prefs.dailyGoal ?? 10) === m ? 'border-[var(--accent)] bg-[var(--surface-2)] font-semibold text-[var(--accent-text)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>{m} min</button>)}</div></div>
        <div className="mt-4"><p className="text-sm font-medium text-[var(--ink)]">Reader text size</p><div className="mt-2 flex gap-2">{(['s', 'm', 'l'] as const).map(s => <button key={s} type="button" onClick={() => setTextSize(s)} className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border text-sm ${prefs.textSize === s ? 'border-[var(--accent)] bg-[var(--surface-2)] font-semibold text-[var(--accent-text)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>{s.toUpperCase()}</button>)}</div></div>
        <label className="mt-4 flex items-center gap-2 text-sm text-[var(--ink)]"><input type="checkbox" checked={!!prefs.focusMode} onChange={e => setFocusMode(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />Distraction-free focus mode</label>
        <div className="mt-4"><p className="text-sm font-medium text-[var(--ink)]">Interests</p><div className="mt-2 flex flex-wrap gap-2">{['World religions', 'Interfaith dialogue', 'Ethics', 'Comparative study'].map(name => <button key={name} type="button" onClick={() => toggleInterest(name)} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs ${interests.includes(name) ? 'border-[var(--accent)] bg-[var(--surface-2)] text-[var(--accent-text)]' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}>{name}</button>)}</div></div>
      </div>
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-semibold text-[var(--ink)]">Account</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{user?.name} · {user?.email}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Link to="/account" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm hover:bg-[var(--surface-2)]">Manage account</Link><Link to="/orders" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm hover:bg-[var(--surface-2)]">Orders ({orders.length})</Link></div>
        </div>
        <ClaimRecordForm />
      </div>
    </section>
  )
}

function ClaimRecordForm() {
  const [studentId, setStudentId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const claim = async () => {
    setMessage('')
    if (!studentId.trim() || !code.trim()) { setMessage('Enter your student ID and claim code.'); return }
    try { setBusy(true); await claimStudentRecord(studentId.trim(), code.trim()); setMessage('Student record linked. Refreshing…'); window.location.reload() } catch (e: any) { setMessage(e?.message || 'Could not link student record.') } finally { setBusy(false) }
  }
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="font-semibold text-[var(--ink)]">Link an existing record</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">If you have a legacy student record, link it with the ID and one-time claim code you received.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2"><label className="text-xs text-[var(--muted)]">Student ID<input value={studentId} onChange={e => setStudentId(e.target.value)} placeholder="CCT/2026/0001" className="mt-1 h-11 w-full rounded-lg border border-[var(--border)] px-3 text-sm" /></label><label className="text-xs text-[var(--muted)]">Claim code<input value={code} onChange={e => setCode(e.target.value)} placeholder="One-time code" className="mt-1 h-11 w-full rounded-lg border border-[var(--border)] px-3 text-sm" /></label></div>
      <button type="button" onClick={() => void claim()} disabled={busy} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-[var(--ink)] px-4 text-sm text-white disabled:opacity-60">{busy ? 'Linking…' : 'Link record'}</button>
      {message && <p className="mt-2 text-xs text-[var(--muted)]">{message}</p>}
      <p className="mt-2 text-xs text-[var(--muted)]">Need help? Contact <a className="text-[var(--accent-text)] underline" href={`mailto:${brand.email}`}>{brand.email}</a>.</p>
    </div>
  )
}