// Grouped sidebar navigation for the admin panel. Items are filtered by the
// signed-in role (MODULE_ROLES / capabilities from src/lib/auth/roles.ts) —
// the same map the RLS policies enforce, so the UI never promises a page the
// database would refuse.

import {
  Award,
  BellRing,
  BookOpen,
  Bot,
  CalendarCheck,
  ClipboardList,
  FileSignature,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  Receipt,
  ScrollText,
  Settings,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import {
  can,
  canDo,
  moduleForPath,
  type AdminModuleId,
  type Capability,
} from '../../lib/auth/roles'

export type NavItem = {
  module: AdminModuleId
  label: string
  path: string
  icon: LucideIcon
  /** Extra capability required beyond the module itself (e.g. role assignment). */
  capability?: Capability
}

export type NavGroup = { label: string; items: NavItem[] }

/** Sidebar groups in display order. Only routes that exist are listed. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ module: 'overview', label: 'Dashboard', path: '/admin', icon: LayoutDashboard }],
  },
  {
    label: 'Admissions',
    items: [
      { module: 'applications', label: 'Applications', path: '/admin/applications', icon: FileText },
      { module: 'students', label: 'Students', path: '/admin/students', icon: Users },
      { module: 'students', label: 'Learner inspector', path: '/admin/learners', icon: UserCog },
      { module: 'students', label: 'Certificates', path: '/admin/certificates', icon: Award },
    ],
  },
  {
    label: 'Academics',
    items: [
      { module: 'academics', label: 'Programmes & sessions', path: '/admin/academics', icon: GraduationCap },
      { module: 'grades', label: 'Grades & GPA', path: '/admin/grades', icon: ClipboardList },
      { module: 'attendance', label: 'Attendance', path: '/admin/attendance', icon: CalendarCheck },
      { module: 'requests', label: 'Requests', path: '/admin/requests', icon: FileSignature },
    ],
  },
  {
    label: 'Finance',
    items: [
      { module: 'finance', label: 'Fees & billing', path: '/admin/finance', icon: Receipt },
      { module: 'finance', label: 'Orders & access', path: '/admin/orders', icon: Wallet },
      { module: 'finance', label: 'Ledger', path: '/admin/ledger', icon: Wallet },
    ],
  },
  {
    label: 'Communications',
    items: [
      { module: 'announcements', label: 'Announcements & News', path: '/admin/content', icon: BellRing },
      { module: 'courses', label: 'Short Courses CMS', path: '/admin/courses', icon: BookOpen },
      { module: 'inbox', label: 'Inbox', path: '/admin/inbox', icon: Mail },
    ],
  },
  {
    label: 'Administration',
    items: [
      { module: 'settings', label: 'Settings', path: '/admin/settings', icon: Settings },
      {
        module: 'settings',
        label: 'Staff & roles',
        path: '/admin/staff',
        icon: UserCog,
        capability: 'canAssignRoles',
      },
      { module: 'ai', label: 'AI', path: '/admin/ai', icon: Bot },
      { module: 'audit', label: 'Audit log', path: '/admin/audit', icon: ScrollText },
    ],
  },
]

/** True when the role may see the item (module access + optional capability). */
export function canSeeItem(role: string | null | undefined, item: NavItem): boolean {
  return can(role, item.module) && (!item.capability || canDo(role, item.capability))
}

/** Groups (with items) visible to the role; empty groups are dropped. */
export function visibleNav(role: string | null | undefined): NavGroup[] {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => canSeeItem(role, i)) })).filter(
    (g) => g.items.length > 0,
  )
}

/** Flat list of visible items (sidebar order). */
export function visibleItems(role: string | null | undefined): NavItem[] {
  return visibleNav(role).flatMap((g) => g.items)
}

/** Breadcrumb for a path: { group, label } from the nav, with a safe fallback. */
export function crumbFor(pathname: string): { group: string; label: string } {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      // Exact match first; prefix matches exclude the bare dashboard path so
      // '/admin/staff' doesn't resolve to '/admin'.
      if (path === item.path || (item.path !== '/admin' && path.startsWith(item.path + '/'))) {
        return { group: group.label, label: item.label }
      }
    }
  }
  // Unknown /admin sub-path: fall back to its module name.
  const module = moduleForPath(path)
  return { group: 'Admin', label: module.charAt(0).toUpperCase() + module.slice(1) }
}

/** Visible nav items matching a search query (case-insensitive label match). */
export function searchNav(role: string | null | undefined, query: string): NavItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return visibleItems(role).filter((i) => i.label.toLowerCase().includes(q))
}
