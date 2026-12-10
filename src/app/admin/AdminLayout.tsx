import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, LogOut, Menu, Search, ShieldAlert, X } from 'lucide-react'
import { brand } from '../../config/brand'
import { useLmsStore } from '../../store/useLmsStore'
import { MODULE_LABELS, ROLE_LABELS, can, canDo, moduleForPath, normalizeRole } from '../../lib/auth/roles'
import { NAV_GROUPS, crumbFor, searchNav, visibleNav } from './nav'
import { Toasts } from '../../components/ui/Toasts'
import { StagingBanner } from '../../components/ui/StagingBanner'
import { BackButton } from '../../components/ui/BackButton'
import { useRecordNav } from '../../lib/navBack'

/** Shown when a staff member opens a module URL their role can't access. */
function DeniedModule({ role, module }: { role: string; module: keyof typeof MODULE_LABELS }) {
  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-8 shadow-sm max-w-lg mx-auto text-center space-y-3">
      <ShieldAlert size={28} className="mx-auto text-amber-600" />
      <h1 className="text-lg font-semibold text-[var(--ink)]">No access to {MODULE_LABELS[module]}</h1>
      <p className="text-sm text-[var(--muted)]">
        Your role ({ROLE_LABELS[normalizeRole(role)]}) cannot open this module. Ask a super admin if you
        think this is wrong — access is enforced by the database, not just this menu.
      </p>
      <Link to="/admin" className="inline-block text-sm text-[var(--accent-text)] underline">← Back to dashboard</Link>
    </div>
  )
}

