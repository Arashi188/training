import { createContext, useContext, useEffect } from 'react'
import { useLmsStore, type SessionUser } from '../../store/useLmsStore'
import { ensureDemoAccount } from './seedDemo'

const Ctx = createContext<{ user: SessionUser | null; loading: boolean }>({ user: null, loading: true })
export function AuthProvider({ children }: { children: any }) {
  const session = useLmsStore(s => s.session)
  const init = useLmsStore(s => s.initSession)
  useEffect(() => { init() }, [init])
  // Local backend: ensure the documented demo/admin accounts exist on first
  // load (fire-and-forget — the sign-in form awaits the same memoized run).
  useEffect(() => { void ensureDemoAccount().catch(() => undefined) }, [])
  return <Ctx.Provider value={{ user: session.user, loading: session.loading }}>{children}</Ctx.Provider>
}
export function useAuth() { return useContext(Ctx) }
