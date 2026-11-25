import { useMemo, useState } from 'react'
import {
  useAwardScholarship, useHolds, useInstallments, useInvoices, useLedger, usePayments,
  usePlaceHold, useRecordPayment, useReleaseHold, useSaveInvoice, useSaveInstallmentPlan,
  useScholarshipAwards, useScholarships, useSessions, useSettings, useStudents,
} from '../../lib/admin/hooks'
import { additionalFees, feeColumns, paymentSchedule, refundPolicy, scholarships as scholarshipCopy, tuitionFees } from '../../data/fees'
import { netAfterDiscount, splitInstallments } from '../../lib/finance'
import { canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Modal, PageTitle, Select, Tabs, Textarea,
  downloadCsv, fmtDate,
} from './adminUi'
import type { InvoiceRow, PaymentRow } from '../../lib/admin/store'

type TabKey = 'fees' | 'invoices' | 'payments' | 'ledger' | 'balances' | 'installments' | 'scholarships'

const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`
const OPEN_STATUSES = ['unpaid', 'partial'] as const

const methodLabel: Record<string, string> = {
  bank_transfer: 'Bank transfer', cash: 'Cash', pos: 'POS', cheque: 'Cheque', other: 'Other',
}

/** Parse a fee-table cell like “₦5,000” or “Free” into naira. */
function cellAmount(value: string): number {
  return Number(value.replace(/[^\d]/g, '')) || 0
}

/** Index of a student level in the §3.5 fee columns. */
function levelIndex(level: string): number {
  const l = (level || '').toLowerCase()
  if (['phd', 'doctoral', 'doctorate'].includes(l)) return 4
  return Math.max(0, feeColumns.findIndex((c) => c.toLowerCase() === l))
}

export function AdminFinancePage() {
  const [tab, setTab] = useState<TabKey>('invoices')
  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const canMoney = canDo(role, 'canManageMoney')

  const students = useStudents()
  const invoices = useInvoices()
  const payments = usePayments()
  const ledger = useLedger()
  const holds = useHolds()
  const installments = useInstallments()
  const scholarships = useScholarships()
  const awards = useScholarshipAwards()
  const sessions = useSessions()

  const loading = students.isLoading || invoices.isLoading || payments.isLoading || ledger.isLoading
    || holds.isLoading || installments.isLoading || scholarships.isLoading || awards.isLoading

  const studentName = (id: string) => (students.data ?? []).find((s) => s.id === id)?.name || id
  const studentLevel = (id: string) => (students.data ?? []).find((s) => s.id === id)?.level || ''
  const invoiceNo = (id: string) => (invoices.data ?? []).find((i) => i.id === id)?.number || '—'

  /** Balance per the §3.5 rule (mirrors sync_balance_hold): invoices − payments. */
  const balances = useMemo(() => {
    const map = new Map<string, number>()
    for (const i of invoices.data ?? []) if (i.status !== 'void') map.set(i.studentId, (map.get(i.studentId) ?? 0) + i.total)
    for (const p of payments.data ?? []) map.set(p.studentId, (map.get(p.studentId) ?? 0) - p.amount)
    return map
  }, [invoices.data, payments.data])

  if (loading) return <Loading text="Loading finance…" />
  if (invoices.isError) {
    return (
      <Card title="Finance">
        <p className="text-red-700">{(invoices.error as Error)?.message || 'Could not load invoices.'}</p>
        <Btn variant="ghost" onClick={() => invoices.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Finance"
        sub="Manual billing only — §3.5 fee schedule, invoices and ledger, printable receipts, 3–4 interest-free installments, scholarships and balance holds. No payment gateway: every record is entered by staff."
      />
      {!canMoney && (
        <Card>
          <p className="text-xs text-slate-500">Your role can view finance records. The finance officer or super admin enters payments and holds.</p>
        </Card>
      )}
      <Tabs
        tabs={[
          { key: 'invoices', label: 'Invoices' },
          { key: 'payments', label: 'Payments & receipts' },
          { key: 'ledger', label: 'Ledger' },
          { key: 'balances', label: 'Balances & holds' },
          { key: 'installments', label: 'Installments' },
          { key: 'scholarships', label: 'Scholarships' },
          { key: 'fees', label: 'Fee schedule §3.5' },
        ]}
        active={tab}
        onChange={(k) => setTab(k as TabKey)}
      />
      {tab === 'fees' && <FeesTab />}
      {tab === 'invoices' && <InvoicesTab canMoney={canMoney} studentName={studentName} studentLevel={studentLevel} />}
      {tab === 'payments' && <PaymentsTab canMoney={canMoney} studentName={studentName} invoiceNo={invoiceNo} />}
      {tab === 'ledger' && <LedgerTab studentName={studentName} />}
      {tab === 'balances' && (
        <BalancesTab canMoney={canMoney} balances={balances} studentName={studentName} holds={holds.data ?? []} />
      )}
      {tab === 'installments' && (
        <InstallmentsTab canMoney={canMoney} plans={installments.data ?? []} invoices={invoices.data ?? []} invoiceNo={invoiceNo} studentName={studentName} />
      )}
      {tab === 'scholarships' && (
        <ScholarshipsTab canMoney={canMoney} awards={awards.data ?? []} scholarships={scholarships.data ?? []} studentName={studentName} sessions={(sessions.data ?? []).map((s) => s.name)} />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────── fee schedule ─────────────
function FeesTab() {
  const settings = useSettings()
  const year = settings.data?.feeScheduleYear ?? new Date().getFullYear()

  const renderTable = (rows: typeof tuitionFees, title: string) => (
    <Card title={title}>
      <div className="overflow-x-auto -mx-4 px-4">
        <table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
              <th className="py-2 pr-3">Item</th>
              {feeColumns.map((c) => <th key={c} className="py-2 pr-3 text-right">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-slate-100">
                <td className="py-2 pr-3 text-[var(--muted)]">
                  {r.label}
                  {r.note && <span className="block text-[11px] text-slate-400">{r.note}</span>}
                </td>
                {r.values.map((v, i) => (
                  <td key={i} className="py-2 pr-3 text-right whitespace-nowrap text-[var(--muted)]">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )

  return (
    <div className="space-y-4">
      <Card>
        <p className="text-xs text-[var(--muted)]">
          Published schedule for the <span className="font-medium">{year}</span> fee year (set in Settings).
          Tuition is fully subsidised — students pay maintenance and service fees only. Use these amounts when
          building invoices; “Campus” items do not apply to distance students.
        </p>
      </Card>
      {renderTable(tuitionFees, 'Tuition & required fees (§3.5)')}
      {renderTable(additionalFees, 'Additional fees')}

      <Card title="Payment schedule">
        <ul className="text-xs text-[var(--muted)] list-disc pl-4 space-y-1">
          {paymentSchedule.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <p className="text-xs text-slate-500 pt-2">
          Fees may be paid in 3–4 interest-free installments — create the plan under Installments.
        </p>
      </Card>

      <Card title="Refund policy">
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="w-full text-sm min-w-[480px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                <th className="py-2 pr-3">Situation</th>
                <th className="py-2">Refund</th>
              </tr>
            </thead>
            <tbody>
              {refundPolicy.map((r) => (
                <tr key={r.situation} className="border-b border-slate-100">
                  <td className="py-2 pr-3 text-[var(--muted)]">{r.situation}</td>
                  <td className="py-2 text-[var(--muted)]">{r.refund}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Scholarships (§3.5)">
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          {scholarshipCopy.map((s) => (
            <div key={s.name} className="border border-[var(--border)] rounded-lg p-3 bg-[var(--surface-2)]">
              <p className="font-medium text-slate-800">{s.name} <Badge tone="gold">{s.award}</Badge></p>
              <p className="text-[var(--muted)] mt-1">{s.criteria}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500 pt-2">Awards are recorded under the Scholarships tab and credited in the ledger.</p>
      </Card>
    </div>
  )
}

// ────────────────────────────────────────────────── invoices ──────────────
type InvoiceLineDraft = { label: string; amount: number }

function InvoicesTab({ canMoney, studentName, studentLevel }: { canMoney: boolean; studentName: (id: string) => string; studentLevel: (id: string) => string }) {
  const invoices = useInvoices()
  const students = useStudents()
  const save = useSaveInvoice()
  const pushToast = useLmsStore((s) => s.pushToast)

  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<{
    id?: string; studentId: string; title: string; lines: InvoiceLineDraft[]
    discount: string; dueDate: string; notes: string; levelIdx: number
  }>({ studentId: '', title: '', lines: [], discount: '0', dueDate: '', notes: '', levelIdx: 2 })

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (invoices.data ?? []).filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false
      if (!needle) return true
      return [i.number, i.title, studentName(i.studentId), i.notes ?? '']
        .some((v) => String(v ?? '').toLowerCase().includes(needle))
    })
  }, [invoices.data, statusFilter, q, studentName])

  const subtotal = draft.lines.reduce((s, l) => s + l.amount, 0)
  const total = netAfterDiscount(subtotal, Number(draft.discount || 0))

  const startNew = () => setDraft({
    studentId: '', title: `Semester fees`, lines: [], discount: '0',
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), notes: '', levelIdx: 2,
  })

  const toggleFeeRow = (label: string, amount: number) => {
    setDraft((d) => ({
      ...d,
      lines: d.lines.some((l) => l.label === label)
        ? d.lines.filter((l) => l.label !== label)
        : [...d.lines, { label, amount }],
    }))
  }

  const submit = () => {
    if (!draft.studentId) { pushToast('Choose a student', 'error'); return }
    if (!draft.title.trim()) { pushToast('Enter an invoice title', 'error'); return }
    if (!draft.lines.length) { pushToast('Pick at least one fee item or add a custom line', 'error'); return }
    const year = new Date().getFullYear()
    const seq = (invoices.data ?? []).filter((i) => i.number.includes(`/${year}/`)).length + 1
    const number = draft.id
      ? (invoices.data ?? []).find((i) => i.id === draft.id)?.number ?? `CCT/INV/${year}/${String(seq).padStart(4, '0')}`
      : `CCT/INV/${year}/${String(seq).padStart(4, '0')}`
    save.mutate(
      {
        id: draft.id, number, studentId: draft.studentId, title: draft.title.trim(),
        lines: draft.lines, subtotal, discount: Number(draft.discount || 0),
        dueDate: draft.dueDate, notes: draft.notes.trim() || undefined,
      },
      {
        onSuccess: () => { setEditing(false); pushToast(`Invoice ${number} saved`, 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not save the invoice', 'error'),
      },
    )
  }

  const exportCsv = () => downloadCsv('cctsrc-invoices.csv', [
    ['Number', 'Student', 'Title', 'Subtotal', 'Discount', 'Total', 'Paid', 'Balance', 'Status', 'Due', 'Created'],
    ...rows.map((i) => [
      i.number, studentName(i.studentId), i.title, i.subtotal, i.discount, i.total, i.paid,
      i.total - i.paid, i.status, i.dueDate, i.createdAt,
    ]),
  ])

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search number, student, title…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-[260px]" />
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-[160px]" aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="void">Void</option>
          </Select>
          <span className="text-xs text-slate-500">{rows.length} of {(invoices.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card
        title="Invoices"
        actions={<>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
          <Btn variant="gold" disabled={!canMoney} onClick={() => { startNew(); setEditing(true) }}>New invoice</Btn>
        </>}
      >
        {!rows.length && <Empty text={(invoices.data ?? []).length ? 'No invoices match your filters.' : 'No invoices yet — create one from the §3.5 fee schedule.'} />}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3 text-right">Total</th>
                  <th className="py-2 pr-3 text-right">Paid</th>
                  <th className="py-2 pr-3 text-right">Balance</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Due</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-mono text-xs text-[var(--muted)] whitespace-nowrap">{i.number}</td>
                    <td className="py-2 pr-3">{studentName(i.studentId)}</td>
                    <td className="py-2 pr-3">
                      <p className="text-slate-800">{i.title}</p>
                      {!!i.lines.length && (
                        <p className="text-[11px] text-slate-400">{i.lines.map((l) => l.label).join(' · ')}</p>
                      )}
                      {i.notes && <p className="text-[11px] text-slate-400">{i.notes}</p>}
                    </td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">{naira(i.total)}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap text-[var(--muted)]">{naira(i.paid)}</td>
                    <td className={`py-2 pr-3 text-right whitespace-nowrap font-medium ${i.total - i.paid > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      {naira(i.total - i.paid)}
                    </td>
                    <td className="py-2 pr-3">
                      <Badge tone={i.status === 'paid' ? 'green' : i.status === 'partial' ? 'amber' : i.status === 'void' ? 'slate' : 'red'}>
                        {i.status}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3 text-[var(--muted)] whitespace-nowrap">{fmtDate(i.dueDate)}</td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <Btn variant="ghost" disabled={!canMoney || i.status === 'void'} onClick={() => {
                        setDraft({
                          id: i.id, studentId: i.studentId, title: i.title, lines: i.lines,
                          discount: String(i.discount), dueDate: i.dueDate, notes: i.notes ?? '', levelIdx: levelIndex(studentLevel(i.studentId)),
                        })
                        setEditing(true)
                      }}>Edit</Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {editing && (
        <Modal title={draft.id ? 'Edit invoice' : 'New invoice'} onClose={() => setEditing(false)}>
          <Field label="Student">
            <Select value={draft.studentId} onChange={(e) => setDraft({ ...draft, studentId: e.target.value, levelIdx: levelIndex(studentLevel(e.target.value)) })}>
              <option value="">Choose a student…</option>
              {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} — {s.level}</option>)}
            </Select>
          </Field>
          <Field label="Title">
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="2026/2027 First Semester fees" />
          </Field>

          <div>
            <p className="text-xs font-medium text-[var(--muted)] mb-1">§3.5 fee items for {feeColumns[draft.levelIdx] ?? 'this level'}</p>
            <div className="max-h-48 overflow-y-auto border border-[var(--border)] rounded-lg p-2 space-y-1">
              {[...tuitionFees, ...additionalFees].map((row) => {
                const amount = cellAmount(row.values[draft.levelIdx] ?? '0')
                const checked = draft.lines.some((l) => l.label === row.label)
                return (
                  <label key={row.label} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" className="h-4 w-4 rounded accent-[#0b2a4a]" checked={checked}
                        onChange={() => toggleFeeRow(row.label, amount)} disabled={amount === 0 && !checked} />
                      {row.label}
                    </span>
                    <span className="text-slate-500 whitespace-nowrap">{naira(amount)}</span>
                  </label>
                )
              })}
            </div>
          </div>

          {!!draft.lines.length && (
            <div className="border border-[var(--border)] rounded-lg p-2 text-xs space-y-1">
              {draft.lines.map((l) => (
                <div key={l.label} className="flex justify-between gap-2">
                  <span>{l.label}</span>
                  <span className="flex gap-2 items-center">
                    {naira(l.amount)}
                    <button className="text-red-600 underline" onClick={() => toggleFeeRow(l.label, l.amount)}>remove</button>
                  </span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-100 pt-1 font-medium">
                <span>Subtotal</span><span>{naira(subtotal)}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Discount (₦)">
              <Input inputMode="numeric" value={draft.discount} onChange={(e) => setDraft({ ...draft, discount: e.target.value })} />
            </Field>
            <Field label="Due date">
              <Input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <Textarea rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </Field>
          <p className="text-xs font-medium text-[var(--muted)]">Invoice total: {naira(total)}</p>
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setEditing(false)}>Cancel</Btn>
            <Btn onClick={submit} disabled={save.isPending}>{save.isPending ? 'Saving…' : draft.id ? 'Save invoice' : 'Create invoice'}</Btn>
          </div>
          <p className="text-xs text-slate-500">
            Creating an invoice posts a charge to the student’s ledger. An outstanding balance automatically places a
            §3.5 hold (transcripts and diplomas withheld) until it is settled.
          </p>
        </Modal>
      )}
    </div>
  )
}

// ───────────────────────────────────────────────── payments ───────────────
function PaymentsTab({ canMoney, studentName, invoiceNo }: { canMoney: boolean; studentName: (id: string) => string; invoiceNo: (id: string) => string }) {
  const payments = usePayments()
  const invoices = useInvoices()
  const record = useRecordPayment()
  const pushToast = useLmsStore((s) => s.pushToast)

  const [q, setQ] = useState('')
  const [recording, setRecording] = useState(false)
  const [receipt, setReceipt] = useState<PaymentRow | null>(null)
  const [draft, setDraft] = useState({ invoiceId: '', amount: '', method: 'bank_transfer', reference: '', notes: '' })

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (payments.data ?? []).filter((p) =>
      !needle || [p.receiptNumber, p.reference, studentName(p.studentId), invoiceNo(p.invoiceId), methodLabel[p.method]]
        .some((v) => String(v ?? '').toLowerCase().includes(needle)))
  }, [payments.data, q, studentName, invoiceNo])

  const openInvoice = (invoices.data ?? []).find((i) => i.id === draft.invoiceId)
  const remaining = openInvoice ? openInvoice.total - openInvoice.paid : 0

  const submit = () => {
    if (!draft.invoiceId) { pushToast('Choose an invoice', 'error'); return }
    const amount = Number(draft.amount)
    if (!amount || amount <= 0) { pushToast('Enter an amount above zero', 'error'); return }
    if (amount > remaining) { pushToast(`Amount exceeds the outstanding balance (${naira(remaining)})`, 'error'); return }
    record.mutate(
      {
        invoiceId: draft.invoiceId, studentId: openInvoice!.studentId, amount,
        method: draft.method as 'bank_transfer' | 'cash' | 'pos' | 'cheque' | 'other',
        reference: draft.reference.trim(), notes: draft.notes.trim() || undefined,
      },
      {
        onSuccess: (p) => {
          setRecording(false)
          setDraft({ invoiceId: '', amount: '', method: 'bank_transfer', reference: '', notes: '' })
          setReceipt(p)
          pushToast(`Payment recorded — receipt ${p.receiptNumber}`, 'success')
        },
        onError: (err: Error) => pushToast(err.message || 'Could not record the payment', 'error'),
      },
    )
  }

  const printReceipt = (p: PaymentRow) => {
    const inv = (invoices.data ?? []).find((i) => i.id === p.invoiceId)
    const w = window.open('', '_blank', 'width=640,height=760')
    if (!w) { pushToast('Allow pop-ups to print receipts', 'error'); return }
    w.document.write(`<!doctype html><html><head><title>${p.receiptNumber}</title><style>
      body{font-family:Georgia,serif;color:#111;margin:40px;line-height:1.5}
      h1{font-size:20px;margin:0 0 4px} .muted{color:#666;font-size:12px}
      table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
      td{padding:6px 0;border-bottom:1px solid #ddd} .r{text-align:right}
      .tot{font-size:16px;font-weight:bold} .foot{margin-top:24px;font-size:11px;color:#666}
      .brand{border-bottom:2px solid #0b2a4a;padding-bottom:8px;margin-bottom:16px}
    </style></head><body>
      <div class="brand"><h1>CCTSRC</h1><div class="muted">Centre for Contemporary Theological Studies &amp; Religious Culture — Official Receipt</div></div>
      <table>
        <tr><td>Receipt number</td><td class="r"><b>${p.receiptNumber}</b></td></tr>
        <tr><td>Date</td><td class="r">${fmtDate(p.paidAt)}</td></tr>
        <tr><td>Received from</td><td class="r">${studentName(p.studentId)}</td></tr>
        <tr><td>Against invoice</td><td class="r">${inv ? `${inv.number} — ${inv.title}` : '—'}</td></tr>
        <tr><td>Method</td><td class="r">${methodLabel[p.method] ?? p.method}</td></tr>
        <tr><td>Reference</td><td class="r">${p.reference || '—'}</td></tr>
        <tr><td class="tot">Amount received</td><td class="r tot">${naira(p.amount)}</td></tr>
        <tr><td>Recorded by</td><td class="r">${p.recordedBy || 'finance'}</td></tr>
      </table>
      <p class="foot">Generated by the CCTSRC finance dashboard for a manually recorded payment. Retain for your records.</p>
    </body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 300)
  }

  const exportCsv = () => downloadCsv('cctsrc-payments.csv', [
    ['Receipt', 'Date', 'Student', 'Invoice', 'Amount', 'Method', 'Reference', 'Notes', 'Recorded by'],
    ...rows.map((p) => [
      p.receiptNumber, p.paidAt, studentName(p.studentId), invoiceNo(p.invoiceId),
      p.amount, methodLabel[p.method] ?? p.method, p.reference, p.notes ?? '', p.recordedBy,
    ]),
  ])

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Input placeholder="Search receipt, student, reference…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-[280px]" />
          <span className="text-xs text-slate-500">{rows.length} of {(payments.data ?? []).length} shown</span>
        </div>
      </Card>

      <Card
        title="Payments received"
        actions={<>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
          <Btn variant="gold" disabled={!canMoney} onClick={() => setRecording(true)}>Record payment</Btn>
        </>}
      >
        {!rows.length && <Empty text={(payments.data ?? []).length ? 'No payments match your search.' : 'No payments recorded yet — staff record bank transfers, cash and POS manually.'} />}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Receipt</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-3">Reference</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-mono text-xs whitespace-nowrap">{p.receiptNumber}</td>
                    <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDate(p.paidAt)}</td>
                    <td className="py-2 pr-3">{studentName(p.studentId)}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-[var(--muted)]">{invoiceNo(p.invoiceId)}</td>
                    <td className="py-2 pr-3 text-right font-medium whitespace-nowrap">{naira(p.amount)}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{methodLabel[p.method] ?? p.method}</td>
                    <td className="py-2 pr-3 text-xs text-slate-500">{p.reference || '—'}</td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <Btn variant="ghost" onClick={() => setReceipt(p)}>Receipt</Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {recording && (
        <Modal title="Record manual payment" onClose={() => setRecording(false)}>
          <Field label="Invoice">
            <Select value={draft.invoiceId} onChange={(e) => {
              const inv = (invoices.data ?? []).find((i) => i.id === e.target.value)
              setDraft({ ...draft, invoiceId: e.target.value, amount: inv ? String(inv.total - inv.paid) : '' })
            }}>
              <option value="">Choose an open invoice…</option>
              {(invoices.data ?? []).filter((i) => (OPEN_STATUSES as readonly string[]).includes(i.status)).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} — {studentName(i.studentId)} — balance {naira(i.total - i.paid)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₦)">
              <Input inputMode="numeric" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
            </Field>
            <Field label="Method">
              <Select value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value })}>
                <option value="bank_transfer">Bank transfer</option>
                <option value="cash">Cash</option>
                <option value="pos">POS</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </Select>
            </Field>
          </div>
          <Field label="Bank reference (optional)">
            <Input value={draft.reference} onChange={(e) => setDraft({ ...draft, reference: e.target.value })} placeholder="TRF-884120" />
          </Field>
          <Field label="Notes (optional)">
            <Textarea rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
          </Field>
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setRecording(false)}>Cancel</Btn>
            <Btn onClick={submit} disabled={record.isPending}>{record.isPending ? 'Recording…' : 'Record payment'}</Btn>
          </div>
          <p className="text-xs text-slate-500">
            The next receipt number is issued automatically. Payments update the invoice, the ledger and any balance
            hold — no gateway is involved.
          </p>
        </Modal>
      )}

      {receipt && (
        <Modal title={`Receipt ${receipt.receiptNumber}`} onClose={() => setReceipt(null)}>
          <div className="border border-[var(--border)] rounded-lg p-4 text-xs space-y-1 bg-[var(--surface-2)]">
            <p className="font-display text-base font-semibold text-[var(--ink)]">CCTSRC Official Receipt</p>
            <div className="grid grid-cols-2 gap-y-1">
              <span className="text-slate-500">Receipt number</span><span className="text-right font-mono">{receipt.receiptNumber}</span>
              <span className="text-slate-500">Date</span><span className="text-right">{fmtDate(receipt.paidAt)}</span>
              <span className="text-slate-500">Student</span><span className="text-right">{studentName(receipt.studentId)}</span>
              <span className="text-slate-500">Invoice</span><span className="text-right font-mono">{invoiceNo(receipt.invoiceId)}</span>
              <span className="text-slate-500">Method</span><span className="text-right">{methodLabel[receipt.method] ?? receipt.method}</span>
              <span className="text-slate-500">Reference</span><span className="text-right">{receipt.reference || '—'}</span>
              <span className="text-slate-500 font-medium">Amount</span><span className="text-right font-medium">{naira(receipt.amount)}</span>
            </div>
            {receipt.notes && <p className="text-slate-500 pt-1">{receipt.notes}</p>}
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setReceipt(null)}>Close</Btn>
            <Btn onClick={() => printReceipt(receipt)}>Print</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────── ledger ───────────────
function LedgerTab({ studentName }: { studentName: (id: string) => string }) {
  const ledger = useLedger()
  const [typeFilter, setTypeFilter] = useState('all')
  const [q, setQ] = useState('')

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (ledger.data ?? []).filter((l) => {
      if (typeFilter !== 'all' && l.entryType !== typeFilter) return false
      if (!needle) return true
      return [l.description, l.reference, l.receiptNumber, studentName(l.studentId)]
        .some((v) => String(v ?? '').toLowerCase().includes(needle))
    })
  }, [ledger.data, typeFilter, q, studentName])

  const exportCsv = () => downloadCsv('cctsrc-ledger.csv', [
    ['Date', 'Student', 'Type', 'Amount', 'Description', 'Reference', 'Receipt'],
    ...rows.map((l) => [l.at, studentName(l.studentId), l.entryType, l.amount, l.description, l.reference ?? '', l.receiptNumber ?? '']),
  ])

  const toneFor = (t: string) => (t === 'payment' || t === 'scholarship' || t === 'refund' ? 'green' : t === 'charge' ? 'navy' : 'amber')

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-2 items-center">
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="max-w-[180px]" aria-label="Filter by entry type">
            <option value="all">All entry types</option>
            <option value="charge">Charges</option>
            <option value="payment">Payments</option>
            <option value="adjustment">Adjustments</option>
            <option value="refund">Refunds</option>
            <option value="scholarship">Scholarships</option>
          </Select>
          <Input placeholder="Search description or student…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-[260px]" />
          <span className="text-xs text-slate-500">{rows.length} of {(ledger.data ?? []).length} shown</span>
          <Btn variant="ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</Btn>
        </div>
      </Card>

      <Card title="Ledger (positive = owed, negative = credit)">
        {!rows.length && <Empty text="No ledger entries yet." />}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[760px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDate(l.at)}</td>
                    <td className="py-2 pr-3">{studentName(l.studentId)}</td>
                    <td className="py-2 pr-3"><Badge tone={toneFor(l.entryType)}>{l.entryType}</Badge></td>
                    <td className="py-2 pr-3 text-[var(--muted)]">
                      {l.description}
                      {(l.reference || l.receiptNumber) && (
                        <span className="block text-[11px] text-slate-400">{[l.reference, l.receiptNumber].filter(Boolean).join(' · ')}</span>
                      )}
                    </td>
                    <td className={`py-2 text-right whitespace-nowrap font-medium ${l.amount > 0 ? 'text-slate-800' : 'text-emerald-700'}`}>
                      {l.amount > 0 ? '' : '−'}{naira(Math.abs(l.amount))}
                    </td>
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

// ────────────────────────────────────────── balances & holds ──────────────
function BalancesTab({
  canMoney, balances, studentName, holds,
}: {
  canMoney: boolean
  balances: Map<string, number>
  studentName: (id: string) => string
  holds: { id: string; studentId: string; reason: string; active: boolean; placedAt: string; releasedAt?: string }[]
}) {
  const students = useStudents()
  const place = usePlaceHold()
  const release = useReleaseHold()
  const pushToast = useLmsStore((s) => s.pushToast)

  const [placing, setPlacing] = useState(false)
  const [draft, setDraft] = useState({ studentId: '', reason: 'Outstanding balance' })

  const rows = useMemo(() => {
    const list = (students.data ?? []).map((s) => ({
      id: s.id, name: s.name, level: s.level,
      balance: balances.get(s.id) ?? 0,
      hold: holds.find((h) => h.studentId === s.id && h.active),
    }))
    return [...list].sort((a, b) => b.balance - a.balance)
  }, [students.data, balances, holds])

  const submitPlace = () => {
    if (!draft.studentId) { pushToast('Choose a student', 'error'); return }
    place.mutate({ studentId: draft.studentId, reason: draft.reason }, {
      onSuccess: () => { setPlacing(false); setDraft({ studentId: '', reason: 'Outstanding balance' }); pushToast('Hold placed', 'success') },
      onError: (err: Error) => pushToast(err.message || 'Could not place the hold', 'error'),
    })
  }

  const doRelease = (id: string, name: string) => {
    if (!window.confirm(`Release the hold on ${name}? Transcripts and diplomas become available again.`)) return
    release.mutate(id, {
      onSuccess: () => pushToast('Hold released', 'success'),
      onError: (err: Error) => pushToast(err.message || 'Could not release the hold', 'error'),
    })
  }

  return (
    <div className="space-y-4">
      <Card
        title="Student balances (§3.5)"
        actions={<Btn variant="gold" disabled={!canMoney} onClick={() => setPlacing(true)}>Place hold</Btn>}
      >
        <p className="text-xs text-slate-500 mb-2">
          Balance = invoiced total − payments. Any outstanding balance places a hold automatically, withholding
          transcripts and diplomas until settled.
        </p>
        {!rows.length && <Empty text="No students yet." />}
        {!!rows.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[680px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Level</th>
                  <th className="py-2 pr-3 text-right">Balance</th>
                  <th className="py-2 pr-3">Hold</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className={`border-b border-slate-100 ${r.balance > 0 ? 'bg-amber-50/40' : ''}`}>
                    <td className="py-2 pr-3 font-medium text-[var(--ink)]">{r.name}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{r.level}</td>
                    <td className={`py-2 pr-3 text-right font-medium ${r.balance > 0 ? 'text-red-700' : r.balance < 0 ? 'text-emerald-700' : 'text-[var(--muted)]'}`}>
                      {naira(r.balance)}
                    </td>
                    <td className="py-2 pr-3">
                      {r.hold
                        ? <Badge tone="red">On hold</Badge>
                        : r.balance > 0
                          ? <Badge tone="amber">Auto-hold due</Badge>
                          : <Badge tone="green">Clear</Badge>}
                      {r.hold && <span className="block text-[11px] text-slate-400">{r.hold.reason} · {fmtDate(r.hold.placedAt)}</span>}
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      {r.hold && canMoney && (
                        <Btn variant="danger" onClick={() => doRelease(r.hold!.id, r.name)}>Release</Btn>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Hold history">
        {!holds.length && <Empty text="No holds recorded." />}
        {!!holds.length && (
          <ul className="divide-y divide-slate-100 text-xs">
            {holds.map((h) => (
              <li key={h.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <span className="font-medium text-[var(--muted)]">{studentName(h.studentId)}</span> — {h.reason}
                </span>
                <span className="text-slate-500">
                  placed {fmtDate(h.placedAt)}
                  {h.releasedAt ? ` · released ${fmtDate(h.releasedAt)}` : h.active ? ' · active' : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {placing && (
        <Modal title="Place a hold" onClose={() => setPlacing(false)}>
          <Field label="Student">
            <Select value={draft.studentId} onChange={(e) => setDraft({ ...draft, studentId: e.target.value })}>
              <option value="">Choose a student…</option>
              {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label="Reason">
            <Input value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          </Field>
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setPlacing(false)}>Cancel</Btn>
            <Btn onClick={submitPlace} disabled={place.isPending}>{place.isPending ? 'Placing…' : 'Place hold'}</Btn>
          </div>
          <p className="text-xs text-slate-500">
            A hold blocks transcript requests in the portal (§3.5). Balance holds are also placed automatically and
            released when the balance clears.
          </p>
        </Modal>
      )}
      {/* mutations (place/release) live in this tab's own hooks above */}
    </div>
  )
}

// ─────────────────────────────────────────────── installments ─────────────
function InstallmentsTab({
  canMoney, plans, invoices, invoiceNo, studentName,
}: {
  canMoney: boolean
  plans: { id: string; invoiceId: string; installments: 3 | 4; schedule: { dueDate: string; amount: number; paid: boolean }[] }[]
  invoices: InvoiceRow[]
  invoiceNo: (id: string) => string
  studentName: (id: string) => string
}) {
  const savePlan = useSaveInstallmentPlan()
  const pushToast = useLmsStore((s) => s.pushToast)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ invoiceId: '', count: '3' as '3' | '4', firstDue: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) })

  const open = invoices.filter((i) => i.status === 'unpaid' || i.status === 'partial')

  const submit = () => {
    if (!draft.invoiceId) { pushToast('Choose an invoice', 'error'); return }
    const count = draft.count === '4' ? 4 : 3
    savePlan.mutate(
      { invoiceId: draft.invoiceId, installments: count as 3 | 4, firstDueIso: new Date(draft.firstDue).toISOString() },
      {
        onSuccess: () => { setCreating(false); pushToast(`${count}-part installment plan created`, 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not create the plan', 'error'),
      },
    )
  }

  return (
    <div className="space-y-4">
      <Card
        title="Interest-free installment plans (§3.5)"
        actions={<Btn variant="gold" disabled={!canMoney || !open.length} onClick={() => setCreating(true)}>New plan</Btn>}
      >
        <p className="text-xs text-slate-500 mb-2">
          Fees may be paid in 3–4 interest-free installments. A plan splits the remaining balance equally with monthly
          due dates — payments are still recorded manually under Payments.
        </p>
        {!plans.length && <Empty text="No installment plans yet." />}
        <div className="space-y-4">
          {plans.map((p) => {
            const inv = invoices.find((i) => i.id === p.invoiceId)
            const paidParts = p.schedule.filter((s) => s.paid).length
            return (
              <div key={p.id} className="border border-[var(--border)] rounded-lg p-3 bg-[var(--surface-2)]">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">
                    {invoiceNo(p.invoiceId)} · {inv ? studentName(inv.studentId) : '—'}
                  </span>
                  <Badge tone={paidParts === p.schedule.length ? 'green' : 'amber'}>
                    {paidParts}/{p.schedule.length} parts paid
                  </Badge>
                </div>
                <table className="w-full text-xs mt-2">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-[var(--border)]">
                      <th className="py-1 pr-3">Part</th>
                      <th className="py-1 pr-3">Due</th>
                      <th className="py-1 pr-3 text-right">Amount</th>
                      <th className="py-1 text-right">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.schedule.map((s, idx) => (
                      <tr key={s.dueDate + idx} className="border-b border-slate-100 last:border-0">
                        <td className="py-1 pr-3">{idx + 1}</td>
                        <td className="py-1 pr-3">{fmtDate(s.dueDate)}</td>
                        <td className="py-1 pr-3 text-right">{naira(s.amount)}</td>
                        <td className="py-1 text-right">
                          {s.paid ? <Badge tone="green">paid</Badge> : <Badge tone="slate">scheduled</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          })}
        </div>
      </Card>

      {creating && (
        <Modal title="New installment plan" onClose={() => setCreating(false)}>
          <Field label="Open invoice">
            <Select value={draft.invoiceId} onChange={(e) => setDraft({ ...draft, invoiceId: e.target.value })}>
              <option value="">Choose an invoice…</option>
              {open.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} — {studentName(i.studentId)} — balance {naira(i.total - i.paid)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Parts">
              <Select value={draft.count} onChange={(e) => setDraft({ ...draft, count: e.target.value as '3' | '4' })}>
                <option value="3">3 parts</option>
                <option value="4">4 parts</option>
              </Select>
            </Field>
            <Field label="First due date">
              <Input type="date" value={draft.firstDue} onChange={(e) => setDraft({ ...draft, firstDue: e.target.value })} />
            </Field>
          </div>
          {draft.invoiceId && (() => {
            const inv = open.find((i) => i.id === draft.invoiceId)
            if (!inv) return null
            const preview = splitInstallments(inv.total - inv.paid, draft.count === '4' ? 4 : 3, new Date(draft.firstDue).toISOString())
            return (
              <div className="text-xs bg-[var(--surface-2)] border border-[var(--border)] rounded-lg p-2 space-y-0.5">
                {preview.map((s, i) => (
                  <p key={i}>Part {i + 1}: {naira(s.amount)} due {fmtDate(s.dueDate)}</p>
                ))}
              </div>
            )
          })()}
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setCreating(false)}>Cancel</Btn>
            <Btn onClick={submit} disabled={savePlan.isPending}>{savePlan.isPending ? 'Creating…' : 'Create plan'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────── scholarships ─────────────
function ScholarshipsTab({
  canMoney, awards, scholarships, studentName, sessions,
}: {
  canMoney: boolean
  awards: { id: string; studentId: string; scholarshipId: string; session: string; percent: number; reason: string }[]
  scholarships: { id: string; name: string; criteria: string; percent: number }[]
  studentName: (id: string) => string
  sessions: string[]
}) {
  const award = useAwardScholarship()
  const students = useStudents()
  const pushToast = useLmsStore((s) => s.pushToast)
  const [awarding, setAwarding] = useState(false)
  const [draft, setDraft] = useState({ studentId: '', scholarshipId: '', session: '', percent: '25', reason: '' })

  const submit = () => {
    if (!draft.studentId || !draft.scholarshipId) { pushToast('Choose a student and a scholarship', 'error'); return }
    const percent = Number(draft.percent)
    award.mutate(
      { studentId: draft.studentId, scholarshipId: draft.scholarshipId, session: draft.session, percent, reason: draft.reason.trim() },
      {
        onSuccess: () => { setAwarding(false); pushToast(`Scholarship awarded (${percent}%)`, 'success') },
        onError: (err: Error) => pushToast(err.message || 'Could not record the award', 'error'),
      },
    )
  }

  return (
    <div className="space-y-4">
      <Card title="Scholarship schemes (§3.5)">
        {!scholarships.length && <Empty text="No scholarship schemes loaded." />}
        {!!scholarships.length && (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                  <th className="py-2 pr-3">Scheme</th>
                  <th className="py-2 pr-3">Criteria</th>
                  <th className="py-2 text-right">Award</th>
                </tr>
              </thead>
              <tbody>
                {scholarships.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium text-[var(--ink)]">{s.name}</td>
                    <td className="py-2 pr-3 text-[var(--muted)]">{s.criteria}</td>
                    <td className="py-2 text-right"><Badge tone="gold">{s.percent}%</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="Awards"
        actions={<Btn variant="gold" disabled={!canMoney || !scholarships.length} onClick={() => setAwarding(true)}>Record award</Btn>}
      >
        {!awards.length && <Empty text="No scholarship awards recorded yet." />}
        {!!awards.length && (
          <ul className="divide-y divide-slate-100 text-xs">
            {awards.map((a) => {
              const sch = scholarships.find((s) => s.id === a.scholarshipId)
              return (
                <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                  <span>
                    <span className="font-medium text-[var(--muted)]">{studentName(a.studentId)}</span> — {sch?.name ?? 'Scholarship'}
                    {a.session && <span className="text-slate-500"> · {a.session}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone="gold">{a.percent}%</Badge>
                    {a.reason && <span className="text-slate-500 max-w-[320px] truncate">{a.reason}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        <p className="text-xs text-slate-500 pt-2">
          Awards are recorded here and noted in the ledger; apply the percentage as a discount when building the
          student’s invoice.
        </p>
      </Card>

      {awarding && (
        <Modal title="Record scholarship award" onClose={() => setAwarding(false)}>
          <Field label="Student">
            <Select value={draft.studentId} onChange={(e) => setDraft({ ...draft, studentId: e.target.value })}>
              <option value="">Choose a student…</option>
              {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} — {s.level}</option>)}
            </Select>
          </Field>
          <Field label="Scholarship">
            <Select value={draft.scholarshipId} onChange={(e) => {
              const sch = scholarships.find((s) => s.id === e.target.value)
              setDraft({ ...draft, scholarshipId: e.target.value, percent: String(sch?.percent ?? 25) })
            }}>
              <option value="">Choose a scheme…</option>
              {scholarships.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.percent}%)</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Percent">
              <Select value={draft.percent} onChange={(e) => setDraft({ ...draft, percent: e.target.value })}>
                <option value="25">25%</option>
                <option value="50">50%</option>
                <option value="75">75%</option>
                <option value="100">100%</option>
              </Select>
            </Field>
            <Field label="Session">
              <Select value={draft.session} onChange={(e) => setDraft({ ...draft, session: e.target.value })}>
                <option value="">— none —</option>
                {sessions.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Reason / committee note">
            <Textarea rows={2} value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} />
          </Field>
          <div className="flex gap-2 justify-end pt-1">
            <Btn variant="ghost" onClick={() => setAwarding(false)}>Cancel</Btn>
            <Btn onClick={submit} disabled={award.isPending}>{award.isPending ? 'Recording…' : 'Record award'}</Btn>
          </div>
        </Modal>
      )}
    </div>
  )
}
