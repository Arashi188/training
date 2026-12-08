import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, BookOpen, CheckCircle2, Clock, Compass, FileCheck2,
  GraduationCap, HeartHandshake, Landmark, Leaf, Moon, Search, Sparkles, Star, Sun,
} from 'lucide-react'
import { brand } from '../config/brand'
import { credentialTypeLabel, normalizeCredentialType } from '../types'
import { usePublicCourseCatalog } from '../lib/courses/useCourseCatalog'
import { courseLessonCount, courseMinutes } from '../lib/readingTime'
import { formatNGN } from '../lib/format'
import { CourseCoverVisual } from '../features/catalog/CourseCard'
import { courseMetadataDefaults } from '../lib/courses/mapping'
import { useTitle } from '../lib/titles'
import { PATHWAYS } from './StudyPathwaysPage'
import type { Course } from '../types'

const TRADITIONS = [
  { name: 'Christianity', icon: BookOpen },
  { name: 'Islam', icon: Moon },
  { name: 'Judaism', icon: Star },
  { name: 'Hinduism', icon: Sun },
  { name: 'Buddhism', icon: Sparkles },
  { name: 'Sikhism', icon: HeartHandshake },
  { name: 'African Traditional Religions', icon: Landmark },
  { name: 'Indigenous Traditions', icon: Leaf },
  { name: 'Comparative Interfaith Ethics', icon: Compass },
]

export default function HomePage() {
  useTitle('Free Interfaith & World Religions Courses')
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const { courses, isLoading, isError, error, refetch, fallbackAllowed } = usePublicCourseCatalog() as any
  const list = (courses || []) as Course[]
  const loadError = !!isError && !fallbackAllowed

  const featured = useMemo(() => {
    const certificates = list.filter(c => normalizeCredentialType(c.credentialType) === 'certificate')
    const advanced = list.filter(c => normalizeCredentialType(c.credentialType) !== 'certificate')
    return {
      certificates: certificates.slice(0, 4),
      diplomas: advanced.length ? advanced.slice(0, 4) : certificates.slice(4, 8),
    }
  }, [list])

  const totalLessons = useMemo(() => list.reduce((sum, c) => sum + courseLessonCount(c), 0), [list])

  return (
    <div className="overflow-x-clip">
      <section className="relative bg-[#102a43] text-white">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px,#fff 1px,transparent 0)', backgroundSize: '28px 28px' }} />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm">
                <BadgeCheck size={16} className="text-[var(--accent)]" /> Free to enrol · Learn at your own pace
              </p>
              <h1 className="font-display max-w-3xl font-semibold leading-[1.08] text-[clamp(2.25rem,5vw,4rem)]">
                Free Interfaith &amp; World Religions Courses with Verifiable Certificates &amp; Diplomas
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-200">
                Explore respectful, reading-first courses across world faiths. Complete lessons, pass the 80% assessment, and claim a credential you can verify publicly.
              </p>
              <form
                onSubmit={(e) => { e.preventDefault(); if (query.trim()) nav(`/courses?q=${encodeURIComponent(query.trim())}`) }}
                className="mt-8 flex max-w-2xl flex-col gap-2 rounded-xl bg-white p-2 shadow-lg sm:flex-row"
              >
                <label className="sr-only" htmlFor="hero-course-search">Search courses</label>
                <div className="relative min-w-0 flex-1">
                  <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input id="hero-course-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Try “interfaith dialogue” or “Islamic ethics”" className="h-12 w-full min-w-0 rounded-lg pl-10 pr-3 text-[var(--ink)] outline-none" />
                </div>
                <button type="submit" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-[var(--accent)] px-6 font-semibold text-[var(--ink)] hover:brightness-105">Find a course</button>
              </form>
              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
                <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-[var(--accent)]" /> No video, low data</span>
                <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-[var(--accent)]" /> Private reflection notes</span>
                <span className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-[var(--accent)]" /> Public credential verification</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">Your learning, in numbers</p>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <HeroStat value={String(list.length)} label="Published courses" />
                <HeroStat value={String(totalLessons)} label="Lessons to explore" />
                <HeroStat value="80%" label="Certificate pass mark" />
                <HeroStat value="9" label="Faith traditions" />
              </div>
              <div className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4">
                <div className="flex items-center gap-2 font-semibold"><FileCheck2 size={18} className="text-[var(--accent)]" /> Credential format</div>
                <p className="mt-1 font-mono text-sm text-slate-200">CCT-XXXX-XXXX-XXXX</p>
                <p className="mt-2 text-sm text-slate-300">Every issued certificate carries a unique code with a public, privacy-safe verification page.</p>
                <Link to="/verify" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--accent)] hover:underline">Verify a credential <ArrowRight size={15} /></Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="Explore by tradition" title="Start with the tradition you want to understand" lead="Browse courses across faiths and comparative ethics, with respectful context for every learner." />
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {TRADITIONS.map(({ name, icon: Icon }) => {
              const count = list.filter(c => c.category === name).length
              return (
                <Link key={name} to={`/courses?cat=${encodeURIComponent(name)}`} className="group flex min-h-32 flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 hover:border-[var(--accent)] hover:shadow-sm">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--accent-text)]"><Icon size={20} /></span>
                  <span>
                    <span className="block text-sm font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--accent-text)]">{name}</span>
                    <span className="mt-1 block text-xs text-[var(--muted)]">{count ? `${count} course${count === 1 ? '' : 's'}` : 'Browse catalogue'}</span>
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-[var(--bg)] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="Featured certificates" title="Short courses you can start today" lead="Free, self-paced, and built around text, diagrams, takeaways, and knowledge checks." action={<Link to="/courses?credential=Certificate" className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline">All certificate courses <ArrowRight size={15} /></Link>} />
          {loadError ? <LoadError message={(error as any)?.message} retry={() => refetch?.()} /> : <CourseGrid courses={featured.certificates} loading={isLoading && !list.length} />}
        </div>
      </section>

      <section className="bg-[var(--surface)] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="Advanced credential tracks" title="Go deeper with a diploma or degree-track course" lead="Longer, structured self-paced study across traditions and comparative interfaith ethics. These are study tracks, not accredited university degrees." action={<Link to="/courses" className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline">All credential tracks <ArrowRight size={15} /></Link>} />
          <CourseGrid courses={featured.diplomas} loading={isLoading && !list.length} />
        </div>
      </section>

      <section className="bg-[var(--bg)] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="Study pathways" title="Curated routes, not a random list of courses" lead="Follow a pathway to build knowledge in a clear order, then claim credentials as each course is completed." action={<Link to="/study-pathways" className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--accent-text)] hover:underline">See all pathways <ArrowRight size={15} /></Link>} />
          <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PATHWAYS.map((p, i) => {
              const Icon = [BookOpen, Compass, Leaf, HeartHandshake][i] || BookOpen
              return (
                <article key={p.title} className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--accent-text)]"><Icon size={20} /></span>
                  <h3 className="mt-4 font-semibold text-[var(--ink)]">{p.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--muted)]">{p.description}</p>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[var(--accent-text)]">{p.credential} track</p>
                  <Link to="/study-pathways" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--ink)] hover:underline">Explore pathway <ArrowRight size={15} /></Link>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHead eyebrow="How it works" title="Learn, pass, and prove it" lead="A simple learning loop designed for focus and low data." />
          <div className="mt-7 grid gap-5 md:grid-cols-3">
            {[
              { n: '01', icon: BookOpen, title: 'Read the lessons', text: 'Move through modules with clear lesson lists, diagrams, and key takeaways. No video required.' },
              { n: '02', icon: GraduationCap, title: 'Pass the assessment', text: 'Check your understanding in inline quizzes and meet the 80% pass mark on eligible courses.' },
              { n: '03', icon: BadgeCheck, title: 'Claim and verify', text: 'Claim a CCT-XXXX-XXXX-XXXX credential, print it, and share a privacy-safe verification link.' },
            ].map(({ n, icon: Icon, title, text }) => (
              <div key={n} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
                <div className="text-xs font-semibold text-[var(--accent-text)]">{n}</div>
                <span className="mt-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--accent-text)]"><Icon size={20} /></span>
                <h3 className="mt-4 text-lg font-semibold text-[var(--ink)]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#102a43] py-14 text-white sm:py-18">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent)]">Ready when you are</p>
            <h2 className="font-display mt-2 text-2xl font-semibold sm:text-3xl">Create a free account and start your first course.</h2>
            <p className="mt-2 text-slate-200">Your progress and credentials stay in your learner hub.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup" className="inline-flex min-h-12 items-center rounded-lg bg-[var(--accent)] px-6 font-semibold text-[var(--ink)]">Sign up free</Link>
            <Link to="/courses" className="inline-flex min-h-12 items-center rounded-lg border border-white/40 px-6 font-semibold text-white hover:bg-white/10">Browse courses</Link>
          </div>
        </div>
      </section>
      <p className="sr-only">{brand.shortName} interfaith learning platform.</p>
    </div>
  )
}

