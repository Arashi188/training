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
            <button key={item.key} onClick={() => setActive(item.key)} className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${active === item.key ? 'bg-[#0b2a4a] text-white border-[#0b2a4a]' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'}`}>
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
            <div key={item.key} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : item.key)} className="w-full flex items-center justify-between gap-3 p-4 text-left" aria-expanded={isOpen}>
                <div><div className="font-medium text-slate-900">{item.label}</div><div className="text-xs text-slate-500 mt-0.5">{item.mode}</div></div>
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
    <div className={`${compact ? '' : 'bg-white border border-slate-200 rounded-2xl p-6 lg:p-8'} h-full`}> 
      <div className="flex flex-wrap gap-2 mb-4">
        <span className="inline-flex rounded-full bg-[#0b2a4a]/5 text-[#0b2a4a] border border-[#0b2a4a]/10 px-3 py-1 text-sm font-medium">{item.semesters}</span>
        <span className="inline-flex rounded-full bg-[#d4a017]/10 text-slate-800 border border-[#d4a017]/30 px-3 py-1 text-sm font-medium">{item.mode}</span>
      </div>
      <p className="text-slate-700 mb-4"><span className="font-medium text-slate-900">Who it's for: </span>{item.forWhom}</p>
      <h4 className="font-medium text-slate-900 mb-2">What you'll study</h4>
      <ul className="space-y-2 mb-6">
        {item.points.map((p) => <li key={p} className="flex gap-2 text-slate-700"><span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#d4a017] shrink-0" /><span>{p}</span></li>)}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link to={item.to} className="h-11 px-5 inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-900 hover:bg-slate-50 font-medium">View programme</Link>
        <Link to="/admissions/apply" className="h-11 px-5 inline-flex items-center justify-center rounded-lg bg-[#0b2a4a] text-white hover:bg-[#123a63] font-medium">Apply</Link>
      </div>
    </div>
  )
}
