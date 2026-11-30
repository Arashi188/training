import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Circle, Award } from 'lucide-react'
import { useTitle } from '../lib/titles'
import { useCourseBySlug } from '../lib/courses/useCourseCatalog'
import { checkEligibility, issueCertificate, type Eligibility } from '../lib/api/certificates'
import { useAuth } from '../lib/auth/useAuth'
import { useLmsStore } from '../store/useLmsStore'

export default function CertificateRequirementsPage() {
  const { slug = '' } = useParams()
  const nav = useNavigate()
  const { user } = useAuth()
  const { course } = useCourseBySlug(slug) as any
  const pushToast = useLmsStore(s => s.pushToast)
  const [elig, setElig] = useState<Eligibility | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  useTitle('Certificate requirements')

  const refresh = () => {
    if (!course) return
    setLoading(true)
    checkEligibility(course.id).then(setElig).finally(() => setLoading(false))
  }
  useEffect(refresh, [course?.id])

  const claim = async () => {
    if (!course) return
    setClaiming(true)
    try {
      const res = await issueCertificate(course.id)
      if (res.ok && res.code) nav(`/certificates/${res.code}`)
      else pushToast(res.error || 'Could not claim the certificate yet.', 'error')
    } catch (e: any) { pushToast(e?.message || 'Could not claim the certificate.', 'error') }
    finally { setClaiming(false) }
  }

  if (!course) return <div className="mx-auto max-w-3xl px-4 py-10 text-[var(--muted)]">Loading course…</div>
  const chapterById = new Map(course.chapters.map((ch: any) => [ch.id, ch]))

  return (
    <div className="mx-auto max-w-3xl px-4 py-10" data-testid="certificate-requirements">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">{course.title}</p>
      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--ink)]">Certificate requirements</h1>
      <p className="mt-2 text-[var(--muted)]">Complete every chapter and reach the pass mark to claim your certificate.</p>

      {loading && <p className="mt-6 text-[var(--muted)]">Checking your progress…</p>}
      {!loading && elig?.enabled === false && (
        <div className="mt-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="font-semibold">This course does not offer a certificate</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Ask the college about certificate-enabled short courses.</p>
        </div>
      )}
      {!loading && elig?.enabled !== false && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Chapters</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{elig?.completedChapters ?? 0} / {elig?.totalChapters ?? 0}</p></div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Course score</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{elig?.score ?? 0}%</p></div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"><p className="text-xs uppercase text-[var(--muted)]">Pass mark</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{elig?.passMark ?? 70}%</p></div>
          </div>

          {elig?.eligible ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-6">
              <Award className="text-emerald-700" size={28} />
              <h2 className="mt-2 font-semibold text-emerald-900">You have met the requirements</h2>
              <p className="mt-1 text-sm text-emerald-800">Your certificate is ready to claim.</p>
              <button onClick={claim} disabled={claiming || !user} className="mt-4 h-11 px-5 rounded-lg bg-emerald-700 text-white font-medium disabled:opacity-50">Claim certificate</button>
              {!user && <p className="mt-2 text-sm text-emerald-800">Sign in to claim your certificate.</p>}
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {(elig?.missingChapters || []).length > 0 && (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
                  <h2 className="font-semibold text-[var(--ink)]">Chapters still to complete</h2>
                  <ul className="mt-3 space-y-2">
                    {elig!.missingChapters!.map(ch => {
                      const chapter = chapterById.get(ch.id) as any
                      const firstLesson = chapter?.lessons?.[0]
                      return (
                        <li key={ch.id} className="flex items-center gap-2 text-sm">
                          <Circle size={16} className="text-[var(--muted)]" />
                          {firstLesson ? <Link className="text-[var(--accent-text)] hover:underline" to={`/learn/${course.slug}/${firstLesson.id}`}>{ch.title}</Link> : <span>{ch.title}</span>}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
              {(elig?.scoreNeeded ?? 0) > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-5">
                  <h2 className="font-semibold text-amber-900">Score still needed: {elig?.scoreNeeded}%</h2>
                  <p className="mt-1 text-sm text-amber-800">Retake the end-of-chapter knowledge checks and use the explanations before trying again. Each question counts your best result.</p>
                </div>
              )}
            </div>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={`/courses/${course.slug}`} className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--ink)]">Back to the course</Link>
            <Link to="/courses" className="h-11 px-5 inline-flex items-center rounded-lg border border-[var(--border)] text-[var(--ink)]">Browse courses</Link>
          </div>
        </>
      )}
    </div>
  )
}
