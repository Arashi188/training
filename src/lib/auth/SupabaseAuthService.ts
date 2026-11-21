import { supabase, supabaseConfigured } from '../supabase/client'
import type { AuthResult, AuthService, DeleteResult, PublicUser } from './AuthService'
import { authErrorMessages, mapAuthError } from './errors'

async function waitForProfile(userId: string, tries = 12, delayMs = 250) {
  if (!supabase) return null
  for (let i = 0; i < tries; i++) {
    const { data } = await supabase.from('profiles').select('id, role, full_name, avatar_color').eq('id', userId).maybeSingle()
    if (data) return data as any
    await new Promise((r) => setTimeout(r, delayMs))
  }
  return null
}

async function toPublic(u: any): Promise<PublicUser> {
  const profile = u?.id ? await waitForProfile(u.id) : null
  return {
    id: u.id,
    name: profile?.full_name || u.user_metadata?.full_name || u.email?.split('@')[0] || 'User',
    email: u.email || '',
    avatarColor: profile?.avatar_color || u.user_metadata?.avatar_color || '#0b2a4a',
    createdAt: u.created_at || new Date().toISOString(),
    role: (profile?.role as any) || (u.user_metadata?.role as any) || 'student',
  }
}

export class SupabaseAuthService implements AuthService {
  private require() {
    if (!supabaseConfigured || !supabase) throw new Error('Service unavailable')
  }

  async signUp(data: { name: string; email: string; password: string; remember?: boolean }): Promise<AuthResult> {
    try {
      this.require()
      const email = data.email.trim().toLowerCase()
      const { data: res, error } = await supabase!.auth.signUp({
        email,
        password: data.password,
        options: { data: { full_name: data.name.trim(), avatar_color: '#0b2a4a' } },
      })
      if (error) return { ok: false, error: mapAuthError(error, 'signup') }

      // If email confirmation is required, no session is returned.
      if (!res.session) {
        return { ok: true, needsEmailConfirmation: true, email }
      }

      const user = res.user
      if (!user) return { ok: false, error: authErrorMessages.GENERIC }
      return { ok: true, user: await toPublic(user) }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'signup') }
    }
  }

  async signIn(data: { email: string; password: string; remember?: boolean }): Promise<AuthResult> {
    try {
      this.require()
      const { data: res, error } = await supabase!.auth.signInWithPassword({ email: data.email.trim().toLowerCase(), password: data.password })
      if (error || !res.user) return { ok: false, error: mapAuthError(error || { message: 'Invalid login credentials' }, 'signin') }
      return { ok: true, user: await toPublic(res.user) }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'signin') }
    }
  }

  async resendSignupConfirmation(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      this.require()
      const { error } = await supabase!.auth.resend({ type: 'signup', email: email.trim().toLowerCase() })
      if (error) return { ok: false, error: mapAuthError(error, 'signup') }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'signup') }
    }
  }

  async signOut(): Promise<void> {
    try { if (supabase) await supabase.auth.signOut() } catch {}
  }

  async getSession(): Promise<{ user: PublicUser | null }> {
    if (!supabaseConfigured || !supabase) return { user: null }
    try {
      const { data } = await supabase.auth.getSession()
      const u = data.session?.user
      return { user: u ? await toPublic(u) : null }
    } catch {
      return { user: null }
    }
  }

  async requestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      this.require()
      const redirectTo = `${window.location.origin}/reset-password`
      const { error } = await supabase!.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo })
      if (error) return { ok: false, error: mapAuthError(error, 'request') }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'request') }
    }
  }

  async resetPassword(data: { token: string; password: string }): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      this.require()
      // Recovery session is established via redirect link; update password for current session.
      const { error } = await supabase!.auth.updateUser({ password: data.password })
      if (error) return { ok: false, error: mapAuthError(error, 'reset') }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'reset') }
    }
  }

  async updateProfile(data: { userId: string; name: string; avatarColor?: string }): Promise<AuthResult> {
    try {
      this.require()
      const { data: res, error } = await supabase!.auth.updateUser({ data: { full_name: data.name, avatar_color: data.avatarColor } })
      if (error || !res.user) return { ok: false, error: mapAuthError(error, 'generic') }
      try { await supabase!.from('profiles').update({ full_name: data.name, avatar_color: data.avatarColor }).eq('id', data.userId) } catch {}
      return { ok: true, user: await toPublic(res.user) }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'generic') }
    }
  }

  async changePassword(data: { userId: string; currentPassword: string; newPassword: string }): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      this.require()
      // Verify the current password first: merely holding a session must not be
      // enough for someone to lock the real owner out of their account.
      const { data: me } = await supabase!.auth.getUser()
      const email = me.user?.email
      if (!email) return { ok: false, error: authErrorMessages.GENERIC }
      const { error: verifyError } = await supabase!.auth.signInWithPassword({ email, password: data.currentPassword })
      if (verifyError) return { ok: false, error: 'Current password is incorrect.' }
      const { error } = await supabase!.auth.updateUser({ password: data.newPassword })
      if (error) return { ok: false, error: mapAuthError(error, 'generic') }
      return { ok: true }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'generic') }
    }
  }

  /**
   * Deletes the signed-in account via the delete_own_account() RPC (see
   * supabase/migrations/004_self_service.sql). The browser cannot remove an
   * auth.users row directly, so a no-op here would leave the account alive
   * after the UI said it was deleted.
   */
  async deleteAccount(_userId: string): Promise<DeleteResult> {
    try {
      this.require()
      const { error } = await supabase!.rpc('delete_own_account')
      if (error) return { ok: false, error: mapAuthError(error, 'generic') }
      await this.signOut()
      return { ok: true }
    } catch (err) {
      return { ok: false, error: mapAuthError(err, 'generic') }
    }
  }
}

export const supabaseAuth = new SupabaseAuthService()
