// Five-view admin studio navigation. Items are filtered by the signed-in role
// using the existing MODULE_ROLES/CAPABILITIES map — the UI never promises a
// view the database would refuse. Legacy /admin routes redirect to these
// canonical views in App.tsx; the permission ids themselves are unchanged.

import {
  Award, BookOpen, LayoutDashboard, Receipt, UserCog,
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
  /** Extra capability required beyond the module itself. */
  capability?: Capability
}

export type NavGroup = { label: string; items: NavItem[] }

/** The five role-filtered views in the Alison-style admin studio. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Studio',
    items: [
      { module: 'overview', label: 'Overview', path: '/admin', icon: LayoutDashboard },
      { module: 'courses', label: 'Course studio', path: '/admin/courses', icon: BookOpen },
      { module: 'students', label: 'Learners', path: '/admin/learners', icon: UserCog },
      { module: 'students', label: 'Certificates', path: '/admin/certificates', icon: Award },
      { module: 'finance', label: 'Orders & ledger', path: '/admin/orders', icon: Receipt },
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

/** Alias paths that share a canonical studio view. */
const PATH_ALIASES: Record<string, string> = {
  '/admin/ledger': '/admin/orders',
}

/** Breadcrumb for a path: { group, label } from the nav, with a safe fallback. */
export function crumbFor(pathname: string): { group: string; label: string } {
  const raw = pathname.replace(/\/+$/, '') || '/admin'
  const path = PATH_ALIASES[raw] || raw
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (path === item.path || (item.path !== '/admin' && path.startsWith(item.path + '/'))) {
        return { group: group.label, label: item.label }
      }
    }
  }
  // Unknown /admin sub-path: fall back to its module name.
  const module = moduleForPath(raw)
  return { group: 'Admin', label: module.charAt(0).toUpperCase() + module.slice(1) }
}

/** Visible nav items matching a query (case-insensitive label match). */
export function searchNav(role: string | null | undefined, query: string): NavItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return visibleItems(role).filter((i) => i.label.toLowerCase().includes(q))
}
