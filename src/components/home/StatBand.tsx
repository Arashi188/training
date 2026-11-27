type Stat = { value: string; label: string; note?: string }

export function StatBand({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6 lg:gap-0 lg:divide-x lg:divide-slate-200">
      {stats.map((s) => (
        <div key={s.label} className="lg:px-6 first:lg:pl-0 last:lg:pr-0">
          <div className="font-display font-semibold text-[var(--ink)] leading-none break-words" style={{ fontSize: 'clamp(2rem, 3vw, 2.75rem)' }}>{s.value}</div>
          <div className="mt-2 text-sm font-medium text-[var(--ink)]">{s.label}</div>
          {s.note && <div className="mt-1 text-sm text-slate-500">{s.note}</div>}
        </div>
      ))}
    </div>
  )
}
