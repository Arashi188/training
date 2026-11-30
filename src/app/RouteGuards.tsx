import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth/useAuth'
import { postAuthHome } from '../lib/auth/redirect'
import { isStaff } from '../lib/auth/roles'

export function ProtectedRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-[var(--muted)]">Loading...</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return children
}
export function GuestOnlyRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-[var(--muted)]">Loading...</div>
  // Already signed in: send them where the page asked for (or their default
  // home). Admins must not be bounced to the student portal from here.
  if (user) {
    const next = new URLSearchParams(loc.search).get('next')
    return <Navigate to={postAuthHome(user, next)} replace />
  }
  return children
}
export function AdminRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-[var(--muted)]">Loading...</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  // Role comes from the profile (Supabase) or the local role map; RLS is the
  // real enforcement — this only keeps students out of the admin shell.
  if (!isStaff(user.role)) return <Navigate to="/courses" replace />
  return children
}
