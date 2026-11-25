import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { usePublicCourseCatalog } from '../../lib/courses/useCourseCatalog'
import { programmes } from '../../data/programmes'

type Result = { id: string; label: string; meta: string; to: string }

/** Live, keyboard-accessible typeahead over courses and programmes. */
export function HeaderSearch() {
  const { courses } = usePublicCourseCatalog() as any
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const nav = useNavigate()

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase()
    if (!term) return []
    const courseHits = (courses || []).filter((c: any) => `${c.title} ${c.subtitle || ''} ${(c.tags || []).join(' ')}`.toLowerCase().includes(term))
      .slice(0, 5).map((c: any) => ({ id: `course-${c.id}`, label: c.title, meta: `${c.category} · Short course`, to: `/courses/${c.slug}` }))
    const programmeHits = programmes.filter(p => `${p.name} ${p.code || ''}`.toLowerCase().includes(term))
      .slice(0, 4).map((p: any) => ({ id: `prog-${p.slug}`, label: p.name, meta: `${p.code || ''} · Programme`, to: `/programmes/${p.slug}` }))
    return [...courseHits, ...programmeHits]
  }, [q, courses])

  useEffect(() => { setActive(0) }, [q])
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const pills = ['Biblical Studies', 'Pastoral Studies', 'Islamic Education', 'African/Yoruba Traditional Education']

  return (
    <div className="hidden 2xl:flex items-center gap-2" ref={box}>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
        <input
          data-testid="header-search"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="header-search-results"
          aria-autocomplete="list"
          aria-label="Search courses and programmes"
          value={q}
          placeholder="Search courses & programmes"
          onChange={e => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === 'Escape') { setOpen(false); return }
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); return }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); return }
            if (e.key === 'Enter' && results[active]) { e.preventDefault(); nav(results[active].to); setOpen(false); setQ('') }
          }}
          className="h-10 w-44 xl:w-56 pl-9 pr-3 rounded-full border border-[var(--border)] bg-[var(--surface)] text-sm"
        />
        {open && q.trim() && (
          <ul id="header-search-results" role="listbox" aria-label="Search results" className="absolute left-0 top-11 z-50 w-full min-w-[20rem] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
            {results.length === 0 && <li className="px-3 py-2 text-sm text-[var(--muted)]">No matches. Try another search.</li>}
            {results.map((r, i) => (
              <li key={r.id} role="option" aria-selected={i === active}>
                <Link to={r.to} onClick={() => { setOpen(false); setQ('') }}
                  className={`block rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]'}`}
                  onMouseEnter={() => setActive(i)}>
                  <span className="block font-medium text-[var(--ink)]">{r.label}</span>
                  <span className="block text-xs text-[var(--muted)]">{r.meta}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="hidden 2xl:flex items-center gap-1">
        {pills.map(p => <Link key={p} to={`/courses?cat=${encodeURIComponent(p)}`} className="rounded-full border border-[var(--border)] px-2 py-1 text-[11px] text-[var(--muted)] hover:bg-[var(--surface-2)] whitespace-nowrap">{p.split(' ')[0]}</Link>)}
      </div>
    </div>
  )
}
