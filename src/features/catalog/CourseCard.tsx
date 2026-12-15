import { Link } from 'react-router-dom'
import { BookOpen, Clock, Layers, Scale, Moon, Landmark, Handshake, GraduationCap } from 'lucide-react'
import type { Course } from '../../types'
import { credentialTypeLabel } from '../../types'
import { courseLessonCount, courseMinutes } from '../../lib/readingTime'
import { formatCoursePrice, coursePricing } from '../../lib/pricing'

const categoryIcon = (c: string) => {
  if (/islam/i.test(c)) return Moon
  if (/african|traditional|indigenous/i.test(c)) return Landmark
  if (/pastoral|chaplain|mission|sikh/i.test(c)) return Handshake
  if (/ethic|research|theolog|comparative|judaism|buddh/i.test(c)) return Scale
  if (/education|church|biblical|christian|hindu/i.test(c)) return GraduationCap
  return BookOpen
}

/** Token-only cover visual: pattern + category icon, never a rainbow gradient. */
export function CourseCoverVisual({ course, className = '' }: { course: Course; className?: string }) {
  const Icon = categoryIcon(course.category)
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-[var(--surface-2)] ${className}`}
      style={{ backgroundImage: 'radial-gradient(var(--border) 1px, transparent 1px)', backgroundSize: '16px 16px' }}
      aria-hidden>
      <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-[var(--accent)] bg-[var(--surface)] text-[var(--accent-text)]">
        <Icon size={30} />
      </div>
      <span className="absolute bottom-2 left-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">{course.category}</span>
    </div>
  )
}

export function CourseCard({ course, onSyllabus, action }: {
  course: Course
  onSyllabus: (course: Course) => void
  action: React.ReactNode
}) {
  const lessons = courseLessonCount(course)
  return (
    <article className="flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-shadow hover:shadow-md" data-testid="course-card">
      <Link to={`/courses/${course.slug}`} className="block" aria-label={`View ${course.title}`}>
        <CourseCoverVisual course={course} className="h-36 w-full" />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap gap-2 mb-2">
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">{course.category}</span>
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700">{credentialTypeLabel(course.credentialType)}</span>
        </div>
        <h3 className="font-semibold leading-snug text-[var(--ink)]"><Link to={`/courses/${course.slug}`} className="hover:text-[var(--accent-text)]">{course.title}</Link></h3>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{course.subtitle}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1"><Clock size={13} /> {courseMinutes(course)} min read</span>
          <span className="inline-flex items-center gap-1"><Layers size={13} /> {course.chapters.length} modules · {lessons} lessons</span>
          <span>{course.level}</span>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          <span
            className={`text-sm font-medium ${coursePricing(course).isPaid ? 'text-amber-700' : 'text-emerald-700'}`}
            data-testid="course-price"
            data-paid={coursePricing(course).isPaid}
          >
            {formatCoursePrice(course)}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={() => onSyllabus(course)} className="h-9 px-3 rounded-lg border border-[var(--border)] text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]" data-testid="view-syllabus">View syllabus</button>
            {action}
          </div>
        </div>
      </div>
    </article>
  )
}
