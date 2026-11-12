// Browser-local role assignments (no-Supabase backend).
// The super admin assigns roles by email on /admin/staff; local sign-in and
// session restore resolve the effective role from this map. Supabase
// deployments use profiles.role + RLS instead — this file is never consulted
// when Supabase is configured (LocalAuthService is only instantiated then).
//
// Storage key: cct:staff:roles   (Record<email, StaffRole>)

import { readJSON, writeJSON } from '../storage'
import type { AuthRole, StaffRole } from './roles'

/** Seeded local admin account — always resolves to the legacy 'admin' flag. */
export const ADMIN_EMAIL = 'admin@cctsrc.test'
export const STAFF_ROLES_KEY = 'cct:staff:roles'

export function readLocalRoles(): Record<string, StaffRole> {
  return readJSON<Record<string, StaffRole>>(STAFF_ROLES_KEY, {})
}

/** Assign (or, with 'student', revoke) a role for an email. */
export function setLocalRole(email: string, role: StaffRole | 'student'): void {
  const key = email.trim().toLowerCase()
  const roles = readLocalRoles()
  if (role === 'student') delete roles[key]
  else roles[key] = role
  writeJSON(STAFF_ROLES_KEY, roles)
}

/**
 * Effective local role for an email. The seeded admin account always keeps
 * the legacy 'admin' flag (normalizeRole maps it to super_admin) so a bad
 * write can never lock the panel out; everyone else falls back to student.
 */
export function localRoleFor(email: string | null | undefined): AuthRole {
  if (!email) return 'student'
  const key = email.trim().toLowerCase()
  if (key === ADMIN_EMAIL) return 'admin'
  return readLocalRoles()[key] ?? 'student'
}