function HeroStat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-display text-2xl font-semibold text-white">{value}</div>
      <div className="mt-0.5 text-xs text-slate-300">{label}</div>
    </div>
  )
}

function SectionHead({ eyebrow, title, lead, action }: { eyebrow: string; title: string; lead: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">{eyebrow}</p>
        <h2 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)] sm:text-3xl">{title}</h2>
        <p className="mt-2 text-[var(--muted)]">{lead}</p>
      </div>
      {action}
    </div>
  )
}

function CourseGrid({ courses, loading }: { courses: Course[]; loading: boolean }) {
  if (loading) return <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-72 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />)}</div>
  if (!courses.length) return <p className="mt-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--muted)]">No published courses in this group yet. Explore the full catalogue.</p>
  return (
    <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {courses.map(course => (
        <Link key={course.id} to={`/courses/${course.slug}`} className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] hover:shadow-md">
          <CourseCoverVisual course={course} className="h-32 w-full rounded-none" />
          <div className="flex flex-1 flex-col p-4">
            <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wide">
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-1 text-[var(--muted)]">{credentialTypeLabel(course.credentialType)}</span>
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-1 text-[var(--muted)]">{course.level}</span>
            </div>
            <h3 className="mt-2 font-semibold leading-snug text-[var(--ink)] group-hover:text-[var(--accent-text)]">{course.title}</h3>
            <p className="mt-1 line-clamp-2 flex-1 text-sm text-[var(--muted)]">{course.subtitle}</p>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1"><Clock size={13} /> {courseMetadataDefaults(course).estimatedHours}h</span>
              <span className="inline-flex items-center gap-1"><BookOpen size={13} /> {courseLessonCount(course)} lessons</span>
              <span>{courseMinutes(course)} min read</span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3">
              <span className="font-semibold text-[var(--ink)]">{course.priceNGN === 0 ? 'Free' : formatNGN(course.priceNGN)}</span>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-text)]">View <ArrowRight size={14} /></span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

function LoadError({ message, retry }: { message?: string; retry: () => void }) {
  return (
    <div className="mt-7 rounded-xl border border-rose-200 bg-[var(--surface)] p-6">
      <p className="font-medium text-[var(--ink)]">Could not load courses right now.</p>
      <p className="mt-1 text-sm text-[var(--muted)]">{message || 'Please try again shortly.'}</p>
      <button type="button" onClick={retry} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 text-sm hover:bg-[var(--surface-2)]">Retry</button>
    </div>
  )
}
