import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth/useAuth'
import { useLmsStore } from '../store/useLmsStore'

export function ProtectedRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading...</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return children
}
export function GuestOnlyRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading...</div>
  if (user) return <Navigate to="/portal" replace />
  return children
}
export function AdminRoute({ children }: { children: any }) {
  const { user, loading } = useAuth()
  const role = useLmsStore((s: any) => s.session?.role || s.session?.user?.role)
  const loc = useLocation()
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading...</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  // Role comes from the user profile or demo metadata; RLS is real enforcement.
  if (role !== 'admin') return <Navigate to="/portal" replace />
  return children
}
