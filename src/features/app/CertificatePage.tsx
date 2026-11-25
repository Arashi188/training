import { useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { courses as baseCourses } from '../../data/courses'
import { catalogCourses } from '../../lib/admin/courseCms'
import { useAuth } from '../../lib/auth/useAuth'
import { courseLessonCount } from '../../lib/readingTime'
import { useLmsStore } from '../../store/useLmsStore'
import { useTitle } from '../../lib/titles'

export function CertificatePage(){
  const { courseId } = useParams();
  const courses = useMemo(() => catalogCourses(baseCourses), [])
  const course=courses.find(c=>c.id===courseId)
  const { user } = useAuth(); const progress=useLmsStore(s=>s.progress)
  useTitle(course?`Certificate: ${course.title}`:'Certificate')
  if(!course || !user) return <div>Certificate not available.</div>
  const done=(progress[course.id]?.completedLessonIds??[]).length; const total=courseLessonCount(course)
  if(total===0 || done<total) return <div className="max-w-xl mx-auto bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6"><h1 className="text-xl font-semibold mb-2">Certificate locked</h1><p className="text-[var(--muted)] mb-4">Complete 100% of the course to earn your certificate.</p><Link to={`/courses/${course.slug}`} className="text-[var(--accent-text)] underline">Back to course</Link></div>
  const certId = `CCTSRC-${course.id.slice(-4).toUpperCase()}-${user.id.slice(-4).toUpperCase()}`
  const date = new Date().toLocaleDateString('en-NG',{year:'numeric',month:'long',day:'numeric'})
  return <div className="max-w-3xl mx-auto"><div className="bg-[var(--surface)] border-2 border-indigo-200 rounded-2xl p-8 sm:p-12 text-center print:border-4">
    <p className="text-[var(--accent-text)] font-semibold tracking-wide uppercase mb-2">Certificate of Completion</p>
    <h1 className="text-3xl sm:text-4xl font-semibold text-[var(--ink)] mb-4">CCTSRC</h1>
    <p className="text-[var(--muted)] mb-2">This certifies that</p>
    <p className="text-2xl font-semibold text-[var(--ink)] mb-2">{user.name}</p>
    <p className="text-[var(--muted)] mb-2">has successfully completed</p>
    <p className="text-xl font-semibold text-[var(--ink)] mb-6">{course.title}</p>
    <div className="flex flex-col sm:flex-row justify-center gap-6 text-sm text-[var(--muted)]"><p><strong>Date:</strong> {date}</p><p><strong>Certificate ID:</strong> {certId}</p></div>
    <p className="text-xs text-slate-500 mt-8">Demo certificate for CCTSRC.</p>
  </div><div className="mt-4 flex gap-2 print:hidden"><button onClick={()=>window.print()} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Print certificate</button><Link to="/dashboard" className="h-10 px-4 inline-flex items-center rounded-lg border border-[var(--border)]">Back to dashboard</Link></div></div>
}
