import { brand } from '../../config/brand'

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 min-w-0">
      <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-bold ${light ? 'bg-white/10 text-[var(--accent)] border border-white/20' : 'bg-[var(--ink)] text-[var(--accent)]'}`}>C</span>
      {compact ? (
        <span className={`font-semibold whitespace-nowrap ${light ? 'text-white' : 'text-[var(--ink)]'}`}>{brand.shortName}</span>
      ) : (
        <span className="flex flex-col leading-tight min-w-0">
          <span className={`font-semibold whitespace-nowrap ${light ? 'text-white' : 'text-[var(--ink)]'}`}>{brand.shortName}</span>
          <span className={`hidden sm:block text-[11px] whitespace-nowrap ${light ? 'text-slate-200' : 'text-slate-500'}`}>{brand.name.replace(' and ', ' & ')}</span>
        </span>
      )}
    </span>
  )
}
