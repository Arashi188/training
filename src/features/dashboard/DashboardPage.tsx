import { Link } from 'react-router-dom'
import { Flame, Clock, CheckCircle2, BookOpen, Trophy, ArrowRight } from 'lucide-react'
import { useLmsStore } from '../../store/useLmsStore'
import { computeStreak, last7Days } from '../../lib/streak'
import { courseLessonCount } from '../../lib/readingTime'
import { formatDate, formatNGN } from '../../lib/format'
import { useAuth } from '../../lib/auth/useAuth'
import { CourseCover } from '../../components/ui/CourseCover'
import { useTitle } from '../../lib/titles'
import { useCourseCatalog } from '../../lib/courses/useCourseCatalog'

export function DashboardPage() {
  useTitle('Dashboard')
  const { courses, isError, error, refetch, fallbackAllowed } = useCourseCatalog()
  const coursesLoadError = !!isError && !fallbackAllowed
  const { user } = useAuth()
  const purchases = useLmsStore(s=>s.purchases)
  const enrollments = useLmsStore(s=>s.enrollments)
  const progress = useLmsStore(s=>s.progress)
  const activity = useLmsStore(s=>s.activity)
  const quizAnswers = useLmsStore(s=>s.quizAnswers)
  const orders = useLmsStore(s=>s.orders)
  const prefs = useLmsStore(s=>s.preferences)
  const streak = computeStreak(activity)
  const days = last7Days(activity)
  const weekSeconds = days.reduce((s,d)=>s+d.seconds,0)
  const lessonsCompleted = Object.values(progress).reduce((s,p)=>s+p.completedLessonIds.length,0)
  const mine = courses.filter(c=> purchases.includes(c.id) || enrollments.includes(c.id))
  const inProgress = mine.map(c=>{
    const total = courseLessonCount(c)
    const done = (progress[c.id]?.completedLessonIds ?? []).length
    const pct = total? Math.round((done/total)*100):0
    const flat = c.chapters.flatMap(ch=>ch.lessons)
    const next = flat.find(l=> !(progress[c.id]?.completedLessonIds ?? []).includes(l.id)) || flat[flat.length-1]
    const last = (progress[c.id] as any)?.lastLessonId
    const resume = flat.find(l=>l.id===last) || next
    return { c, total, done, pct, next, resume }
  }).filter(x=> x.done < x.total).sort((a,b)=> (b.done - a.done))

  const lastCourse = inProgress[0]
  const completedModules: { title: string; subtitle: string }[] = []
  courses.forEach(c=>{
    const doneIds = progress[c.id]?.completedLessonIds ?? []
    c.chapters.forEach(ch=>{ if(ch.lessons.length>0 && ch.lessons.every(l=>doneIds.includes(l.id))) completedModules.push({ title: ch.title, subtitle: `${c.title} · Chapter completed` }) })
    if (courseLessonCount(c)>0 && doneIds.length === courseLessonCount(c)) completedModules.push({ title: c.title, subtitle: 'Course completed' })
  })
  let qTotal = 0, qCorrect = 0
  Object.values(quizAnswers).forEach(a=>{ if(a.checked){ qTotal++; if(a.correct) qCorrect++ } })
  const avgQuiz = qTotal ? Math.round((qCorrect/qTotal)*100) : null
  const maxSec = Math.max(600, ...days.map(d=>d.seconds))
  const fmtDur = (sec:number)=>{ const m=Math.round(sec/60); if(m<60) return `${m}m`; const h=Math.floor(m/60); return `${h}h ${m%60}m` }
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const goalMin = prefs.dailyGoal ?? 10
  // today's seconds reflected via todayMin below
  const todayKeyStr = (()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`})()
  const todayMin = Math.round(((activity[todayKeyStr]?.studySeconds ?? 0))/60)
  const goalPct = Math.min(100, Math.round((todayMin/goalMin)*100))
  const interests = prefs.interests && prefs.interests.length ? prefs.interests : []
  const recommended = courses.filter(c=> !purchases.includes(c.id) && !enrollments.includes(c.id) && (interests.length===0 || interests.includes(c.category))).slice(0,4)
  const isNew = mine.length===0 && lessonsCompleted===0 && orders.length===0

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div><h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">{greet}{user?`, ${user.name.split(' ')[0]}`:''}</h1><p className="text-[var(--muted)]">Track your reading, progress, and purchases.</p></div>
        <div className="flex items-center gap-3 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3">
          <svg viewBox="0 0 36 36" className="h-12 w-12"><circle cx="18" cy="18" r="15" fill="none" stroke="#e2e8f0" strokeWidth="4"/><circle cx="18" cy="18" r="15" fill="none" stroke="#4f46e5" strokeWidth="4" strokeDasharray={`${goalPct*0.942} 100`} strokeLinecap="round" transform="rotate(-90 18 18)"/></svg>
          <div><p className="text-sm font-medium">Daily goal</p><p className="text-xs text-[var(--muted)]">{todayMin} / {goalMin} min today</p></div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat icon={<Flame className="text-amber-600"/>} label="Study streak" value={`${streak.current} day${streak.current===1?'':'s'}`} sub={`Longest ${streak.longest}`} />
        <Stat icon={<Clock className="text-sky-600"/>} label="Time this week" value={fmtDur(weekSeconds)} sub="Last 7 days" />
        <Stat icon={<CheckCircle2 className="text-emerald-600"/>} label="Lessons completed" value={String(lessonsCompleted)} sub="All time" />
        <Stat icon={<BookOpen className="text-[var(--accent-text)]"/>} label="Courses in progress" value={String(inProgress.length)} sub="Active now" />
      </div>

      {coursesLoadError && (
        <div className="bg-[var(--surface)] border border-rose-200 rounded-xl p-5">
          <p className="text-[var(--ink)] font-medium mb-1">Unable to load course content right now.</p>
          <p className="text-sm text-[var(--muted)] mb-3">{String((error as any)?.message || 'Please check your connection and try again.')}</p>
          <button type="button" onClick={() => refetch?.()} className="h-10 px-4 rounded-lg border border-[var(--border)] text-sm hover:bg-[var(--surface-2)]">Retry</button>
        </div>
      )}

      {!coursesLoadError && lastCourse && <section className="bg-[var(--accent)] text-white rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><p className="text-indigo-100 text-sm mb-1">Continue where you left off</p><h2 className="text-xl font-semibold mb-1">{lastCourse.c.title}</h2><p className="text-indigo-100">Next: {lastCourse.resume.title} · {lastCourse.pct}% complete</p></div><Link to={`/learn/${lastCourse.c.slug}/${lastCourse.resume.id}`} className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-[var(--surface)] text-[var(--accent-text)] font-medium hover:bg-[var(--surface-2)] shrink-0">Resume lesson <ArrowRight size={16} className="ml-1"/></Link></section>}

      {!coursesLoadError && isNew && <div className="bg-[var(--surface-2)] border border-indigo-200 rounded-xl p-6 text-center"><h2 className="text-lg font-semibold text-indigo-900 mb-1">Welcome to CCTSRC</h2><p className="text-indigo-800 mb-4">Start by exploring a course and reading your first lesson. Your streak and study time will appear here.</p><Link to="/courses" className="inline-flex h-11 px-5 items-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Browse courses</Link></div>}

      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
          <h2 className="text-lg font-semibold mb-4">Weekly activity</h2>
          <div className="flex items-end gap-2 sm:gap-3 h-40">{days.map(d=>{ const h=Math.max(6, Math.round((d.seconds/maxSec)*100)); return <div key={d.key} className="flex-1 flex flex-col items-center gap-1 group relative"><div className="absolute -top-8 hidden group-hover:block group-focus-within:block bg-slate-900 text-white text-xs px-2 py-1 rounded whitespace-nowrap">{fmtDur(d.seconds)}</div><button className="w-full bg-indigo-100 hover:bg-indigo-200 rounded-md transition-colors" style={{height:`${h}%`}} aria-label={`${d.label}: ${fmtDur(d.seconds)}`}><div className="w-full h-full bg-[var(--surface-2)]0/70 rounded-md"/></button><span className="text-xs text-[var(--muted)]">{d.label}</span></div>})}</div>
        </section>
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-3">Quiz performance</h2><div className="flex items-center gap-3 mb-2"><Trophy className="text-amber-600"/><div><p className="text-2xl font-semibold">{avgQuiz===null?'—':`${avgQuiz}%`}</p><p className="text-sm text-[var(--muted)]">Average score</p></div></div><p className="text-sm text-[var(--muted)]">{qTotal} question{qTotal===1?'':'s'} answered.</p></section>
      </div>

      {!coursesLoadError && (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
          <h2 className="text-lg font-semibold mb-4">Continue learning</h2>
          {inProgress.length===0 ? <p className="text-[var(--muted)]">No courses in progress yet. <Link to="/courses" className="text-[var(--accent-text)] underline">Browse courses</Link> to begin.</p> : <div className="space-y-3">{inProgress.map(({c,pct,next})=> <div key={c.id} className="border border-[var(--border)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"><CourseCover course={c} className="h-16 w-24 shrink-0"/><div className="flex-1 min-w-0"><Link to={`/courses/${c.slug}`} className="font-semibold text-[var(--ink)] hover:text-[var(--accent-text)]">{c.title}</Link><p className="text-sm text-[var(--muted)]">Next: {next.title}</p><div className="mt-2 flex items-center gap-3"><div className="flex-1 h-2 bg-[var(--surface-2)] rounded-full overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{width:`${pct}%`}}/></div><span className="text-xs text-[var(--muted)] w-12 text-right">{pct}%</span></div></div><Link to={`/learn/${c.slug}/${next.id}`} className="h-10 px-4 inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shrink-0">Resume <ArrowRight size={16}/></Link></div>)}</div>}
        </section>
      )}

      {!coursesLoadError && recommended.length>0 && <section><h2 className="text-lg font-semibold mb-3">Recommended for you</h2><div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{recommended.map(c=> <Link key={c.id} to={`/courses/${c.slug}`} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden hover:shadow-sm"><CourseCover course={c} className="h-28 w-full rounded-none"/><div className="p-3"><p className="text-xs text-slate-500 mb-1">{c.category}</p><p className="font-medium text-sm leading-snug">{c.title}</p></div></Link>)}</div></section>}

      <div className="grid lg:grid-cols-2 gap-6">
        {!coursesLoadError && <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5"><h2 className="text-lg font-semibold mb-3">Completed modules</h2>{completedModules.length===0 ? <p className="text-[var(--muted)]">Completed chapters and courses will appear here.</p> : <ul className="space-y-2">{completedModules.map((m,i)=><li key={i} className="flex items-start gap-2"><CheckCircle2 size={18} className="text-emerald-600 mt-0.5"/><div><p className="font-medium text-[var(--ink)]">{m.title}</p><p className="text-sm text-[var(--muted)]">{m.subtitle}</p>{m.subtitle.includes('Course completed') && <Link to={`/certificates/${courses.find(c=>c.title===m.title)?.id}`} className="text-sm text-[var(--accent-text)] underline">Get certificate</Link>}</div></li>)}</ul>}</section>}
        <section className={`bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 ${coursesLoadError ? 'lg:col-span-2' : ''}`}><h2 className="text-lg font-semibold mb-3">Purchase history</h2>{orders.length===0 ? <p className="text-[var(--muted)]">No purchases yet.</p> : <ul className="space-y-3">{orders.map(o=> <li key={o.id} className="border border-[var(--border)] rounded-lg p-3 text-sm"><div className="flex justify-between gap-2 mb-1"><span className="font-medium">{formatDate(o.date)}</span><span className="font-semibold">{formatNGN(o.total)}</span></div><p className="text-[var(--muted)]">{o.items.map(i=>i.title).join(', ')}</p>{o.couponCode && <p className="text-emerald-700">Coupon: {o.couponCode} (saved {formatNGN(o.discount)})</p>}<Link to={`/orders/${o.id}`} className="text-[var(--accent-text)] underline">View receipt</Link></li>)}</ul>}</section>
      </div>
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: any; label: string; value: string; sub: string }) {
  return <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4"><div className="flex items-center gap-2 mb-2">{icon}<span className="text-sm text-[var(--muted)]">{label}</span></div><p className="text-xl sm:text-2xl font-semibold text-[var(--ink)]">{value}</p><p className="text-xs text-slate-500 mt-1">{sub}</p></div>
}
