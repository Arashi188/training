import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { courses as baseCourses } from '../../data/courses'
import { catalogCourses } from '../../lib/admin/courseCms'
import { useLmsStore } from '../../store/useLmsStore'
import { courseLessonCount } from '../../lib/readingTime'
import { CourseCover } from '../../components/ui/CourseCover'
import { useTitle } from '../../lib/titles'

export function MyCoursesPage(){
  useTitle('My courses')
  const courses = useMemo(() => catalogCourses(baseCourses), [])
  const purchases=useLmsStore(s=>s.purchases); const enrollments=useLmsStore(s=>s.enrollments); const progress=useLmsStore(s=>s.progress)
  const [tab,setTab]=useState<'In progress'|'Completed'>('In progress')
  const mine = courses.filter(c=> purchases.includes(c.id) || enrollments.includes(c.id)).map(c=>{ const total=courseLessonCount(c); const done=(progress[c.id]?.completedLessonIds??[]).length; const pct=total?Math.round((done/total)*100):0; const flat=c.chapters.flatMap(ch=>ch.lessons); const next=flat.find(l=>!(progress[c.id]?.completedLessonIds??[]).includes(l.id))||flat[0]; return {c,total,done,pct,next} })
  const list = mine.filter(x=> tab==='Completed' ? x.pct===100 : x.pct<100)
  return <div><h1 className="text-2xl sm:text-3xl font-semibold mb-4">My courses</h1>
    <div className="flex gap-2 mb-4">{(['In progress','Completed'] as const).map(t=> <button key={t} onClick={()=>setTab(t)} className={`h-10 px-4 rounded-lg border ${tab===t?'bg-[var(--accent)] text-white border-[var(--accent)]':'border-[var(--border)] hover:bg-[var(--surface-2)]'}`}>{t}</button>)}</div>
    {list.length===0 ? <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-8 text-center text-[var(--muted)]">No courses here yet. <Link to="/courses" className="text-[var(--accent-text)] underline">Browse courses</Link></div>
    : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{list.map(({c,pct,next})=> <div key={c.id} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"><CourseCover course={c} className="h-28 w-full rounded-none"/><div className="p-4"><h3 className="font-semibold mb-1">{c.title}</h3><div className="flex justify-between text-sm text-[var(--muted)] mb-1"><span>Progress</span><span>{pct}%</span></div><div className="h-2 bg-[var(--surface-2)] rounded-full overflow-hidden mb-3"><div className="h-full bg-[var(--accent)]" style={{width:`${pct}%`}}/></div><Link to={`/learn/${c.slug}/${next.id}`} className="inline-flex h-10 px-4 items-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Resume</Link></div></div>)}</div>}
  </div>
}
