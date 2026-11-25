// Shared UI primitives for the admin modules: cards, badges, form controls,
// loading/empty states, date formatting and CSV export.

import type { ReactNode } from 'react'

export function Card({ title, actions, children, className = '' }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          {title && <h2 className="font-semibold text-[var(--ink)]">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className="text-sm text-[var(--muted)] space-y-2">{children}</div>
    </section>
  )
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--ink)]">{title}</h1>
        {sub && <p className="text-sm text-[var(--muted)] mt-1 max-w-3xl">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

const toneClass: Record<string, string> = {
  slate: 'bg-[var(--surface-2)] text-[var(--muted)]',
  green: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-800',
  navy: 'bg-[var(--ink)] text-white',
  gold: 'bg-[var(--accent)]/20 text-[#7a5a05]',
}

export function Badge({ tone = 'slate', children }: { tone?: keyof typeof toneClass | string; children: ReactNode }) {
  return <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${toneClass[tone] || toneClass.slate}`}>{children}</span>
}

const statusTone: Record<string, string> = {
  Received: 'slate', 'Under review': 'amber', Interview: 'navy', Admitted: 'green',
  'Offer accepted': 'green', Waitlisted: 'gold', Denied: 'red',
  'Documents needed': 'amber', 'Not admitted': 'red',
  active: 'green', graduated: 'green', interrupted: 'amber', inactive: 'amber',
  withdrawn: 'red', dismissed: 'red',
  new: 'amber', archived: 'slate',
  demo: 'gold',
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone[status] || 'slate'}>{status}</Badge>
}

export function Btn({ variant = 'primary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'gold'; 'data-testid'?: string }) {
  const styles = {
    primary: 'bg-[var(--ink)] text-white hover:brightness-110',
    gold: 'bg-[var(--accent)] text-[#0b2a4a] hover:brightness-105 font-semibold',
    ghost: 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] hover:bg-[var(--surface-2)]',
    danger: 'bg-[var(--surface)] text-red-700 border border-red-200 hover:bg-red-50',
  }
  return <button {...props} className={`h-9 px-3 rounded-lg text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`} />
}

const fieldCls = 'w-full h-9 px-3 rounded-lg border border-[var(--border)] text-sm bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[#0b2a4a]/30'

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldCls} ${props.className || ''}`} />
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement> & { 'data-testid'?: string }) {
  return <select {...props} className={`${fieldCls} ${props.className || ''}`} />
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldCls} h-auto min-h-[80px] py-2 leading-snug ${props.className || ''}`} />
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-[var(--muted)] mb-1">{label}</span>
      {children}
    </label>
  )
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <p className="text-sm text-slate-500 py-4">{text}</p>
}

export function Empty({ text }: { text: string }) {
  return <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-[var(--border)] rounded-lg">{text}</p>
}

export function fmtDate(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export function fmtDateTime(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

/** Download rows as a CSV file (BOM so Excel opens UTF-8 correctly). */
export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows
    .map(r => r.map(c => {
      const s = String(c ?? '')
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }).join(','))
    .join('\r\n')
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

/** Simple tab bar used by modules with several views. */
export function Tabs({ tabs, active, onChange }: { tabs: { key: string; label: string }[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="flex gap-1 border-b border-[var(--border)] mb-4 overflow-x-auto">
      {tabs.map(t => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`shrink-0 whitespace-nowrap px-4 py-2 text-sm font-medium border-b-2 -mb-px ${active === t.key ? 'border-[#0b2a4a] text-[#0b2a4a]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-16 overflow-y-auto" onClick={onClose}>
      <div className="bg-[var(--surface)] rounded-xl shadow-xl w-full max-w-2xl p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-[var(--muted)] text-xl leading-none">&times;</button>
        </div>
        <div className="text-sm text-[var(--muted)] space-y-3">{children}</div>
      </div>
    </div>
  )
}
