// Alison-style publisher/admin workspace navigation. Items are filtered by
// role/capability; database RLS/RPCs remain authoritative.

import { Award, BookOpen, LayoutDashboard, Users, type LucideIcon } from 'lucide-react'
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
  capability?: Capability
}

export type NavGroup = { label: string; items: NavItem[] }

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Publisher studio',
    items: [
      { module: 'overview', label: 'Overview', path: '/admin', icon: LayoutDashboard },
      { module: 'courses', label: 'Courses', path: '/admin/courses', icon: BookOpen },
      { module: 'students', label: 'Learners', path: '/admin/learners', icon: Users, capability: 'canInspectLearners' },
      { module: 'students', label: 'Certificates', path: '/admin/certificates', icon: Award, capability: 'canManageCertificates' },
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
const PATH_ALIASES: Record<string, string> = {}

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
