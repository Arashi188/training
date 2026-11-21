import type { AuthRole } from './roles'
import { localRoleFor } from './localRoles'

export type User = {
  id: string
  name: string
  email: string
  avatarColor: string
  createdAt: string
  passwordHash: string
  salt: string
  iterations: number
}

export type Session = { userId: string; remember: boolean; createdAt: string }
export type PublicUser = Pick<User, 'id' | 'name' | 'email' | 'avatarColor' | 'createdAt'> & { role?: AuthRole }
export type AuthResult =
  | { ok: true; user: PublicUser }
  | { ok: true; needsEmailConfirmation: true; email: string }
  | { ok: false; error: string }
export type DeleteResult = { ok: true } | { ok: false; error: string }

export interface AuthService {
  signUp(data: { name: string; email: string; password: string; remember?: boolean }): Promise<AuthResult>
  signIn(data: { email: string; password: string; remember?: boolean }): Promise<AuthResult>
  signOut(): Promise<void>
  getSession(): Promise<{ user: PublicUser | null }>
  requestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }>
  resendSignupConfirmation?(email: string): Promise<{ ok: true } | { ok: false; error: string }>
  resetPassword(data: { token: string; password: string }): Promise<{ ok: true } | { ok: false; error: string }>
  updateProfile(data: { userId: string; name: string; avatarColor?: string }): Promise<AuthResult>
  changePassword(data: { userId: string; currentPassword: string; newPassword: string }): Promise<{ ok: true } | { ok: false; error: string }>
  deleteAccount(userId: string): Promise<DeleteResult>
}

const delay = () => new Promise(r => setTimeout(r, 400 + Math.random() * 400))

function b64(buf: ArrayBuffer | Uint8Array) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  bytes.forEach(b => s += String.fromCharCode(b))
  return btoa(s)
}
function fromB64(s: string) {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i=0;i<bin.length;i++) out[i]=bin.charCodeAt(i)
  return out
}
async function hashPassword(password: string, saltB64?: string, iterations = 120000) {
  const salt = saltB64 ? fromB64(saltB64) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, key, 256)
  return { hash: b64(bits), salt: b64(salt), iterations }
}

const USERS_KEY = 'lumen:v2:users'
const SESSION_PERSIST = 'lumen:v2:session'
const SESSION_TEMP = 'lumen:v2:session:temp'
const RESET_KEY = 'lumen:v2:resets'

function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback } catch { return fallback }
}
function write(key: string, val: any) { try { localStorage.setItem(key, JSON.stringify(val)) } catch {} }
function remove(key: string) { try { localStorage.removeItem(key) } catch {} }
function pub(u: User): PublicUser { const { passwordHash: _passwordHash, salt: _salt, iterations: _iterations, ...rest } = u; return rest }

