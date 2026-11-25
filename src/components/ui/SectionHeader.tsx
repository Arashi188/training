import type { ReactNode } from 'react'

export function SectionHeader({ eyebrow, title, lead, center = false, light = false, action }: { eyebrow?: string; title: string; lead?: string; center?: boolean; light?: boolean; action?: ReactNode }) {
  const wrap = center ? 'text-center max-w-3xl mx-auto' : 'text-left'
  return (
    <div className={`${wrap} mb-8 md:mb-10`}>
      <div className={`${!center && action ? 'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4' : ''}`}>
        <div className={`${center ? '' : 'max-w-3xl'}`}>
          {eyebrow && <p className={`text-sm font-semibold uppercase tracking-wide mb-2 ${light ? 'text-[var(--accent)]' : 'text-[#0b2a4a]'}`}>{eyebrow}</p>}
          <h2 className={`font-display font-semibold mb-3 ${light ? 'text-white' : 'text-[var(--ink)]'}`} style={{ fontSize: 'clamp(2rem, 3.2vw, 2.75rem)', lineHeight: 1.15 }}>{title}</h2>
          {lead && <p className={`${light ? 'text-slate-200' : 'text-[var(--muted)]'} text-lg leading-relaxed`}>{lead}</p>}
        </div>
        {action && !center && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  )
}
