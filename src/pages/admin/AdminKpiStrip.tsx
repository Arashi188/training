import { useEffect, useState } from 'react'
import { adminKpis } from '../../lib/api/certificates'

const PERIODS = ['7', '30', '90', 'all'] as const

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${28 - (v / max) * 24}`).join(' ')
  return <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-24" aria-hidden><polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
}

export function AdminKpiStrip() {
  const [period, setPeriod] = useState<string>('30')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    adminKpis(period).then(d => { if (!cancelled) setData(d) }).catch(e => { if (!cancelled) setError(e?.message || 'Could not load KPIs.') })
    return () => { cancelled = true }
  }, [period])

  const metrics = data ? [
    { label: 'Total students', key: 'students', value: data.students?.value, previous: data.students?.previous },
    { label: 'Active learners', key: 'activeLearners', value: data.activeLearners?.value, previous: data.activeLearners?.previous },
    { label: 'Course completions', key: 'completions', value: data.completions?.value, previous: data.completions?.previous },
    { label: 'Certificates issued', key: 'certificates', value: data.certificates?.value, previous: data.certificates?.previous },
    ...(data.canSeeMoney ? [{ label: 'Recorded payments', key: 'payments', value: data.payments?.value, previous: data.payments?.previous }] : []),
  ] : []

  return (
    <section className="space-y-3" data-testid="admin-kpis">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-[var(--ink)]">Overview at a glance</h2>
        <div className="flex gap-1 rounded-lg border border-[var(--border)] p-1" role="group" aria-label="KPI period">
          {PERIODS.map(p => <button key={p} onClick={() => setPeriod(p)} className={`h-7 px-3 rounded-md text-xs ${period === p ? 'bg-[var(--ink)] text-white' : 'hover:bg-[var(--surface-2)]'}`}>{p === 'all' ? 'All time' : `${p} days`}</button>)}
        </div>
      </div>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map(m => {
          const prev = Number(m.previous || 0)
          const value = Number(m.value || 0)
          const trend = prev > 0 ? Math.round(((value - prev) / prev) * 100) : (value > 0 ? 100 : 0)
          return (
            <div key={m.key} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4" data-testid={`kpi-${m.key}`}>
              <p className="text-xs uppercase tracking-wide text-[var(--muted)]">{m.label}</p>
              <p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{m.key === 'payments' ? `₦${Number(value).toLocaleString()}` : value.toLocaleString()}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className={`text-xs ${trend >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{trend >= 0 ? '+' : ''}{trend}% vs previous</span>
                <Sparkline values={[prev, value]} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
