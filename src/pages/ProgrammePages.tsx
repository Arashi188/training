
import { Link, useParams } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { OfficialNotice } from '../components/OfficialNotice'
import { usePublicCourseCatalog } from '../lib/courses/useCourseCatalog'
import { CourseCover } from '../components/ui/CourseCover'
import { programmes, type Programme, type ProgrammeLevel } from '../data/programmes'
import { deliveryMix, deliveryNotes } from '../data/admissions'

// Route keys used by the nav/footer → programme levels in the catalogue
const groups: Record<string, { title: string; lead: string; levels: ProgrammeLevel[] }> = {
  'certificate-diploma': {
    title: 'Certificate & Diploma',
    lead: 'Foundational and intermediate training in theology, chaplaincy, religious education and interfaith studies.',
    levels: ['certificate', 'diploma'],
  },
  bachelor: {
    title: 'Bachelor Programmes',
    lead: 'Undergraduate degrees in theology, practical ministry, chaplaincy and religious education.',
    levels: ['bachelor'],
  },
  graduate: {
    title: 'Graduate Programmes',
    lead: "Master's and doctoral programmes for advanced study, research and specialised ministry.",
    levels: ['master', 'doctoral'],
  },
  professional: {
    title: 'Professional Programmes',
    lead: 'Degree study combined with externally accredited professional certificates.',
    levels: ['professional'],
  },
}

const levelLabels: Record<ProgrammeLevel, string> = {
  certificate: 'Certificate',
  diploma: 'Diploma',
  bachelor: 'Bachelor',
  master: 'Master',
  doctoral: 'Doctoral',
  professional: 'Professional',
}

function byLevel(levels: ProgrammeLevel[]) {
  return programmes.filter(p => levels.includes(p.level))
}

function ProgrammeCard({ p }: { p: Programme }) {
  return (
    <Link to={`/programmes/${p.slug}`} className="block bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 hover:shadow-sm">
      <div className="flex flex-wrap items-center gap-2 mb-2 text-xs">
        <span className="px-2 py-1 rounded-full bg-[var(--ink)] text-white">{levelLabels[p.level]}</span>
        <span className="px-2 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted)]">{p.code}</span>
        <span className="px-2 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted)]">{p.duration}</span>
        <span className="px-2 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted)]">{p.credits} credits</span>
      </div>
      <h3 className="text-lg font-semibold text-[var(--ink)] mb-1">{p.name}</h3>
      <p className="text-sm text-[var(--muted)] mb-2">{p.focus}</p>
      <p className="text-sm text-[var(--muted)]"><strong className="text-[var(--muted)]">Who it's for:</strong> {p.audience}</p>
      <p className="text-sm text-[var(--accent-text)] mt-2">View curriculum →</p>
    </Link>
  )
}

