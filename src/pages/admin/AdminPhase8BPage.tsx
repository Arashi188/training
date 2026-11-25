import { useEffect, useState } from 'react'
import { Search, ShieldX, RefreshCw, UserSearch } from 'lucide-react'
import { Btn, Card, Field, Input, PageTitle, Select } from './adminUi'
import {
  listAllCertificates, revokeCertificate, reissueCertificate, adminLedger, learnerInspector,
  type CertificateRow,
} from '../../lib/api/certificates'
import { useAuth } from '../../lib/auth/useAuth'

/** Certificates list — registrar/super_admin (RPCs enforce the same). */
export function AdminCertificatesPage() {
  const [rows, setRows] = useState<CertificateRow[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('all')
  const [error, setError] = useState('')
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [reissueId, setReissueId] = useState<string | null>(null)
  const [name, setName] = useState('')

  const load = () => listAllCertificates().then(setRows).catch(e => setError(e?.message || 'Could not load certificates.'))
  useEffect(() => { void load() }, [])

  const filtered = rows.filter(c => {
    const hay = `${c.credential_code} ${c.learner_name_snapshot} ${c.course_title_snapshot}`.toLowerCase()
    return (!q || hay.includes(q.toLowerCase())) && (status === 'all' || c.status === status)
  })

  return (
    <div className="space-y-4">
      <PageTitle title="Certificates" sub="Issued short-course credentials. Revocation and reissue require a reason recorded in the audit log." />
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <Card title="Issued certificates">
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search code, learner or course" className="pl-9" /></div>
          <Select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter by status"><option value="all">All statuses</option><option value="valid">Valid</option><option value="revoked">Revoked</option></Select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="admin-certificates-table">
            <thead><tr className="border-b border-[var(--border)] text-left text-xs uppercase text-[var(--muted)]"><th>Code</th><th>Learner</th><th>Course</th><th>Score</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{filtered.map(c => (
              <tr key={c.id} className="border-b border-[var(--border)]">
                <td className="py-2 font-mono text-xs"><a className="text-[var(--accent-text)] underline" href={`/certificates/${c.credential_code}`}>{c.credential_code}</a></td>
                <td>{c.learner_name_snapshot}</td><td>{c.course_title_snapshot}</td>
                <td>{c.show_score ? `${c.score}%` : 'Hidden'}</td>
                <td><span className={`rounded-full px-2 py-0.5 text-xs ${c.status === 'valid' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{c.status}</span></td>
                <td className="space-x-1">
                  {c.status === 'valid' && <Btn variant="ghost" onClick={() => { setRevokeId(c.id); setReason('') }}><ShieldX size={14} /> Revoke</Btn>}
                  <Btn variant="ghost" onClick={() => { setReissueId(c.id); setName(c.learner_name_snapshot) }}><RefreshCw size={14} /> Reissue</Btn>
                </td>
              </tr>
            ))}</tbody>
          </table>
          {filtered.length === 0 && <p className="py-6 text-center text-sm text-[var(--muted)]">No certificates match.</p>}
        </div>
      </Card>

      {revokeId && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="text-lg font-semibold">Revoke certificate</h2><Field label="Reason (required)"><Input value={reason} onChange={e => setReason(e.target.value)} /></Field><div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={() => setRevokeId(null)}>Cancel</Btn><Btn onClick={async () => { try { await revokeCertificate(revokeId, reason); setRevokeId(null); void load() } catch (e: any) { setError(e?.message || 'Revoke failed.') } }}>Revoke</Btn></div></div></div>}
      {reissueId && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="text-lg font-semibold">Reissue with corrected name</h2><Field label="Learner display name"><Input value={name} onChange={e => setName(e.target.value)} /></Field><div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={() => setReissueId(null)}>Cancel</Btn><Btn onClick={async () => { try { await reissueCertificate(reissueId, name); setReissueId(null); void load() } catch (e: any) { setError(e?.message || 'Reissue failed.') } }}>Reissue</Btn></div></div></div>}
    </div>
  )
}

/** Learner inspector — registrar/super_admin only (RPC-enforced). */
export function AdminLearnerInspectorPage() {
  const { user } = useAuth()
  const [userId, setUserId] = useState('')
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState('')
  return (
    <div className="space-y-4">
      <PageTitle title="Learner inspector" sub="Registrar and super admin only. Reflection note text appears only where the learner shared it." />
      <Card title="Find a learner">
        <div className="flex flex-wrap gap-2"><Input value={userId} onChange={e => setUserId(e.target.value)} placeholder="Learner user ID (UUID)" className="max-w-md" /><Btn onClick={() => learnerInspector(userId).then(setData).catch(e => setError(e?.message || 'Not permitted or not found.'))}><UserSearch size={15} /> Inspect</Btn></div>
        <p className="mt-2 text-xs text-[var(--muted)]">Signed in as {user?.email}. Access is enforced by the server RPC.</p>
      </Card>
      {error && <p className="text-sm text-rose-700">{error}</p>}
      {data && <Card title="Inspector result"><pre className="overflow-auto rounded-lg bg-[var(--surface-2)] p-3 text-xs">{JSON.stringify(data, null, 2)}</pre><p className="mt-2 text-xs text-[var(--muted)]">Unshared notes are returned as null text; the count above includes all notes.</p></Card>}
    </div>
  )
}

/** Finance ledger — finance/super_admin only (RPC-enforced). */
export function AdminLedgerPage() {
  const [status, setStatus] = useState('all')
  const [type, setType] = useState('all')
  const [days, setDays] = useState(90)
  const [rows, setRows] = useState<any[]>([])
  const [error, setError] = useState('')
  useEffect(() => { adminLedger(status, type, days).then(setRows).catch(e => setError(e?.message || 'Not permitted.')) }, [status, type, days])
  const exportCsv = () => {
    const header = 'id,type,status,amount,reference,at\n'
    const body = rows.slice(0, 500).map(r => [r.id, r.type, r.status, r.amount, `"${String(r.reference || '').replace(/"/g, '""')}"`, r.at].join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([header + body], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = 'cctsrc-ledger.csv'; a.click(); URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-4">
      <PageTitle title="Finance ledger" sub="Unified orders, payments, invoices and donations. Restricted to finance and super admin by the server." />
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <Card title="Transactions">
        <div className="mb-4 flex flex-wrap gap-2">
          <Select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status filter"><option value="all">All statuses</option><option>completed</option><option>pending</option><option>refunded</option><option>demo</option></Select>
          <Select value={type} onChange={e => setType(e.target.value)} aria-label="Type filter"><option value="all">All types</option><option>order</option><option>payment</option><option>invoice</option><option>donation</option></Select>
          <Select value={days} onChange={e => setDays(Number(e.target.value))} aria-label="Date range"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></Select>
          <Btn variant="ghost" onClick={exportCsv}>Export CSV</Btn>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm" data-testid="admin-ledger"><thead><tr className="border-b border-[var(--border)] text-left text-xs uppercase text-[var(--muted)]"><th>Reference</th><th>Type</th><th>Status</th><th>Amount</th><th>Date</th></tr></thead><tbody>{rows.map(r => <tr key={`${r.type}-${r.id}`} className="border-b border-[var(--border)]"><td className="font-mono text-xs">{r.reference}</td><td>{r.type}</td><td>{r.status}</td><td>₦{Number(r.amount).toLocaleString()}</td><td>{new Date(r.at).toLocaleDateString()}</td></tr>)}</tbody></table></div>
        {rows.length === 0 && !error && <p className="py-6 text-center text-sm text-[var(--muted)]">No transactions in this range.</p>}
      </Card>
    </div>
  )
}
