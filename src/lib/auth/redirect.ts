import { isStaff } from './roles'

/**
 * Where to send a user once they are authenticated — after a successful
 * sign-in, or when an already-signed-in user opens an auth page.
 *
 * - Staff (any admin role, including the local backend's legacy 'admin'
 *   flag) land in the admin panel, unless they explicitly asked for an
 *   `/admin...` route (they can open the student portal from the panel's
 *   "Student portal" link while signed in).
 * - Everyone else honours `next` and defaults to the student portal.
 * - `next` must be a same-site path; anything else is ignored.
 */
export function postAuthHome(
  user: { role?: string } | null | undefined,
  next: string | null | undefined,
): string {
  const safe = next && next.startsWith('/') && !next.startsWith('//') ? next : null
  if (safe && safe.startsWith('/admin')) return safe
  if (isStaff(user?.role)) return '/admin'
  return safe || '/courses'
}
