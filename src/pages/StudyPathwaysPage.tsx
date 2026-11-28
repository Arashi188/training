import { Link } from 'react-router-dom'
import { useTitle } from '../lib/titles'
import { BookOpen, Compass, Globe2, HeartHandshake } from 'lucide-react'

export const PATHWAYS = [
  {
    title: 'World Religions Foundations',
    description: 'Build foundational literacy in Christianity, Islam, and Judaism through respectful, context-aware study.',
    category: 'Christianity',
    credential: 'Certificate',
    icon: BookOpen,
    outcomes: ['Core beliefs and sources', 'Worship and community life', 'Respectful interfaith understanding'],
  },
  {
    title: 'Eastern Traditions',
    description: 'Explore Hinduism, Buddhism, and related Eastern traditions with comparative, non-confessional learning.',
    category: 'Eastern Traditions',
    credential: 'Diploma',
    icon: Compass,
    outcomes: ['Key concepts and texts', 'Practice and diversity', 'Comparative ethics'],
  },
  {
    title: 'Indigenous & African Traditions',
    description: 'Study Indigenous and African Traditional Religions with cultural sensitivity and community-informed respect.',
    category: 'African Traditional Religions',
    credential: 'Certificate',
    icon: Globe2,
    outcomes: ['Worldview and oral tradition', 'Ritual and community', 'Inclusive dialogue'],
  },
  {
    title: 'Comparative Interfaith Ethics',
    description: 'Apply ethical reasoning across traditions in plural societies, peacebuilding, and shared civic life.',
    category: 'Comparative Interfaith Ethics',
    credential: 'Diploma',
    icon: HeartHandshake,
    outcomes: ['Human dignity and justice', 'Case-based reasoning', 'Ethical leadership'],
  },
]

export default function StudyPathwaysPage() {
  useTitle('Study pathways')
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Study pathways</p>
      <h1 className="font-display mt-2 text-3xl font-semibold text-[var(--ink)] sm:text-4xl">Structured interfaith learning tracks</h1>
      <p className="mt-3 max-w-3xl text-[var(--muted)]">
        Follow curated pathways across world religions and comparative interfaith ethics. Each pathway groups server-backed short courses
        so you can learn in a clear order, track progress, and work toward certificate or diploma requirements.
      </p>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {PATHWAYS.map((p) => {
          const Icon = p.icon
          return (
            <article key={p.title} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[var(--surface-2)] p-2 text-[var(--accent-text)]"><Icon size={20} /></div>
                <div>
                  <h2 className="text-xl font-semibold text-[var(--ink)]">{p.title}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{p.description}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[var(--muted)]">{p.credential} track</span>
                <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[var(--muted)]">{p.category}</span>
              </div>
              <ul className="mt-4 space-y-1 text-sm text-[var(--muted)]">
                {p.outcomes.map((o) => <li key={o}>• {o}</li>)}
              </ul>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to={`/courses?cat=${encodeURIComponent(p.category)}`} className="inline-flex h-10 items-center rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)]">Explore pathway courses</Link>
                <Link to="/courses" className="inline-flex h-10 items-center rounded-lg border border-[var(--border)] px-4 text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]">All courses</Link>
              </div>
            </article>
          )
        })}
      </div>

      <div className="mt-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="text-lg font-semibold text-[var(--ink)]">How pathways work</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Pathways are curated learning tracks over live catalog courses. Enroll in courses, complete chapters, pass required knowledge checks,
          and claim certificates when you meet the course pass mark. Your progress and credentials remain server-backed in your account.
        </p>
      </div>
    </div>
  )
}
