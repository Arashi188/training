import { beforeEach, describe, expect, it } from 'vitest'
import { ensureDemoAccount } from './seedDemo'
import { LocalAuthService } from './AuthService'

// Node has no localStorage; seedDemo and LocalAuthService read the global at
// call time, so an in-memory shim is installed before either is exercised.
const mem = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => { mem.set(k, String(v)) },
    removeItem: (k: string) => { mem.delete(k) },
    clear: () => { mem.clear() },
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() { return mem.size },
  },
})

const readUsers = () => JSON.parse(localStorage.getItem('lumen:v2:users') || '[]') as any[]
const writeUsers = (u: any[]) => localStorage.setItem('lumen:v2:users', JSON.stringify(u))

beforeEach(() => { mem.clear() })

describe('local demo/admin seed', () => {
  it('creates the admin account so the documented credentials sign in with role admin', async () => {
    await ensureDemoAccount()

    const auth = new LocalAuthService()
    const res = await auth.signIn({ email: 'admin@cctsrc.test', password: 'Admin1234!' })

    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.user.email).toBe('admin@cctsrc.test')
      expect(res.user.role).toBe('admin')
    }
    // Wrong password is still rejected
    const bad = await auth.signIn({ email: 'admin@cctsrc.test', password: 'nope' })
    expect(bad.ok).toBe(false)
  })

  it('creates the demo student account too', async () => {
    await ensureDemoAccount()
    const res = await new LocalAuthService().signIn({ email: 'demo@cctsrc.test', password: 'Demo1234!' })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.user.role).toBe('student')
  })

  it('repairs an existing admin account so the documented password works (once)', async () => {
    await ensureDemoAccount()
    // Simulate an account created earlier with this email but another password
    const users = readUsers()
    const admin = users.find(u => u.email === 'admin@cctsrc.test')
    expect(admin).toBeTruthy()
    admin.passwordHash = 'not-a-valid-hash'
    writeUsers(users)
    localStorage.removeItem('lumen:v2:admin:pwcheck')

    await ensureDemoAccount()

    const res = await new LocalAuthService().signIn({ email: 'admin@cctsrc.test', password: 'Admin1234!' })
    expect(res.ok).toBe(true)
    // And the flag stops it from re-hashing on later loads (stored JSON-encoded)
    expect(JSON.parse(localStorage.getItem('lumen:v2:admin:pwcheck') || '""')).toBe('1')
  })

  it('is idempotent: repeated runs do not duplicate accounts', async () => {
    await ensureDemoAccount()
    await ensureDemoAccount()
    const users = readUsers()
    expect(users.filter(u => u.email === 'admin@cctsrc.test')).toHaveLength(1)
    expect(users.filter(u => u.email === 'demo@cctsrc.test')).toHaveLength(1)
  })
})
