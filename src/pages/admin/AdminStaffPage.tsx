import { useMemo, useState } from 'react'
import { useAssignStaffRole, useStaffAccounts, useActor } from '../../lib/admin/hooks'
import type { StaffAccount } from '../../lib/api/admin'
import {
  MODULE_LABELS,
  ROLE_LABELS,
  canDo,
  normalizeRole,
  visibleModules,
  type StaffRole,
} from '../../lib/auth/roles'
import { ADMIN_EMAIL } from '../../lib/auth/localRoles'
import { useLmsStore } from '../../store/useLmsStore'
import { Badge, Btn, Card, Empty, Field, Input, Loading, PageTitle, Select, fmtDate } from './adminUi'

const STAFF_ROLES: StaffRole[] = ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor']

type SortKey = 'name' | 'email' | 'role' | 'joined'
const PAGE_SIZE = 10

export function AdminStaffPage() {
  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const role = normalizeRole(sessionRole)
  const canAssign = canDo(role, 'canAssignRoles')
  const actor = useActor()
  const actorKey = actor.trim().toLowerCase()

  const accounts = useStaffAccounts()
  const assign = useAssignStaffRole()
  const pushToast = useLmsStore((s) => s.pushToast)

  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState<StaffRole | 'student'>('registrar')
  const [q, setQ] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'name', dir: 'asc' })
  const [page, setPage] = useState(0)

  const rows = accounts.data ?? []

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const list = rows.filter((a) => {
      if (roleFilter !== 'all' && a.role !== roleFilter) return false
      if (!needle) return true
      return a.name.toLowerCase().includes(needle) || a.email.toLowerCase().includes(needle)
    })
    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      const va = sort.key === 'joined' ? (a.createdAt || '') : sort.key === 'role' ? a.role : a[sort.key]
      const vb = sort.key === 'joined' ? (b.createdAt || '') : sort.key === 'role' ? b.role : b[sort.key]
      return String(va).localeCompare(String(vb)) * dir
    })
  }, [rows, q, roleFilter, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)

  const lockedEmail = (a: StaffAccount) =>
    !canAssign || a.email.toLowerCase() === actorKey || a.email === ADMIN_EMAIL

  const doAssign = (target: string, role: StaffRole | 'student') => {
    const label = role === 'student' ? 'Student (no admin access)' : ROLE_LABELS[role]
    if (!window.confirm(`Change ${target} to “${label}”? This controls what they can see and do in the admin panel.`)) return
    assign.mutate(
      { email: target, role },
      {
        onSuccess: () => pushToast(`${target} is now ${label}`, 'success'),
        onError: (err: Error) => pushToast(err.message || 'Could not assign the role', 'error'),
      },
    )
  }

  const submitForm = () => {
    const target = email.trim()
    if (!target) return pushToast('Enter the staff member’s email address', 'error')
    doAssign(target, newRole)
  }

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }))

  const sortIndicator = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '')

  if (accounts.isLoading) return <Loading text="Loading staff accounts…" />

  if (accounts.isError) {
    return (
      <Card title="Staff & roles">
        <p className="text-red-700">{(accounts.error as Error)?.message || 'Could not load staff accounts.'}</p>
        <Btn variant="ghost" onClick={() => accounts.refetch()}>Retry</Btn>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="Staff & roles"
        sub="Assign roles by email. A role decides which admin modules and records a staff member can access — enforced by database RLS, not just this menu."
      />

      {canAssign ? (
        <Card title="Assign a role by email">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <Field label="Staff member’s email">
                <Input
                  type="email"
                  value={email}
                  placeholder="name@example.com"
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') submitForm() }}
                />
              </Field>
            </div>
            <div className="w-56">
              <Field label="Role">
                <Select value={newRole} onChange={(e) => setNewRole(e.target.value as StaffRole | 'student')}>
                  {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  <option value="student">Student (revoke admin access)</option>
                </Select>
              </Field>
            </div>
            <Btn onClick={submitForm} disabled={assign.isPending}>
              {assign.isPending ? 'Assigning…' : 'Assign role'}
            </Btn>
          </div>
          <p className="text-xs text-slate-500">
            The account must already exist (staff sign up normally; you then grant the role here).
            You cannot change your own role, and changes take effect on the staff member’s next sign-in.
          </p>
        </Card>
      ) : (
        <Card title="Assign a role by email">
          <Empty text="Only the super admin can assign roles. You can view the directory below." />
        </Card>
      )}

      <Card
        title={`Staff directory (${filtered.length})`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(0) }}
              placeholder="Search name or email…"
              aria-label="Search staff"
              className="w-44"
            />
            <Select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(0) }} aria-label="Filter by role" className="w-44">
              <option value="all">All roles</option>
              {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              <option value="student">Students</option>
            </Select>
          </div>
        }
      >
        {rows.length === 0 ? (
          <Empty text="No accounts yet." />
        ) : filtered.length === 0 ? (
          <Empty text="No accounts match your search." />
        ) : (
          <>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                    <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('name')}>Name{sortIndicator('name')}</th>
                    <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('email')}>Email{sortIndicator('email')}</th>
                    <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('role')}>Role{sortIndicator('role')}</th>
                    <th className="py-2 pr-3 cursor-pointer select-none" onClick={() => toggleSort('joined')}>Joined{sortIndicator('joined')}</th>
                    {canAssign && <th className="py-2 pr-3">Change role</th>}
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((a) => {
                    const isSelf = a.email.toLowerCase() === actorKey
                    const isSeedAdmin = a.email === ADMIN_EMAIL
                    return (
                      <tr key={a.id} className="border-b border-slate-100 hover:bg-[var(--surface-2)]">
                        <td className="py-2 pr-3 font-medium text-slate-800">
                          {a.name}
                          {isSelf && <span className="ml-2 text-xs text-slate-400">(you)</span>}
                          {isSeedAdmin && !isSelf && <span className="ml-2 text-xs text-slate-400">(seeded)</span>}
                        </td>
                        <td className="py-2 pr-3 text-[var(--muted)]">{a.email}</td>
                        <td className="py-2 pr-3">
                          <Badge tone={a.role === 'super_admin' ? 'navy' : a.role === 'student' ? 'slate' : 'gold'}>
                            {ROLE_LABELS[a.role]}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3 text-slate-500">{fmtDate(a.createdAt)}</td>
                        {canAssign && (
                          <td className="py-2 pr-3">
                            <Select
                              value={a.role}
                              disabled={lockedEmail(a) || assign.isPending}
                              aria-label={`Role for ${a.email}`}
                              className="w-44"
                              onChange={(e) => doAssign(a.email, e.target.value as StaffRole | 'student')}
                            >
                              {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                              <option value="student">Student (revoke)</option>
                            </Select>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between pt-3 text-xs text-slate-500">
              <span>
                {safePage * PAGE_SIZE + 1}–{Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex gap-2">
                <Btn variant="ghost" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</Btn>
                <Btn variant="ghost" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>Next</Btn>
              </div>
            </div>
          </>
        )}
      </Card>

      <Card title="What each role can access">
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-[var(--border)]">
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Modules</th>
              </tr>
            </thead>
            <tbody>
              {STAFF_ROLES.map((r) => (
                <tr key={r} className="border-b border-slate-100 align-top">
                  <td className="py-2 pr-3 font-medium text-slate-800 whitespace-nowrap">{ROLE_LABELS[r]}</td>
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    {visibleModules(r).map((m) => MODULE_LABELS[m]).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">
          Roles cannot be self-assigned — a super admin must grant them (enforced here and by the database).
        </p>
      </Card>
    </div>
  )
}
