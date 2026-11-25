import { useMemo, useState } from 'react'
import { useAccess, useCouponOverrides, useGrantAccess, useOrders, useSetCouponOverride } from '../../lib/admin/hooks'
import { coupons } from '../../data/coupons'
import { courses as baseCourses } from '../../data/courses'
import { catalogCourses } from '../../lib/admin/courseCms'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, Tabs, downloadCsv, fmtDate } from './adminUi'

export function AdminOrdersPage() {
  const [tab, setTab] = useState('orders')

  const orders = useOrders()
  const access = useAccess()
  const grant = useGrantAccess()
  const overrides = useCouponOverrides()
  const setCoupon = useSetCouponOverride()

  const courses = useMemo(() => catalogCourses(baseCourses), [])
  const [grantForm, setGrantForm] = useState({ email: '', courseId: '', granted: 'yes', reason: '' })
  const grantCourseId = grantForm.courseId || courses[0]?.id || ''

  const submitGrant = (e: React.FormEvent) => {
    e.preventDefault()
    if (!grantForm.email.trim() || !grantCourseId) return
    const course = courses.find(c => c.id === grantCourseId)
    grant.mutate({
      email: grantForm.email.trim().toLowerCase(),
      courseId: grantCourseId,
      courseTitle: course?.title || grantCourseId,
      granted: grantForm.granted === 'yes',
      reason: grantForm.reason.trim() || (grantForm.granted === 'yes' ? 'Manual grant' : 'Manual revocation'),
    }, { onSuccess: () => setGrantForm({ ...grantForm, email: '', reason: '' }) })
  }

  const exportOrders = () => downloadCsv('cctsrc-orders.csv', [
    ['Order', 'Date', 'Customer', 'Items', 'Total (NGN)', 'Payment'],
    ...(orders.data ?? []).map(o => [o.id, o.date, o.userEmail, o.items.map(i => i.title).join('; '), o.total, o.payment_status]),
  ])

  const isExpired = (code: string, defExpired?: boolean) => {
    const ov = overrides.data?.[code]
    return ov ? !!ov.expired : !!defExpired
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Orders & Access"
        sub="Demo payments only (no gateway): orders are recorded for reference, and course access is granted or revoked manually with a reason — both audited."
        actions={<Btn variant="ghost" onClick={exportOrders} disabled={!(orders.data ?? []).length}>Export CSV</Btn>}
      />
      <Tabs
        tabs={[
          { key: 'orders', label: 'Orders' },
          { key: 'access', label: 'Course access' },
          { key: 'coupons', label: 'Coupons' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'orders' && (
        <Card title="All orders">
          {orders.isLoading && <Loading />}
          {!orders.isLoading && !(orders.data ?? []).length && <Empty text="No orders yet — checkouts are recorded here when learners buy short courses." />}
          {!!(orders.data ?? []).length && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-2 pr-3 font-medium">Order</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Customer</th>
                    <th className="py-2 pr-3 font-medium">Items</th>
                    <th className="py-2 pr-3 font-medium text-right">Total</th>
                    <th className="py-2 font-medium">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {(orders.data ?? []).map(o => (
                    <tr key={o.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 font-mono text-xs">{o.id}</td>
                      <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDate(o.date)}</td>
                      <td className="py-2 pr-3">{o.userEmail}</td>
                      <td className="py-2 pr-3 text-[var(--muted)]">{o.items.map(i => i.title).join(', ')}</td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">₦{(o.total || 0).toLocaleString('en-NG')}</td>
                      <td className="py-2"><Badge tone="gold">{o.payment_status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'access' && (
        <div className="space-y-4">
          <Card title="Grant or revoke access">
            <form onSubmit={submitGrant} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <Field label="Learner email">
                <Input type="email" value={grantForm.email} onChange={e => setGrantForm({ ...grantForm, email: e.target.value })} placeholder="learner@example.com" required />
              </Field>
              <Field label="Course">
                <Select value={grantCourseId} onChange={e => setGrantForm({ ...grantForm, courseId: e.target.value })}>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </Select>
              </Field>
              <Field label="Action">
                <Select value={grantForm.granted} onChange={e => setGrantForm({ ...grantForm, granted: e.target.value })}>
                  <option value="yes">Grant access</option>
                  <option value="no">Revoke access</option>
                </Select>
              </Field>
              <Field label="Reason">
                <Input value={grantForm.reason} onChange={e => setGrantForm({ ...grantForm, reason: e.target.value })} placeholder="Scholarship, correction…" />
              </Field>
              <Btn type="submit" disabled={grant.isPending}>{grant.isPending ? 'Saving…' : 'Apply'}</Btn>
            </form>
            {grant.isError && <p className="text-xs text-red-600 mt-2">Could not save the access change.</p>}
            <p className="text-xs text-slate-500 mt-1">Every grant/revocation is written to the audit log with your email and the reason.</p>
          </Card>

          <Card title="Access history">
            {access.isLoading && <Loading />}
            {!access.isLoading && !(access.data ?? []).length && <Empty text="No manual access changes yet." />}
            {!!(access.data ?? []).length && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[680px]">
                  <thead>
                    <tr className="text-left text-slate-500 border-b">
                      <th className="py-2 pr-3 font-medium">When</th>
                      <th className="py-2 pr-3 font-medium">Learner</th>
                      <th className="py-2 pr-3 font-medium">Course</th>
                      <th className="py-2 pr-3 font-medium">State</th>
                      <th className="py-2 pr-3 font-medium">Reason</th>
                      <th className="py-2 font-medium">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(access.data ?? []).map(a => (
                      <tr key={a.id} className="border-b border-slate-100 align-top">
                        <td className="py-2 pr-3 whitespace-nowrap text-[var(--muted)]">{fmtDate(a.at)}</td>
                        <td className="py-2 pr-3">{a.email}</td>
                        <td className="py-2 pr-3 text-[var(--muted)]">{a.courseTitle}</td>
                        <td className="py-2 pr-3">{a.granted ? <Badge tone="green">Granted</Badge> : <Badge tone="red">Revoked</Badge>}</td>
                        <td className="py-2 pr-3 text-[var(--muted)]">{a.reason}</td>
                        <td className="py-2 text-xs text-slate-500">{a.by}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'coupons' && (
        <Card title="Coupons">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2 pr-3 font-medium">Code</th>
                  <th className="py-2 pr-3 font-medium">Deal</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map(c => {
                  const expired = isExpired(c.code, c.expired)
                  return (
                    <tr key={c.code} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-mono">{c.code}</td>
                      <td className="py-2 pr-3 text-[var(--muted)]">{c.label}</td>
                      <td className="py-2 pr-3">{expired ? <Badge tone="red">Inactive</Badge> : <Badge tone="green">Active</Badge>}</td>
                      <td className="py-2 text-right">
                        <Btn
                          variant="ghost"
                          disabled={setCoupon.isPending}
                          onClick={() => setCoupon.mutate({ code: c.code, expired: !expired })}
                        >
                          {expired ? 'Activate' : 'Deactivate'}
                        </Btn>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {setCoupon.isError && <p className="text-xs text-red-600 mt-2">Update failed.</p>}
          <p className="text-xs text-slate-500">Coupon state is read by checkout immediately — activating or deactivating takes effect for the next cart validation.</p>
        </Card>
      )}
    </div>
  )
}
