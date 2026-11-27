import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuditLog, useDashboardCounts } from '../../lib/admin/hooks'
import {
  ROLE_LABELS, auditVisibleTo, can, normalizeRole, type AdminModuleId,
} from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Card, Empty, Loading, PageTitle, fmtDateTime } from './adminUi'
import { AdminKpiStrip } from './AdminKpiStrip'
import { AdminOrdersPage } from './AdminOrdersPage'
import { AdminLedgerPage } from './AdminPhase8BPage'

type StudioView = { to: string; label: string; description: string; module: AdminModuleId }

const VIEWS: StudioView[] = [
  { to: '/admin/courses', label: 'Course studio', description: 'Author and publish certificate and diploma courses.', module: 'courses' },
  { to: '/admin/learners', label: 'Learners', description: 'Inspect learning progress, quizzes and shared notes.', module: 'students' },
  { to: '/admin/certificates', label: 'Certificates', description: 'Review, revoke and reissue issued credentials.', module: 'students' },
  { to: '/admin/orders', label: 'Orders & ledger', description: 'Grant access, review orders and check the finance ledger.', module: 'finance' },
]

export function AdminStudioOverviewPage() {
  const sessionRole = useLmsStore(s => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const counts = useDashboardCounts()
  const audit = useAuditLog(8)

  const stats = [
    { label: 'Learners', value: counts.data?.students, to: '/admin/learners', module: 'students' as const },
    { label: 'Published courses', value: counts.data?.publishedCourses, to: '/admin/courses', module: 'courses' as const },
    { label: 'Orders', value: counts.data?.orders, to: '/admin/orders', module: 'finance' as const },
  ].filter(s => can(role, s.module))

  const views = VIEWS.filter(v => can(role, v.module))
  const activity = (audit.data ?? []).filter(r => auditVisibleTo(role, r.entity))

  return (
    <div className="space-y-4">
      <PageTitle
        title="Studio overview"
        sub={`Live counts and recent activity — signed in as ${ROLE_LABELS[role]}. Every change is audit-logged.`}
      />

      <AdminKpiStrip />

      {stats.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map(s => (
            <Link key={s.label} to={s.to} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{s.label}</p>
              <p className="mt-1 text-3xl font-semibold text-[var(--ink)]">{counts.isLoading ? '…' : (s.value ?? 0)}</p>
            </Link>
          ))}
        </div>
      )}
      {counts.isError && <p className="text-xs text-rose-700">Could not load counts.</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Studio views" className="lg:col-span-2 min-w-0">
          {views.length === 0
            ? <Empty text="No studio views for your role." />
            : (
              <div className="grid gap-2 sm:grid-cols-2">
                {views.map(v => (
                  <Link key={v.to} to={v.to} className="rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--surface-2)]">
                    <p className="font-medium text-[var(--ink)]">{v.label} →</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">{v.description}</p>
                  </Link>
                ))}
              </div>
            )}
        </Card>

        <Card title="Recent activity" className="min-w-0">
          {audit.isLoading && <Loading />}
          {!audit.isLoading && !activity.length && <Empty text="No activity visible to your role." />}
          {!!activity.length && (
            <ul className="divide-y divide-[var(--border)]">
              {activity.map(r => (
                <li key={r.id} className="py-2 text-xs">
                  <p className="font-medium text-[var(--ink)]">{r.action}</p>
                  <p className="mt-0.5 truncate text-[var(--muted)]" title={r.detail || r.entityId}>{r.detail || r.entityId}</p>
                  <p className="mt-0.5 text-[var(--muted)]">{fmtDateTime(r.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

export function AdminOrdersStudioPage({ initialSection = 'orders' }: { initialSection?: 'orders' | 'ledger' }) {
  const [section, setSection] = useState<'orders' | 'ledger'>(initialSection)
  useEffect(() => { setSection(initialSection) }, [initialSection])

  return (
    <div className="space-y-4">
      <nav aria-label="Orders and ledger sections" className="flex gap-2">
        {(['orders', 'ledger'] as const).map(key => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            aria-current={section === key ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium ${section === key ? 'bg-[var(--ink)] text-white' : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-2)]'}`}
          >
            {key === 'orders' ? 'Orders & access' : 'Finance ledger'}
          </button>
        ))}
      </nav>
      {section === 'orders' ? <AdminOrdersPage /> : <AdminLedgerPage />}
    </div>
  )
}
