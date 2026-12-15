import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, Sparkles, X } from 'lucide-react'
import { useLmsStore } from '../../store/useLmsStore'
import { useTitle } from '../../lib/titles'
import { useAuth } from '../../lib/auth/useAuth'
import { usePublicCourseCatalog } from '../../lib/courses/useCourseCatalog'
import type { Course } from '../../types'
import { CREDENTIAL_TYPE_LABELS } from '../../types'
import { supabaseConfigured } from '../../lib/supabase/client'
import { enrollFreeCourse } from '../../lib/api/portal'
import { CourseCard } from './CourseCard'
import { SyllabusDrawer } from './SyllabusDrawer'
import { filterCourses, STUDY_PATHWAYS } from './filters'
import { coursePricing } from '../../lib/pricing'
import { rankCoursesByPrompt, suggestCatalogFilters } from './assistedSearch'

export function CatalogPage() {
  useTitle('Courses')
  const { courses: rawCourses, isLoading: coursesLoading, isError, error, refetch, fallbackAllowed } = usePublicCourseCatalog() as any
  const courses = (rawCourses || []) as Course[]
  const requiredTraditions = ['Christianity', 'Islam', 'Judaism', 'Hinduism', 'Buddhism', 'Sikhism', 'African Traditional Religions', 'Indigenous Traditions', 'Comparative Interfaith Ethics']
  const categories = useMemo(() => ['All', ...Array.from(new Set([...requiredTraditions, ...courses.map((c) => c.category)]))] as const, [courses])
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(q)
  const [uiLoading, setUiLoading] = useState(true)
  const [assistMode, setAssistMode] = useState(false)
  const [assistPrompt, setAssistPrompt] = useState('')
  const purchases = useLmsStore(s => s.purchases)
  const enrollments = useLmsStore(s => s.enrollments)
  const progress = useLmsStore(s => s.progress)
  const enrollFree = useLmsStore(s => s.enrollFree)
  const refreshEntitlements = useLmsStore(s => s.refreshEntitlements)
  const pushToast = useLmsStore(s => s.pushToast)
  const { user } = useAuth()
  const nav = useNavigate()
  useEffect(() => { const t = setTimeout(() => setUiLoading(false), 300); return () => clearTimeout(t) }, [])
  const loading = uiLoading || (coursesLoading && !(courses && courses.length))
  const showLoadError = !!isError && !fallbackAllowed
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 300); return () => clearTimeout(t) }, [q])
  const cat = params.get('cat') ?? 'All'
  const level = params.get('level') ?? 'All'
  const sort = params.get('sort') ?? 'Popular'
  const duration = params.get('duration') ?? 'All'
  const credential = params.get('credential') ?? 'All'
  const pathway = params.get('pathway') ?? 'All'
  const price = params.get('price') ?? 'All'
  const [syllabusCourse, setSyllabusCourse] = useState<Course | null>(null)
  const update = (k: string, v: string) => { const n = new URLSearchParams(params); if (!v || v === 'All' || (k === 'sort' && v === 'Popular') || (k === 'q' && v === '')) n.delete(k); else n.set(k, v); setParams(n, { replace: true }) }
  useEffect(() => { const n = new URLSearchParams(params); if (debounced) n.set('q', debounced); else n.delete('q'); setParams(n, { replace: true }) }, [debounced]) // eslint-disable-line

  const filtered = useMemo(() => filterCourses(courses, { q: debounced, cat, level, duration, credential, pathway, price, sort }), [courses, debounced, cat, level, duration, credential, pathway, price, sort])
  const assisted = useMemo(() => assistMode && assistPrompt.trim() ? rankCoursesByPrompt(filtered, assistPrompt) : filtered, [assistMode, assistPrompt, filtered])
  const list = assisted

  const clearAll = () => { setQ(''); setAssistPrompt(''); setParams({}, { replace: true }) }
  const chips = [
    cat !== 'All' && { k: 'cat', label: `Tradition: ${cat}` },
    level !== 'All' && { k: 'level', label: `Level: ${level}` },
    duration !== 'All' && { k: 'duration', label: `Duration: ${duration}` },
    credential !== 'All' && { k: 'credential', label: `Credential: ${credential}` },
    pathway !== 'All' && { k: 'pathway', label: `Pathway: ${STUDY_PATHWAYS.find(p => p.id === pathway)?.label || pathway}` },
    price !== 'All' && { k: 'price', label: `Price: ${price}` },
    sort !== 'Popular' && { k: 'sort', label: `Sort: ${sort}` },
    debounced && { k: 'q', label: `Search: ${debounced}` },
  ].filter(Boolean) as { k: string; label: string }[]

  const applyAssisted = () => {
    const s = suggestCatalogFilters(assistPrompt)
    const n = new URLSearchParams(params)
    if (s.cat) n.set('cat', s.cat)
    if (s.level) n.set('level', s.level)
    if (s.duration) n.set('duration', s.duration)
    if (s.credential) n.set('credential', s.credential)
    if (s.pathway) n.set('pathway', s.pathway)
    setParams(n, { replace: true })
  }

  if (showLoadError) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6"><h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">Explore courses</h1><p className="text-[var(--muted)]">The course catalog is temporarily unavailable.</p></div>
        <div className="bg-[var(--surface)] border border-red-200 rounded-xl p-8 text-center">
          <h2 className="text-lg font-semibold text-[var(--ink)] mb-2">Could not load courses</h2>
          <p className="text-[var(--muted)] mb-4">{(error as any)?.message || 'We could not load the course catalog from the server. Please try again.'}</p>
          <button onClick={() => refetch?.()} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Retry</button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6"><h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">Explore courses</h1><p className="text-[var(--muted)]">Filter by tradition, pathway, credential, duration, and level. Every course is reading-first with no video required.</p></div>

      <section className="mb-8">
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-xl font-semibold text-[var(--ink)]">Study pathways</h2>
            <p className="text-sm text-[var(--muted)]">Curated multi-course tracks for structured interfaith learning.</p>
          </div>
          <Link to="/study-pathways" className="text-sm text-[var(--accent-text)] hover:underline">All study pathways</Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STUDY_PATHWAYS.map((p) => (
            <button key={p.id} onClick={() => update('pathway', p.id)} className={`text-left bg-[var(--surface)] border rounded-xl p-4 hover:border-[var(--accent)] hover:shadow-sm transition ${pathway === p.id ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}>
              <p className="font-medium text-[var(--ink)] mb-1">{p.label}</p>
              <p className="text-sm text-[var(--muted)]">{p.description}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Search courses" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by title, instructor, or topic" className="w-full h-11 pl-10 pr-10 border border-[var(--border)] rounded-lg" />
            {q && <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-md hover:bg-[var(--surface-2)]" aria-label="Clear search"><X size={16} /></button>}
          </div>
          <button type="button" onClick={() => setAssistMode(v => !v)} className={`h-11 px-4 rounded-lg border inline-flex items-center gap-2 ${assistMode ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}>
            <Sparkles size={16} /> Assisted search
          </button>
        </div>
        {assistMode && (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <label className="text-sm font-medium text-[var(--ink)]" htmlFor="assist-prompt">Describe what you want to study</label>
            <div className="mt-2 flex flex-col sm:flex-row gap-2">
              <input id="assist-prompt" value={assistPrompt} onChange={e => setAssistPrompt(e.target.value)} placeholder="Example: a short beginner course on Buddhist ethics" className="h-11 flex-1 border border-[var(--border)] rounded-lg px-3 bg-[var(--surface)]" />
              <button type="button" onClick={applyAssisted} className="h-11 px-4 rounded-lg bg-[var(--ink)] text-white">Apply suggestions</button>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">Suggestions are generated locally from published course information. No personal data is sent to an external provider.</p>
          </div>
        )}
        <div className="flex gap-2 flex-wrap">
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Level</span><select value={level} onChange={e => update('level', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3">{['All', 'Beginner', 'Intermediate', 'Advanced'].map(l => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Credential track</span><select value={credential} onChange={e => update('credential', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3">{['All', ...Object.values(CREDENTIAL_TYPE_LABELS)].map(l => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Duration</span><select value={duration} onChange={e => update('duration', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3" data-testid="filter-duration">{['All', 'Under 2h', '2-5h', '5h+'].map(l => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Study pathway</span><select value={pathway} onChange={e => update('pathway', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3"><option value="All">All</option>{STUDY_PATHWAYS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Price</span><select value={price} onChange={e => update('price', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3" data-testid="filter-price">{['All', 'Free', 'Paid'].map(l => <option key={l} value={l}>{l}</option>)}</select></label>
          <label className="text-sm text-[var(--muted)] flex flex-col"><span className="mb-1 font-medium">Sort by</span><select value={sort} onChange={e => update('sort', e.target.value)} className="h-11 border border-[var(--border)] rounded-lg px-3">{['Popular', 'Newest'].map(l => <option key={l} value={l}>{l}</option>)}</select></label>
        </div>
        <div className="flex flex-wrap gap-2">{categories.map((c: string) => <button key={c} onClick={() => update('cat', c)} className={`px-3 h-9 rounded-full text-sm border ${cat === c ? 'bg-[var(--accent)] text-white border-[var(--accent)]' : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}>{c}</button>)}</div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]"><span>{list.length} result{list.length === 1 ? '' : 's'}</span>{chips.length > 0 && <button onClick={clearAll} className="text-[var(--accent-text)] hover:underline">Clear filters</button>}</div>
        {chips.length > 0 && <div className="flex flex-wrap gap-2">{chips.map((ch) => <button key={ch.k} onClick={() => { if (ch.k === 'q') setQ(''); else update(ch.k, 'All') }} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--surface-2)] text-[var(--muted)] text-xs">{ch.label} <X size={12} /></button>)}</div>}
      </div>

      {loading ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-72 rounded-xl border border-[var(--border)] bg-[var(--surface)] animate-pulse"><div className="h-28 bg-slate-200 rounded-t-xl" /><div className="p-4 space-y-2"><div className="h-4 w-20 bg-slate-200 rounded" /><div className="h-5 w-3/4 bg-slate-200 rounded" /></div></div>)}</div>
        : list.length === 0 ? <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-10 text-center"><h2 className="text-lg font-semibold mb-2">No courses match your filters</h2><p className="text-[var(--muted)] mb-4">Try adjusting your search or clearing filters.</p><button onClick={clearAll} className="h-10 px-4 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]">Clear filters</button></div>
          : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{list.map((c: Course) => {
            const purchased = purchases.includes(c.id)
            const enrolled = enrollments.includes(c.id)
            const entitled = purchased || enrolled
            const done = (progress[c.id]?.completedLessonIds ?? []).length
            const primary = () => {
              if (entitled) return <Link to={`/courses/${c.slug}`} className="h-10 px-3 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] text-white text-sm hover:bg-[var(--accent-hover)]">{done > 0 ? 'Continue' : 'Start'}</Link>
              const paid = coursePricing(c).isPaid
              // Paid, non-entitled learners route to the detail page, which
              // owns the priced CTA and checkout handoff.
              if (paid) return <Link to={`/courses/${c.slug}`} className="h-10 px-3 inline-flex items-center justify-center rounded-lg border border-[var(--border)] text-sm text-[var(--ink)] hover:bg-[var(--surface-2)]">View course</Link>
              if (!user) return <Link to={`/signup?next=${encodeURIComponent(`/courses/${c.slug}`)}`} className="h-10 px-3 inline-flex items-center justify-center rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700">Start free</Link>
              return <button onClick={async () => { try { if (supabaseConfigured) { await enrollFreeCourse(c.id); await refreshEntitlements() } else { enrollFree(c.id, { id: `FREE-${Date.now().toString(36).toUpperCase()}`, date: new Date().toISOString(), items: [{ courseId: c.id, title: c.title, priceNGN: 0 }], subtotal: 0, discount: 0, total: 0, customer: { name: user.name, email: user.email }, method: 'Card' }) } pushToast('Enrolled — you can start learning', 'success'); nav(`/learn/${c.slug}/${c.chapters[0]?.lessons[0]?.id || ''}`) } catch (e: any) { pushToast(e?.message || 'Could not enroll. Please try again.', 'error') } }} className="h-10 px-3 rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700">Enroll free</button>
            }
            return <CourseCard key={c.id} course={c} onSyllabus={setSyllabusCourse} action={primary()} />
          })}</div>}
      <SyllabusDrawer course={syllabusCourse} onClose={() => setSyllabusCourse(null)} />
    </div>
  )
}