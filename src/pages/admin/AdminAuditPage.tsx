import { useMemo, useState } from 'react'
import { useAuditLog } from '../../lib/admin/hooks'
import { Badge, Card, Empty, Input, Loading, PageTitle, Select, fmtDateTime } from './adminUi'

export function AdminAuditPage() {
  const audit = useAuditLog(200)
  const [q, setQ] = useState('')
  const [action, setAction] = useState('all')

  const rows = audit.data ?? []

  const actions = useMemo(() => Array.from(new Set(rows.map(r => r.action))).sort(), [rows])

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter(r => {
      if (action !== 'all' && r.action !== action) return false
      if (!needle) return true
      return [r.actor, r.action, r.entity, r.entityId, r.detail].some(v => String(v || '').toLowerCase().includes(needle))
    })
  }, [rows, q, action])

  return (
    <div className="space-y-4">
      <PageTitle
        title="Audit log"
        sub="Read-only record of every change made in this panel: application decisions, admissions, grades, access grants, coupons, content and settings."
      />

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search actor, action, entity, detail…" value={q} onChange={e => setQ(e.target.value)} className="max-w-sm" />
          <Select value={action} onChange={e => setAction(e.target.value)} className="max-w-[260px]" aria-label="Filter by action">
            <option value="all">All actions</option>
            {actions.map(a => <option key={a} value={a}>{a}</option>)}
          </Select>
          <span className="text-xs text-slate-500">{visible.length} of {rows.length} entries</span>
        </div>
      </Card>

      <Card title="Log">
        {audit.isLoading && <Loading />}
        {!audit.isLoading && !visible.length && <Empty text="No audit entries match this filter." />}
        {!!visible.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">When</th>
                  <th className="py-2 pr-3 font-medium">Actor</th>
                  <th className="py-2 pr-3 font-medium">Action</th>
                  <th className="py-2 pr-3 font-medium">Entity</th>
                  <th className="py-2 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(r => (
                  <tr key={r.id} className="border-b border-slate-100 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{fmtDateTime(r.at)}</td>
                    <td className="py-2 pr-3">{r.actor}</td>
                    <td className="py-2 pr-3"><Badge>{r.action}</Badge></td>
                    <td className="py-2 pr-3 font-mono text-xs text-slate-600">{r.entity}<br />{r.entityId}</td>
                    <td className="py-2 text-slate-700">{r.detail || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