function DeliveryNote() {
  return (
    <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 mb-6">
      <h2 className="font-semibold mb-2">How study is delivered</h2>
      <p className="text-sm text-[var(--muted)] mb-3">Every programme combines residential and distance study with Campus/Online intensives in January, June and August. Exact dates are published annually on Eskooly.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[440px]">
          <thead><tr className="border-b border-[var(--border)] text-left text-[var(--muted)]"><th className="py-2 pr-3 font-medium">Level</th><th className="py-2 px-2 text-right font-medium">Residential</th><th className="py-2 px-2 text-right font-medium">Distance</th><th className="py-2 text-right font-medium">Intensives / year</th></tr></thead>
          <tbody>{deliveryMix.map(d => <tr key={d.programme} className="border-b border-slate-100"><td className="py-2 pr-3 text-slate-800">{d.programme}</td><td className="py-2 px-2 text-right text-[var(--muted)]">{d.residential}</td><td className="py-2 px-2 text-right text-[var(--muted)]">{d.distance || '—'}</td><td className="py-2 text-right text-[var(--muted)]">{d.intensives}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500 mt-2">Distance students attend live classes on Zoom and check Eskooly at least every 48 hours.</p>
    </section>
  )
}

export function ProgrammesPage() {
  useTitle('Programmes')
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-4xl font-semibold mb-2">Programmes</h1>
      <p className="text-[var(--muted)] mb-8 max-w-3xl">{programmes.length} programmes across five levels — from one-year certificates to professional doctorates — all delivered within an interfaith framework. Select a level to see entry requirements, duration and full curriculum.</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {Object.entries(groups).map(([k, g]) => (
          <Link key={k} to={`/programmes/${k}`} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 hover:shadow-sm">
            <h2 className="font-semibold text-lg">{g.title}</h2>
            <p className="text-sm text-[var(--muted)] mt-1">{byLevel(g.levels).length} programmes</p>
            <p className="text-sm text-[var(--accent-text)] mt-2">Browse →</p>
          </Link>
        ))}
      </div>
      <DeliveryNote />
      <OfficialNotice />
    </div>
  )
}

export function ProgrammeLevelPage({ level }: { level: string }) {
  const data = groups[level]
  useTitle(data?.title || 'Programme')
  const { courses, isError, error, refetch, fallbackAllowed } = usePublicCourseCatalog()
  const coursesLoadError = !!isError && !fallbackAllowed
  if (!data) return <div className="mx-auto max-w-7xl px-4 py-10">Not found</div>
  const items = byLevel(data.levels)
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <p className="text-sm text-slate-500 mb-2"><Link to="/programmes" className="hover:underline">Programmes</Link> / {data.title}</p>
      <h1 className="font-display text-4xl font-semibold mb-2">{data.title}</h1>
      <p className="text-[var(--muted)] mb-8 max-w-3xl">{data.lead}</p>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {items.map(p => <ProgrammeCard key={p.code + p.slug} p={p} />)}
          <DeliveryNote />
          <OfficialNotice />
          <section>
            <h2 className="text-xl font-semibold mb-3">Related short courses</h2>
            {coursesLoadError ? (
              <div className="bg-[var(--surface)] border border-rose-200 rounded-xl p-4 text-sm">
                <p className="text-[var(--ink)] font-medium mb-1">Unable to load short courses right now.</p>
                <p className="text-[var(--muted)] mb-2">{String((error as any)?.message || 'Please check your connection and try again.')}</p>
                <button type="button" onClick={() => refetch?.()} className="h-9 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)]">Retry</button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {courses.filter(c => c.isPublished !== false).slice(0, 2).map(c => (
                  <Link key={c.id} to={`/courses/${c.slug}`} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden flex">
                    <CourseCover course={c} className="w-28 h-auto rounded-none" />
                    <div className="p-3"><p className="font-medium text-sm">{c.title}</p><p className="text-xs text-[var(--muted)]">{c.category}</p></div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
        <aside>
          <div className="sticky top-24 bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3">
            <h3 className="font-semibold">Ready to apply?</h3>
            <p className="text-sm text-[var(--muted)]">Check what you need for your level, then submit an application — our admissions team will guide you on next steps.</p>
            <Link to="/admissions/requirements" className="block text-sm text-[var(--accent-text)] underline text-center">Entry requirements</Link>
            <Link to="/admissions/apply" className="block h-11 rounded-lg bg-[var(--ink)] text-white text-center leading-[2.75rem] font-medium">Apply now</Link>
            <Link to="/fees" className="block text-sm text-[var(--accent-text)] underline text-center">Fees & scholarships</Link>
            <Link to="/contact" className="block text-sm text-[var(--accent-text)] underline text-center">Contact Admissions</Link>
          </div>
        </aside>
      </div>
    </div>
  )
}

export function ProgrammeDetailPage() {
  const { slug } = useParams()
  const p = programmes.find(x => x.slug === slug)
  useTitle(p?.name || 'Programme')
  if (!p) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="font-display text-3xl font-semibold mb-2">Programme not found</h1>
        <Link to="/programmes" className="text-[var(--accent-text)] underline">Back to all programmes</Link>
      </div>
    )
  }
  const related = programmes.filter(x => x.level === p.level && x.slug !== p.slug).slice(0, 3)
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <p className="text-sm text-slate-500 mb-2">
        <Link to="/programmes" className="hover:underline">Programmes</Link> /{' '}
        <Link to={`/programmes/${p.level === 'certificate' || p.level === 'diploma' ? 'certificate-diploma' : p.level === 'master' || p.level === 'doctoral' ? 'graduate' : p.level}`} className="hover:underline">{levelLabels[p.level]}</Link> / {p.name}
      </p>
      <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
        <span className="px-2 py-1 rounded-full bg-[var(--ink)] text-white">{levelLabels[p.level]}</span>
        <span className="px-2 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted)]">{p.code}</span>
      </div>
      <h1 className="font-display text-3xl sm:text-4xl font-semibold mb-6">{p.name}</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-5">
          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div><p className="text-xs text-slate-500">Duration</p><p className="font-medium">{p.duration}</p></div>
            <div><p className="text-xs text-slate-500">Total credits</p><p className="font-medium">{p.credits}</p></div>
            <div className="col-span-2"><p className="text-xs text-slate-500">Capstone</p><p className="font-medium">{p.thesis}</p></div>
          </section>

          <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
            <h2 className="text-xl font-semibold mb-2">Focus</h2>
            <p className="text-[var(--muted)]">{p.focus}</p>
            <p className="text-[var(--muted)] mt-2"><strong>Who it's for:</strong> {p.audience}</p>
          </section>

          {p.admission && (
            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
              <h2 className="text-xl font-semibold mb-2">Admission requirements</h2>
              <ul className="list-disc pl-5 text-[var(--muted)] space-y-1">{p.admission.map((a, i) => <li key={i}>{a}</li>)}</ul>
              <p className="text-sm mt-3"><Link to="/admissions/requirements" className="text-[var(--accent-text)] underline">General requirements for all levels →</Link></p>
            </section>
          )}

          {p.outcomes && (
            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
              <h2 className="text-xl font-semibold mb-2">Learning outcomes</h2>
              <p className="text-sm text-[var(--muted)] mb-2">Upon completion, students will be able to:</p>
              <ol className="list-decimal pl-5 text-[var(--muted)] space-y-1">{p.outcomes.map((o, i) => <li key={i}>{o}</li>)}</ol>
            </section>
          )}

          {p.curriculum && (
            <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
              <h2 className="text-xl font-semibold mb-3">Curriculum</h2>
              <div className="space-y-5">
                {p.curriculum.map(block => {
                  const total = block.courses.reduce((s, c) => s + c[2], 0)
                  return (
                    <div key={block.label}>
                      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-1 mb-2">
                        <h3 className="font-semibold text-[var(--ink)]">{block.label}</h3>
                        <span className="text-xs text-slate-500 whitespace-nowrap">{total} credits</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm min-w-[420px]">
                          <tbody>
                            {block.courses.map(([code, title, credits]) => (
                              <tr key={code + title} className="border-b border-slate-100">
                                <td className="py-1.5 pr-3 font-mono text-xs text-slate-500 whitespace-nowrap align-top">{code}</td>
                                <td className="py-1.5 pr-3 text-[var(--muted)]">{title}</td>
                                <td className="py-1.5 text-right text-[var(--muted)] whitespace-nowrap">{credits} cr</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {p.notes && (
            <section className="bg-amber-50 border border-amber-200 rounded-xl p-5">
              <h2 className="text-xl font-semibold mb-2">Notes on this programme</h2>
              <ul className="list-disc pl-5 text-slate-800 space-y-1 text-sm">{p.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </section>
          )}

          <OfficialNotice />

          {related.length > 0 && (
            <section>
              <h2 className="text-xl font-semibold mb-3">Other {levelLabels[p.level].toLowerCase()} programmes</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {related.map(r => <Link key={r.slug} to={`/programmes/${r.slug}`} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 hover:shadow-sm"><p className="font-medium text-sm text-[var(--ink)]">{r.name}</p><p className="text-xs text-slate-500 mt-1">{r.duration} · {r.credits} credits</p></Link>)}
              </div>
            </section>
          )}
        </div>

        <aside>
          <div className="sticky top-24 space-y-4">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3">
              <h3 className="font-semibold">Ready to apply?</h3>
              <p className="text-sm text-[var(--muted)]">Applications are open for the coming session. Exact dates are published annually on Eskooly.</p>
              <Link to="/admissions/apply" className="block h-11 rounded-lg bg-[var(--ink)] text-white text-center leading-[2.75rem] font-medium">Apply now</Link>
              <Link to="/fees" className="block text-sm text-[var(--accent-text)] underline text-center">Fees & scholarships</Link>
              <Link to="/contact" className="block text-sm text-[var(--accent-text)] underline text-center">Contact Admissions</Link>
            </div>
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5">
              <h3 className="font-semibold mb-2">Study modes</h3>
              <p className="text-sm text-[var(--muted)] mb-2">{deliveryNotes.residential[0]} {deliveryNotes.distance[0]}</p>
              <ul className="text-sm text-[var(--muted)] space-y-1">
                <li>· Live classes on Zoom (video on required)</li>
                <li>· Intensives in January, June &amp; August</li>
                <li>· Eskooly LMS check-in every 48 hours</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