function SidebarNav({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const groups = visibleNav(role)
  return (
    <nav className="p-3 space-y-4 overflow-auto" data-testid="admin-nav">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">
            {group.label}
          </div>
          <div className="space-y-1">
            {group.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/admin'}
                onClick={onNavigate}
                data-testid={`admin-nav-${item.path.replace(/^\/admin\/?/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'dashboard'}`}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-white/15 text-white font-medium'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <item.icon size={16} className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

function RoleBadge({ role, tone = 'light' }: { role: string; tone?: 'light' | 'dark' }) {
  const skin =
    tone === 'dark'
      ? 'bg-white/10 border-white/15 text-white'
      : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--muted)]'
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${skin}`}
      title={`Signed in as ${ROLE_LABELS[normalizeRole(role)]}`}
    >
      {ROLE_LABELS[normalizeRole(role)]}
    </span>
  )
}

export function AdminLayout() {
  useRecordNav()
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => { document.head.removeChild(meta) }
  }, [])
  const loc = useLocation()
  const nav = useNavigate()
  const user = useLmsStore((s) => s.session.user)
  const sessionRole = useLmsStore((s) => s.session.role || s.session.user?.role)
  const signOut = useLmsStore((s) => s.signOut)
  const pushToast = useLmsStore((s) => s.pushToast)

  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)

  const role = normalizeRole(sessionRole)
  const crumb = crumbFor(loc.pathname)
  const results = useMemo(() => searchNav(role, query), [role, query])
  // Direct URLs are gated the same way the sidebar is hidden: a role that
  // can't see the module (or lacks a route-specific capability) gets an
  // explanation instead of the page.
  const currentModule = moduleForPath(loc.pathname)
  const path = loc.pathname.replace(/\/+$/, '') || '/admin'
  const isReviewQueueRoute = path === '/admin/certificates' && new URLSearchParams(loc.search).get('tab') === 'review'
  const matchedItem = NAV_GROUPS.flatMap((g) => g.items).find(
    (item) => path === item.path || (item.path !== '/admin' && path.startsWith(item.path + '/')),
  )
  const capabilityAllowed = !matchedItem?.capability || canDo(role, matchedItem.capability) || (isReviewQueueRoute && canDo(role, 'canWriteContent'))
  const moduleAllowed = (can(role, currentModule) && capabilityAllowed) || (isReviewQueueRoute && canDo(role, 'canWriteContent'))

  const closeMobile = () => setMobileOpen(false)
  const closeSearch = () => { setSearchOpen(false); setQuery('') }

  const pickResult = (path: string) => {
    closeSearch()
    nav(path)
  }

  const doSignOut = async () => {
    await signOut()
    pushToast('Signed out', 'info')
    nav('/login')
  }

  return (
    <div className="min-h-screen bg-[var(--surface-2)] text-[var(--ink)]">
      <StagingBanner />
      <div className="flex">
        {/* Click-away layer for the module search dropdown */}
      {searchOpen && query.trim() && (
        <div className="fixed inset-0 z-20" aria-hidden onClick={() => setSearchOpen(false)} />
      )}

      {/* Desktop sidebar */}
        <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[var(--ink)] text-white">
          <div className="px-4 py-5 border-b border-white/10">
            <Link to="/" className="block font-semibold">{brand.shortName} Admin</Link>
            <div className="text-xs text-white/70">Role-gated panel (RLS enforced)</div>
            <div className="pt-3">
              <BackButton scope="admin" className="border-white/20 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white" />
            </div>
          </div>
          <SidebarNav role={role} />
          <div className="mt-auto p-3 border-t border-white/10 space-y-1">
            <Link
              to="/courses"
              className="block rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white"
            >
              View site
            </Link>
            <button
              onClick={() => void doSignOut()}
              data-testid="admin-signout"
              className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white"
            >
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={closeMobile} />
            <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-[var(--ink)] text-white flex flex-col">
              <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
                <span className="font-semibold">{brand.shortName} Admin</span>
                <button onClick={closeMobile} aria-label="Close menu" className="p-1 rounded hover:bg-white/10">
                  <X size={18} />
                </button>
              </div>
              <div className="px-4 pb-2 flex items-center gap-2 border-b border-white/10">
                <RoleBadge role={role} tone="dark" />
                <span className="text-xs text-white/60 truncate" title={user?.email}>{user?.email}</span>
              </div>
              <SidebarNav role={role} onNavigate={closeMobile} />
              <div className="mt-auto p-3 border-t border-white/10 space-y-1">
                <Link to="/courses" onClick={closeMobile} className="block rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10">
                  View site
                </Link>
                <button
                  onClick={() => { closeMobile(); void doSignOut() }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/10"
                >
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main column */}
        <div className="flex-1 md:ml-64 min-w-0">
          {/* Top bar: menu + breadcrumbs, search, role badge */}
          <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
            <div className="flex items-center gap-3 px-4 py-2.5">
              <button
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="md:hidden p-2 -ml-2 rounded-lg hover:bg-[var(--surface-2)]"
              >
                <Menu size={18} />
              </button>

              <div className="md:hidden">
                <BackButton scope="admin" />
              </div>

              {/* Breadcrumbs */}
              <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1 text-sm text-slate-500 min-w-0">
                <Link to="/admin" className="hover:text-slate-800 shrink-0">Admin</Link>
                <ChevronRight size={14} className="hidden lg:block shrink-0 text-slate-400" />
                <span className="hidden lg:inline min-w-0 truncate hover:text-slate-800">{crumb.group}</span>
                <ChevronRight size={14} className="shrink-0 text-slate-400" />
                <span className="min-w-0 truncate font-medium text-slate-800">{crumb.label}</span>
              </nav>

              <div className="flex-1" />

              {/* Search */}
              <div className="relative">
                <div className="relative">
                  <Search size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setSearchOpen(true) }}
                    onFocus={() => setSearchOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && results[0]) pickResult(results[0].path)
                      if (e.key === 'Escape') closeSearch()
                    }}
                    placeholder="Search modules…"
                    aria-label="Search admin modules"
                    className="w-40 sm:w-44 lg:w-56 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 py-1.5 text-sm focus:bg-[var(--surface)] focus:border-slate-400 focus:outline-none"
                  />
                </div>
                {searchOpen && query.trim() && (
                  <div className="absolute right-0 mt-1 w-60 rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-lg overflow-hidden z-40">
                    {results.length === 0 ? (
                      <div className="px-3 py-2.5 text-sm text-slate-500">No matching modules</div>
                    ) : (
                      results.map((r) => (
                        <button
                          key={r.path}
                          onClick={() => pickResult(r.path)}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-[var(--surface-2)]"
                        >
                          <r.icon size={15} className="text-slate-400" />
                          {r.label}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <RoleBadge role={role} />
              <span
                className="hidden lg:inline text-xs text-slate-500 max-w-[180px] truncate"
                title={user?.email}
              >
                {user?.email}
              </span>
              <button
                onClick={() => void doSignOut()}
                title="Sign out"
                aria-label="Sign out"
                className="p-2 rounded-lg text-slate-500 hover:bg-[var(--surface-2)] hover:text-slate-800"
              >
                <LogOut size={17} />
              </button>
            </div>
          </header>

          <main className="p-4 sm:p-6 max-w-7xl">
            {moduleAllowed ? <Outlet /> : <DeniedModule role={role} module={currentModule} />}
          </main>
        </div>
      </div>
      <Toasts />
    </div>
  )
}
