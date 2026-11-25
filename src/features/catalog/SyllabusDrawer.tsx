import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { X, Clock, BookOpen, CheckCircle2 } from 'lucide-react'
import { courseMetadataDefaults } from '../../lib/courses/mapping'
import type { Course } from '../../types'

/** Accessible right-hand drawer with the full course syllabus. */
export function SyllabusDrawer({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!course) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [course, onClose])
  if (!course) return null
  const meta = courseMetadataDefaults(course)
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="syllabus-title" onClick={e => e.stopPropagation()}
        className="h-full w-full max-w-lg overflow-auto bg-[var(--surface)] p-5 shadow-xl outline-none sm:p-6" data-testid="syllabus-drawer">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Course syllabus</p>
            <h2 id="syllabus-title" className="font-display text-2xl font-semibold text-[var(--ink)]">{course.title}</h2>
          </div>
          <button onClick={onClose} className="h-9 w-9 rounded-lg hover:bg-[var(--surface-2)]" aria-label="Close syllabus"><X size={18} /></button>
        </div>
        <div className="mb-5 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-1"><Clock size={13} /> {meta.estimatedHours} h estimated</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2 py-1"><BookOpen size={13} /> {course.chapters.length} modules</span>
          <span className="rounded-full bg-[var(--surface-2)] px-2 py-1">{course.level}</span>
        </div>
        <section className="mb-4">
          <h3 className="mb-2 font-semibold text-[var(--ink)]">Learning objectives</h3>
          <ul className="space-y-1 text-sm text-[var(--muted)]">{meta.objectives.map((o, i) => <li key={i} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[var(--accent-text)]" />{o}</li>)}</ul>
        </section>
        <section className="mb-5">
          <h3 className="mb-2 font-semibold text-[var(--ink)]">Prerequisites</h3>
          <ul className="list-disc pl-5 text-sm text-[var(--muted)]">{meta.prerequisites.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </section>
        <section>
          <h3 className="mb-3 font-semibold text-[var(--ink)]">Modules &amp; chapters</h3>
          <ol className="space-y-4">
            {course.chapters.map((ch, ci) => (
              <li key={ch.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
                <p className="text-sm font-semibold text-[var(--ink)]">{ci + 1}. {ch.title}</p>
                <ul className="mt-2 space-y-1">
                  {ch.lessons.map(l => (
                    <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                      {l.isPreview ? (
                        <Link to={`/learn/${course.slug}/${l.id}`} onClick={onClose} className="text-[var(--accent-text)] hover:underline">{l.title}</Link>
                      ) : <span className="text-[var(--muted)]">{l.title}</span>}
                      {l.isPreview && <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--muted)]">Preview</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
