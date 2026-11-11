import { createContext, useContext, useEffect } from 'react'
import { useLmsStore, type SessionUser } from '../../store/useLmsStore'

const Ctx = createContext<{ user: SessionUser | null; loading: boolean }>({ user: null, loading: true })
export function AuthProvider({ children }: { children: any }) {
  const session = useLmsStore(s => s.session)
  const init = useLmsStore(s => s.initSession)
  useEffect(() => { init() }, [init])
  return <Ctx.Provider value={{ user: session.user, loading: session.loading }}>{children}</Ctx.Provider>
}
export function useAuth() { return useContext(Ctx) }
