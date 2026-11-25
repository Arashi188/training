import type { ReactNode } from 'react'

export function IconTile({ icon, title, children, href }: { icon: ReactNode; title: string; children?: ReactNode; href?: string }) {
  const inner = (
    <>
      <div className="h-11 w-11 rounded-xl bg-[var(--ink)]/5 text-[#0b2a4a] border border-[#0b2a4a]/10 inline-flex items-center justify-center mb-3">{icon}</div>
      <h3 className="font-semibold text-[var(--ink)] mb-1">{title}</h3>
      {children && <div className="text-sm text-[var(--muted)] leading-relaxed">{children}</div>}
    </>
  )
  if (href) return <a href={href} className="block group">{inner}</a>
  return <div>{inner}</div>
}
