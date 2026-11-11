import { Link } from 'react-router-dom'
import { useAuditLog, useDashboardCounts } from '../../lib/admin/hooks'
import { Card, Empty, Loading, PageTitle, fmtDateTime } from './adminUi'

export function AdminDashboardPage() {
  const counts = useDashboardCounts()
  const audit = useAuditLog(8)

  const stats: { label: string; value: number | undefined; to: string }[] = [
    { label: 'New applications', value: counts.data?.newApplications, to: '/admin/applications' },
    { label: 'Students', value: counts.data?.students, to: '/admin/students' },
    { label: 'Published courses', value: counts.data?.publishedCourses, to: '/admin/courses' },
    { label: 'Unread messages', value: counts.data?.unreadMessages, to: '/admin/inbox' },
  ]

  const quick = [
    ['/admin/applications', 'Review applications'],
    ['/admin/academics', 'Enter & publish grades'],
    ['/admin/content', 'Post announcement / news'],
    ['/admin/orders', 'Grant course access'],
    ['/admin/inbox', 'Answer the inbox'],
    ['/admin/settings', 'Site settings & FAQ'],
  ] as const

  return (
    <div className="space-y-4">
      <PageTitle
        title="Dashboard"
        sub="Live counts, recent activity and quick actions. Every change made in this panel is recorded in the audit log."
      />

      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(s => (
          <Link key={s.label} to={s.to} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
            <p className="text-xs uppercase tracking-wide text-slate-500">{s.label}</p>
            <p className="text-3xl font-semibold text-[#0b2a4a] mt-1">{counts.isLoading ? '…' : (s.value ?? 0)}</p>
          </Link>
        ))}
      </div>
      {counts.isError && <p className="text-xs text-red-600">Could not load counts.</p>}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Recent activity" className="lg:col-span-2">
          {audit.isLoading && <Loading />}
          {!audit.isLoading && !(audit.data ?? []).length && <Empty text="No activity recorded yet." />}
          {!!(audit.data ?? []).length && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-slate-500 border-b">
                    <th className="py-2 pr-3 font-medium">When</th>
                    <th className="py-2 pr-3 font-medium">Who</th>
                    <th className="py-2 pr-3 font-medium">Action</th>
                    <th className="py-2 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {(audit.data ?? []).map(r => (
                    <tr key={r.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{fmtDateTime(r.at)}</td>
                      <td className="py-2 pr-3">{r.actor}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{r.action}</td>
                      <td className="py-2 text-slate-600">{r.detail || r.entityId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs pt-2">
            <Link to="/admin/audit" className="text-indigo-700 underline">View full audit log →</Link>
          </p>
        </Card>

        <Card title="Quick actions">
          <ul className="space-y-1">
            {quick.map(([to, label]) => (
              <li key={to}>
                <Link to={to} className="text-indigo-700 hover:underline">{label} →</Link>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Payments stay demo-only (<code>payment_status='demo'</code>); course access is granted manually here.
          </p>
        </Card>
      </div>
    </div>
  )
}
