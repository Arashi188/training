import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

export type FaqItem = { q: string; a: string }

export function FaqAccordion({ items, defaultOpen = 0 }: { items: FaqItem[]; defaultOpen?: number | null }) {
  const [open, setOpen] = useState<number | null>(defaultOpen)
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const isOpen = open === i
        return (
          <div key={item.q} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden">
            <button onClick={() => setOpen(isOpen ? null : i)} className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 text-left" aria-expanded={isOpen}>
              <span className="font-medium text-[var(--ink)]">{item.q}</span>
              <ChevronDown size={18} className={`shrink-0 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-[var(--muted)] leading-relaxed">{item.a}</div>}
          </div>
        )
      })}
    </div>
  )
}
