import { Link, NavLink, Outlet } from 'react-router-dom'
import { brand } from '../../config/brand'

const items = [
  ['Dashboard', '/admin'],
  ['Applications', '/admin/applications'],
  ['Students', '/admin/students'],
  ['Academics', '/admin/academics'],
  ['Announcements & News', '/admin/content'],
  ['Short Courses CMS', '/admin/courses'],
  ['Orders & Access', '/admin/orders'],
  ['Inbox', '/admin/inbox'],
  ['Settings', '/admin/settings'],
  ['Audit log', '/admin/audit'],
] as const

export function AdminLayout() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex">
        <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#0b2a4a] text-white">
          <div className="px-4 py-5 border-b border-white/10">
            <div className="font-semibold">{brand.shortName} Admin</div>
            <div className="text-xs text-white/70">Role-gated panel (RLS enforced)</div>
          </div>
          <nav className="p-3 space-y-1 overflow-auto">
            {items.map(([label, to]) => (
              <NavLink key={to} to={to} end={to==='/admin'} className={({isActive})=>`block rounded-lg px-3 py-2 text-sm ${isActive?'bg-white/15 text-white':'text-white/80 hover:bg-white/10'}`}>{label}</NavLink>
            ))}
          </nav>
          <div className="mt-auto p-3 text-xs text-white/60 border-t border-white/10"><Link to="/" className="underline">Back to site</Link></div>
        </aside>
        <div className="md:pl-64 flex-1 min-w-0">
          <header className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <div className="text-sm text-slate-600">Admin panel · client guards are UX only; RLS is enforcement</div>
            <Link to="/portal" className="text-sm text-indigo-700 hover:underline">Student portal</Link>
          </header>
          <nav className="md:hidden flex gap-1 overflow-x-auto px-4 py-2 bg-white border-b border-slate-200">
            {items.map(([label, to]) => (
              <NavLink key={to} to={to} end={to==='/admin'} className={({isActive})=>`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm ${isActive?'bg-[#0b2a4a] text-white':'text-slate-600 bg-slate-100'}`}>{label}</NavLink>
            ))}
          </nav>
          <main className="p-4 md:p-6"><Outlet /></main>
        </div>
      </div>
    </div>
  )
}