export class LocalAuthService implements AuthService {
  private users(): User[] { return read<User[]>(USERS_KEY, []) }
  private saveUsers(u: User[]) { write(USERS_KEY, u) }
  async signUp(data: { name: string; email: string; password: string; remember?: boolean }): Promise<AuthResult> {
    await delay()
    const email = data.email.trim().toLowerCase()
    const users = this.users()
    if (users.some(u => u.email === email)) return { ok: false, error: 'An account with this email already exists. Sign in instead.' }
    const { hash, salt, iterations } = await hashPassword(data.password)
    const colors = ['#4f46e5','#059669','#0284c7','#d97706','#e11d48','#7c3aed']
    const user: User = { id: 'u_'+Math.random().toString(36).slice(2,10), name: data.name.trim(), email, avatarColor: colors[Math.floor(Math.random()*colors.length)], createdAt: new Date().toISOString(), passwordHash: hash, salt, iterations }
    users.push(user); this.saveUsers(users)
    this.setSession({ userId: user.id, remember: true, createdAt: new Date().toISOString() }, true)
    return { ok: true, user: { ...pub(user), role: 'student' } }
  }
  async signIn(data: { email: string; password: string; remember?: boolean }): Promise<AuthResult> {
    await delay()
    const email = data.email.trim().toLowerCase()
    const user = this.users().find(u => u.email === email)
    if (!user) return { ok: false, error: 'Incorrect email or password.' }
    const { hash } = await hashPassword(data.password, user.salt, user.iterations)
    if (hash !== user.passwordHash) return { ok: false, error: 'Incorrect email or password.' }
    this.setSession({ userId: user.id, remember: true, createdAt: new Date().toISOString() }, true)
    return { ok: true, user: { ...pub(user), role: localRoleFor(user.email) } }
  }
  async resendSignupConfirmation(): Promise<{ ok: true } | { ok: false; error: string }> { return { ok: true } }
  async signOut(): Promise<void> { await delay(); remove(SESSION_PERSIST); remove(SESSION_TEMP) }
  async getSession(): Promise<{ user: PublicUser | null }> {
    const s = read<Session|null>(SESSION_PERSIST, null) || read<Session|null>(SESSION_TEMP, null)
    if (!s) return { user: null }
    const user = this.users().find(u => u.id === s.userId)
    return { user: user ? { ...pub(user), role: localRoleFor(user.email) } : null }
  }
  async requestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    await delay()
    try {
      const e = email.trim().toLowerCase()
      const user = this.users().find(u => u.email === e)
      if (user) {
        const token = 'rst_'+Math.random().toString(36).slice(2,12)
        const resets = read<any[]>(RESET_KEY, []).filter(r => r.exp > Date.now())
        resets.push({ token, userId: user.id, exp: Date.now()+1000*60*30 })
        write(RESET_KEY, resets)
        // In dev demo mode a token is stored locally; UI must not expose internal links/tokens.
      }
      return { ok: true }
    } catch {
      return { ok: false, error: "We can't reach the server. Check your connection and try again." }
    }
  }
  async resetPassword(data: { token: string; password: string }): Promise<{ ok: true } | { ok: false; error: string }> {
    await delay()
    try {
      const resets = read<any[]>(RESET_KEY, [])
      const rec = resets.find(r => r.token === data.token && r.exp > Date.now())
      if (!rec) return { ok: false, error: 'This reset link is invalid or has expired. Please request a new one.' }
      const users = this.users(); const u = users.find(x=>x.id===rec.userId)
      if (!u) return { ok: false, error: 'Something went wrong. Please try again.' }
      const { hash, salt, iterations } = await hashPassword(data.password)
      u.passwordHash = hash; u.salt = salt; u.iterations = iterations
      this.saveUsers(users)
      write(RESET_KEY, resets.filter(r=>r.token!==data.token))
      return { ok: true }
    } catch {
      return { ok: false, error: "We can't reach the server. Check your connection and try again." }
    }
  }
  async updateProfile(data: { userId: string; name: string; avatarColor?: string }): Promise<AuthResult> {
    await delay()
    const users = this.users(); const u = users.find(x=>x.id===data.userId)
    if (!u) return { ok: false, error: 'Account not found.' }
    u.name = data.name.trim(); if (data.avatarColor) u.avatarColor = data.avatarColor
    this.saveUsers(users); return { ok: true, user: pub(u) }
  }
  async changePassword(data: { userId: string; currentPassword: string; newPassword: string }): Promise<{ ok: true } | { ok: false; error: string }> {
    await delay()
    const users = this.users(); const u = users.find(x=>x.id===data.userId)
    if (!u) return { ok: false, error: 'Account not found.' }
    const { hash } = await hashPassword(data.currentPassword, u.salt, u.iterations)
    if (hash !== u.passwordHash) return { ok: false, error: 'Current password is incorrect.' }
    const nh = await hashPassword(data.newPassword)
    u.passwordHash = nh.hash; u.salt = nh.salt; u.iterations = nh.iterations
    this.saveUsers(users); return { ok: true }
  }
  async deleteAccount(userId: string): Promise<DeleteResult> { await delay(); this.saveUsers(this.users().filter(u=>u.id!==userId)); remove(SESSION_PERSIST); remove(SESSION_TEMP); return { ok: true } }
  private setSession(s: Session, remember: boolean) { remove(SESSION_PERSIST); remove(SESSION_TEMP); write(remember?SESSION_PERSIST:SESSION_TEMP, s) }
}

import { supabaseConfigured } from '../supabase/client'
import { localBackendEnabled } from '../env'
import { SupabaseAuthService } from './SupabaseAuthService'

const UNAVAILABLE = 'Sign-in is unavailable: this site is not connected to the authentication service.'

/**
 * Fail-closed auth, used when the build has neither Supabase credentials nor
 * permission to run the browser-local demo backend. Every call refuses, so a
 * misconfigured deployment cannot authenticate anybody — least of all the
 * demo admin account whose password is documented in the README.
 */
class UnavailableAuthService implements AuthService {
  async signUp(): Promise<AuthResult> { return { ok: false, error: UNAVAILABLE } }
  async signIn(): Promise<AuthResult> { return { ok: false, error: UNAVAILABLE } }
  async signOut(): Promise<void> {}
  async getSession(): Promise<{ user: PublicUser | null }> { return { user: null } }
  async requestPasswordReset(): Promise<{ ok: false; error: string }> { return { ok: false, error: UNAVAILABLE } }
  async resendSignupConfirmation(): Promise<{ ok: false; error: string }> { return { ok: false, error: UNAVAILABLE } }
  async resetPassword(): Promise<{ ok: false; error: string }> { return { ok: false, error: UNAVAILABLE } }
  async updateProfile(): Promise<AuthResult> { return { ok: false, error: UNAVAILABLE } }
  async changePassword(): Promise<{ ok: false; error: string }> { return { ok: false, error: UNAVAILABLE } }
  async deleteAccount(): Promise<DeleteResult> { return { ok: false, error: UNAVAILABLE } }
}

export const auth: AuthService = supabaseConfigured
  ? new SupabaseAuthService()
  : localBackendEnabled
    ? new LocalAuthService()
    : new UnavailableAuthService()
