import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { usePublicCourseCatalog } from '../../lib/courses/useCourseCatalog'
import { credentialTypeLabel } from '../../types'

type Result = { id: string; label: string; meta: string; to: string }

/** Prominent, keyboard-accessible course search for the learning platform header. */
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
    return (courses || [])
      .filter((c: any) => `${c.title} ${c.subtitle || ''} ${c.category || ''} ${(c.tags || []).join(' ')}`.toLowerCase().includes(term))
      .slice(0, 6)
      .map((c: any) => ({
        id: `course-${c.id}`,
        label: c.title,
        meta: `${c.category || 'Course'} · ${credentialTypeLabel(c.credentialType)}`,
        to: `/courses/${c.slug}`,
      }))
  }, [q, courses])

  useEffect(() => { setActive(0) }, [q])
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const submitCatalogSearch = () => {
    const term = q.trim()
    if (term) nav(`/courses?q=${encodeURIComponent(term)}`)
    setOpen(false)
  }

  return (
    <div className="w-full min-w-0" ref={box}>
      <div className="relative">
        <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
        <input
          data-testid="header-search"
          role="combobox"
          aria-expanded={open && results.length > 0}
          aria-controls="header-search-results"
          aria-autocomplete="list"
          aria-label="Search courses"
          value={q}
          placeholder="Search free courses and diplomas"
          onChange={e => { setQ(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={e => {
            if (e.key === 'Escape') { setOpen(false); return }
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); return }
            if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); return }
            if (e.key === 'Enter') {
              e.preventDefault()
              if (results[active]) { nav(results[active].to); setQ('') } else submitCatalogSearch()
              setOpen(false)
            }
          }}
          className="h-11 w-full min-w-0 rounded-full border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 text-sm shadow-sm focus:border-[var(--accent)] focus:outline-none"
        />
        {open && q.trim() && (
          <ul id="header-search-results" role="listbox" aria-label="Course search results" className="absolute left-0 right-0 top-12 z-50 min-w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg">
            {results.length === 0 && (
              <li className="px-3 py-2 text-sm text-[var(--muted)]">
                No course matches. <button type="button" onClick={submitCatalogSearch} className="text-[var(--accent-text)] underline">Search the catalog</button>
              </li>
            )}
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
    </div>
  )
}
