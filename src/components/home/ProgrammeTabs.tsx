import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'

export type ProgrammeInfo = {
  key: string
  label: string
  semesters: string
  mode: string
  forWhom: string
  points: string[]
  to: string
}

export function ProgrammeTabs({ items }: { items: ProgrammeInfo[] }) {
  const [active, setActive] = useState(items[0]?.key)
  const [open, setOpen] = useState<string | null>(items[0]?.key ?? null)
  const current = items.find((i) => i.key === active) || items[0]
  return (
    <div>
      {/* Desktop: vertical tabs */}
      <div className="hidden md:grid md:grid-cols-[240px_1fr] gap-6">
        <div className="space-y-1">
          {items.map((item) => (
            <button key={item.key} onClick={() => setActive(item.key)} className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${active === item.key ? 'bg-[var(--ink)] text-white border-[#0b2a4a]' : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)] hover:border-[var(--border)]'}`}>
              <div className="font-medium">{item.label}</div>
              <div className={`text-xs mt-0.5 ${active === item.key ? 'text-slate-200' : 'text-slate-500'}`}>{item.mode}</div>
            </button>
          ))}
        </div>
        {current && <Panel item={current} />}
      </div>
      {/* Mobile: accordion */}
      <div className="md:hidden space-y-3">
        {items.map((item) => {
          const isOpen = open === item.key
          return (
            <div key={item.key} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : item.key)} className="w-full flex items-center justify-between gap-3 p-4 text-left" aria-expanded={isOpen}>
                <div><div className="font-medium text-[var(--ink)]">{item.label}</div><div className="text-xs text-slate-500 mt-0.5">{item.mode}</div></div>
                <ChevronDown size={18} className={`text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && <div className="px-4 pb-4"><Panel item={item} compact /></div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Panel({ item, compact = false }: { item: ProgrammeInfo; compact?: boolean }) {
  return (
    <div className={`${compact ? '' : 'bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 lg:p-8'} h-full`}> 
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="inline-flex rounded-full bg-[var(--ink)]/5 text-[#0b2a4a] border border-[#0b2a4a]/10 px-3 py-1 text-sm font-medium">{item.semesters}</span>
        <span className="inline-flex rounded-full bg-[var(--accent)]/10 text-slate-800 border border-[var(--accent)]/30 px-3 py-1 text-sm font-medium">{item.mode}</span>
      </div>
      <p className="text-[var(--muted)] mb-4"><span className="font-medium text-[var(--ink)]">Who it's for: </span>{item.forWhom}</p>
      <h4 className="font-medium text-[var(--ink)] mb-2">What you'll study</h4>
      <ul className="space-y-2 mb-6">
        {item.points.map((p) => <li key={p} className="flex gap-2 text-[var(--muted)]"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" /><span>{p}</span></li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link to={item.to} className="h-11 px-5 inline-flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--ink)] hover:bg-[var(--surface-2)] font-medium">View programme</Link>
        <Link to="/admissions/apply" className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-[var(--ink)] text-white hover:bg-[var(--ink-2)] font-medium">Apply</Link>
      </div>
    </div>
  )
}
