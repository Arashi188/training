import { useMemo, useState } from 'react'
import { useAuditLog } from '../../lib/admin/hooks'
import { Badge, Btn, Card, Empty, Input, Loading, PageTitle, Select, downloadCsv, fmtDateTime } from './adminUi'

type SortKey = 'newest' | 'oldest' | 'actor' | 'action'
const PAGE_SIZE = 20

export function AdminAuditPage() {
  const audit = useAuditLog(500)
  const [q, setQ] = useState('')
  const [action, setAction] = useState('all')
  const [entity, setEntity] = useState('all')
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)

  const rows = audit.data ?? []

  const actions = useMemo(() => Array.from(new Set(rows.map(r => r.action))).sort(), [rows])
  const entities = useMemo(() => Array.from(new Set(rows.map(r => r.entity))).sort(), [rows])

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = rows.filter(r => {
      if (action !== 'all' && r.action !== action) return false
      if (entity !== 'all' && r.entity !== entity) return false
      if (!needle) return true
      return [r.actor, r.action, r.entity, r.entityId, r.detail].some(v => String(v || '').toLowerCase().includes(needle))
    })
    const sorted = [...list]
    if (sortKey === 'actor') sorted.sort((a, b) => a.actor.localeCompare(b.actor))
    else if (sortKey === 'action') sorted.sort((a, b) => a.action.localeCompare(b.action))
    else sorted.sort((a, b) => sortKey === 'oldest' ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at))
    return sorted
  }, [rows, q, action, entity, sortKey])

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = visible.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const exportCsv = () => downloadCsv('cctsrc-audit-log.csv', [
    ['When', 'Actor', 'Action', 'Entity', 'Entity ID', 'Detail (before → after)'],
    ...visible.map(r => [r.at, r.actor, r.action, r.entity, r.entityId, r.detail || '']),
  ])

  return (
    <div className="space-y-4">
      <PageTitle
        title="Audit log"
        sub="Read-only record of every change made in this panel: application decisions, admissions, grades, requests, payments, holds, access grants, content and settings. Expand a row to see the full before → after detail."
        actions={<Btn variant="ghost" onClick={exportCsv} disabled={!visible.length}>Export CSV</Btn>}
      />

      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search actor, action, entity, detail…" value={q} onChange={e => { setQ(e.target.value); setPage(0) }} className="max-w-sm" />
          <Select value={action} onChange={e => { setAction(e.target.value); setPage(0) }} className="max-w-[240px]" aria-label="Filter by action">
            <option value="all">All actions</option>
            {actions.map(a => <option key={a} value={a}>{a}</option>)}
          </Select>
          <Select value={entity} onChange={e => { setEntity(e.target.value); setPage(0) }} className="max-w-[220px]" aria-label="Filter by entity">
            <option value="all">All entities</option>
            {entities.map(e => <option key={e} value={e}>{e}</option>)}
          </Select>
          <Select value={sortKey} onChange={e => { setSortKey(e.target.value as SortKey); setPage(0) }} className="max-w-[150px]" aria-label="Sort">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="actor">Actor A–Z</option>
            <option value="action">Action A–Z</option>
          </Select>
          <span className="text-xs text-slate-500">{visible.length} of {rows.length} entries</span>
        </div>
      </Card>

      <Card title="Log">
        {audit.isLoading && <Loading />}
        {!audit.isLoading && !visible.length && <Empty text="No audit entries match this filter." />}
        {!!pageRows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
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
                {pageRows.map(r => (
                  <tr key={r.id} className="border-b border-slate-100 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDateTime(r.at)}</td>
                    <td className="py-2 pr-3">{r.actor}</td>
                    <td className="py-2 pr-3"><Badge>{r.action}</Badge></td>
                    <td className="py-2 pr-3 font-mono text-xs text-[var(--muted)]">{r.entity}<br />{r.entityId}</td>
                    <td className="py-2 text-[var(--muted)]">
                      {r.detail
                        ? (
                          <>
                            <span className="line-clamp-1">{r.detail}</span>
                            <button className="text-xs text-[#0b2a4a] underline" onClick={() => setOpen(open === r.id ? null : r.id)}>
                              {open === r.id ? 'Hide' : 'Full detail'}
                            </button>
                          </>
                        )
                        : '—'}
                    </td>
                  </tr>
                ))}
                {open && pageRows.some(r => r.id === open) && (() => {
                  const r = pageRows.find(x => x.id === open)
                  if (!r) return null
                  return (
                    <tr className="border-b border-slate-100 bg-[var(--surface-2)]">
                      <td colSpan={5} className="py-3 text-xs">
                        <p className="font-medium text-[var(--muted)] mb-1">Change detail — {r.action} on {r.entity} ({r.entityId})</p>
                        <p className="whitespace-pre-wrap text-[var(--muted)]">{r.detail}</p>
                        <p className="text-slate-400 mt-1">by {r.actor} at {fmtDateTime(r.at)}</p>
                      </td>
                    </tr>
                  )
                })()}
              </tbody>
            </table>
          </div>
        )}
        {visible.length > PAGE_SIZE && (
          <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
            <span>{safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, visible.length)} of {visible.length}</span>
            <div className="flex gap-2">
              <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
              <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
