type Status = 'accredited' | 'affiliated' | 'partnered' | 'in progress' | 'partner' | string

export function StatusBadge({ status }: { status: Status }) {
  const s = status.toLowerCase()
  const styles = s === 'accredited'
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : s === 'affiliated'
    ? 'bg-sky-50 text-sky-800 border-sky-200'
    : s === 'partnered' || s === 'partner'
    ? 'bg-violet-50 text-violet-800 border-violet-200'
    : 'bg-amber-50 text-amber-800 border-amber-200'
  const label = s === 'in progress' ? 'In progress' : s.charAt(0).toUpperCase() + s.slice(1)
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}>{label}</span>
}
