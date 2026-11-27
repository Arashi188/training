import { Link } from 'react-router-dom'
import { useAuditLog, useDashboardCounts } from '../../lib/admin/hooks'
import {
  ROLE_LABELS,
  auditVisibleTo,
  can,
  canDo,
  normalizeRole,
  type AdminModuleId,
  type Capability,
} from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Card, Empty, Loading, PageTitle, fmtDateTime } from './adminUi'
import { AdminKpiStrip } from './AdminKpiStrip'

type Stat = { label: string; value: number | undefined; to: string; module: AdminModuleId }
type QuickAction = { to: string; label: string; module: AdminModuleId; capability?: Capability }

export function AdminDashboardPage() {
  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)

  const counts = useDashboardCounts()
  const audit = useAuditLog(8)

  // Counts only for modules this role can open.
  const allStats: Stat[] = [
    { label: 'New applications', value: counts.data?.newApplications, to: '/admin/applications', module: 'applications' },
    { label: 'Students', value: counts.data?.students, to: '/admin/students', module: 'students' },
    { label: 'Published courses', value: counts.data?.publishedCourses, to: '/admin/courses', module: 'courses' },
    { label: 'Unread messages', value: counts.data?.unreadMessages, to: '/admin/inbox', module: 'inbox' },
    { label: 'Orders', value: counts.data?.orders, to: '/admin/orders', module: 'finance' },
  ]
  const stats = allStats.filter((s) => can(role, s.module))

  // Quick actions only for modules (and capabilities) this role holds.
  const allQuick: QuickAction[] = [
    { to: '/admin/applications', label: 'Review applications', module: 'applications' },
    { to: '/admin/students', label: 'Update student records', module: 'students' },
    { to: '/admin/academics', label: 'Manage programmes & sessions', module: 'academics' },
    { to: '/admin/orders', label: 'Grant course access', module: 'finance' },
    { to: '/admin/content', label: 'Post announcement / news', module: 'announcements' },
    { to: '/admin/courses', label: 'Edit a short course', module: 'courses' },
    { to: '/admin/inbox', label: 'Answer the inbox', module: 'inbox' },
    { to: '/admin/settings', label: 'Site settings & FAQ', module: 'settings' },
    { to: '/admin/staff', label: 'Assign a role to staff', module: 'settings', capability: 'canAssignRoles' },
    { to: '/admin/audit', label: 'Review the audit log', module: 'audit' },
  ]
  const quick = allQuick.filter(
    (a) => can(role, a.module) && (!a.capability || canDo(role, a.capability)),
  )

  // Activity feed scoped exactly like the audit_read policy: finance rows are
  // only shown to finance + super_admin, students see nothing (they can't
  // reach this page anyway).
  const activity = (audit.data ?? []).filter((r) => auditVisibleTo(role, r.entity))

  return (
    <div className="space-y-4">
      <PageTitle
        title="Dashboard"
        sub={`Live counts, recent activity and quick actions — you are signed in as ${ROLE_LABELS[role]}. Every change made in this panel is recorded in the audit log.`}
      />

      <AdminKpiStrip />

      {stats.length > 0 && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {stats.map((s) => (
            <Link key={s.label} to={s.to} className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
              <p className="text-xs uppercase tracking-wide text-slate-500">{s.label}</p>
              <p className="text-3xl font-semibold text-[#0b2a4a] mt-1">{counts.isLoading ? '…' : (s.value ?? 0)}</p>
            </Link>
          ))}
        </div>
      )}
      {counts.isError && <p className="text-xs text-red-600">Could not load counts.</p>}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="Recent activity" className="lg:col-span-2 min-w-0">
          {audit.isLoading && <Loading />}
          {!audit.isLoading && !activity.length && (
            <Empty text="No activity recorded yet (or none visible to your role)." />
          )}
          {!!activity.length && (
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
                  {activity.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{fmtDateTime(r.at)}</td>
                      <td className="py-2 pr-3">{r.actor}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{r.action}</td>
                      <td className="py-2 text-[var(--muted)]">{r.detail || r.entityId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {can(role, 'audit') && (
            <p className="text-xs pt-2">
              <Link to="/admin/audit" className="text-[var(--accent-text)] underline">View full audit log →</Link>
            </p>
          )}
        </Card>

        <Card title="Quick actions" className="min-w-0">
          {quick.length === 0 ? (
            <Empty text="No quick actions for your role." />
          ) : (
            <ul className="space-y-1">
              {quick.map((a) => (
                <li key={a.to}>
                  <Link to={a.to} className="text-[var(--accent-text)] hover:underline">{a.label} →</Link>
                </li>
              ))}
            </ul>
          )}
          {can(role, 'finance') && (
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
              Payments stay demo-only (<code>payment_status='demo'</code>); course access is granted manually here.
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
