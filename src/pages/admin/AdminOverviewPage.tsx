import { Link } from 'react-router-dom'
import { BookOpen, CheckCircle2, FileCheck2, GraduationCap, PlusCircle, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { useAuditLog, useDashboardCounts } from '../../lib/admin/hooks'
import { auditVisibleTo, canDo, normalizeRole } from '../../lib/auth/roles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Loading, PageTitle, fmtDateTime } from './adminUi'

export default function AdminOverviewPage() {
  const role = normalizeRole(useLmsStore(s => s.session.role || s.session.user?.role))
  const counts = useDashboardCounts()
  const audit = useAuditLog(12)
  const activity = (audit.data || []).filter(r => auditVisibleTo(role, r.entity)).slice(0, 8)
  const c = counts.data

  return (
    <div className="space-y-5">
      <PageTitle
        title="Publisher dashboard"
        sub="Alison-style workspace for course publishing, learner progress, and credential quality."
      />

      {counts.isError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <span>Could not load dashboard metrics.</span>
          <Btn variant="ghost" onClick={() => void counts.refetch()}>Retry</Btn>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={BookOpen} label="Published Courses" value={c?.publishedCourses} loading={counts.isLoading} />
        <Kpi icon={Users} label="Total Learners" value={c?.students} loading={counts.isLoading} />
        <Kpi icon={GraduationCap} label="Active Enrollments" value={c?.activeEnrollments} loading={counts.isLoading} />
        <Kpi icon={CheckCircle2} label="80%+ Assessment Pass Rate" value={c ? `${c.assessmentPassRate}%` : undefined} loading={counts.isLoading} />
        <Kpi icon={FileCheck2} label="Issued Certificates" value={c?.issuedCertificates} loading={counts.isLoading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Quick actions" className="lg:col-span-1">
          <div className="flex flex-col gap-2">
            {canDo(role, 'canWriteContent') && (
              <Link
                to="/admin/courses?new=1&ai=1"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-4 text-sm font-semibold text-[#0b2a4a] hover:brightness-105"
              >
                <Sparkles size={16} /> + Create Course with AI
              </Link>
            )}
            {canDo(role, 'canWriteContent') && (
              <Link
                to="/admin/courses?new=1"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--ink)] px-4 text-sm font-medium text-white hover:brightness-110"
              >
                <PlusCircle size={16} /> + Blank Course
              </Link>
            )}
            {(canDo(role, 'canWriteContent') || canDo(role, 'canManageCertificates')) && (
              <Link
                to="/admin/certificates?tab=review"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-medium hover:bg-[var(--surface-2)]"
              >
                <ShieldCheck size={16} /> Review Content Flags
              </Link>
            )}
            {canDo(role, 'canManageCertificates') && (
              <Link
                to="/admin/certificates"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-medium hover:bg-[var(--surface-2)]"
              >
                <FileCheck2 size={16} /> Manage Certificates
              </Link>
            )}
            {!canDo(role, 'canWriteContent') && !canDo(role, 'canManageCertificates') && (
              <p className="text-sm text-[var(--muted)]">No quick actions available for your role.</p>
            )}
          </div>
        </Card>

        <Card
          title="Recent activity"
          actions={audit.isError ? <Btn variant="ghost" onClick={() => void audit.refetch()}>Retry</Btn> : undefined}
          className="lg:col-span-2"
        >
          {audit.isLoading && <Loading />}
          {audit.isError && <p className="text-sm text-rose-700">Could not load recent activity.</p>}
          {!audit.isLoading && !audit.isError && activity.length === 0 && <Empty text="No recent activity visible to your role." />}
          <ul className="divide-y divide-[var(--border)]">
            {activity.map(r => (
              <li key={r.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ink)]">{r.action}</p>
                  <p className="text-xs text-[var(--muted)] truncate">{r.detail || r.entityId || r.entity}</p>
                </div>
                <div className="text-right shrink-0">
                  <Badge tone="slate">{r.entity}</Badge>
                  <p className="text-[11px] text-[var(--muted)] mt-1">{fmtDateTime(r.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function Kpi({ icon: Icon, label, value, loading }: { icon: any; label: string; value: any; loading?: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{label}</p>
        <Icon size={16} className="text-[var(--accent-text)] shrink-0" />
      </div>
      <p className="mt-2 text-2xl font-semibold text-[var(--ink)]">{loading ? '…' : (value ?? 0)}</p>
    </div>
  )
}
