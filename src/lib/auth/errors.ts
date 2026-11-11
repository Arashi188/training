export type AuthErrorInput = unknown

const DUPLICATE = 'An account with this email already exists. Sign in instead.'
const WRONG = 'Incorrect email or password.'
const WEAK = 'Password does not meet the requirements.'
const RATE = 'Too many attempts. Please wait a minute and try again.'
const NETWORK = "We can't reach the server. Check your connection and try again."
const NOT_ACTIVE = "Your account isn't active yet. Please contact admissions."
const GENERIC = 'Something went wrong. Please try again.'

function textOf(err: unknown): string {
  if (!err) return ''
  if (typeof err === 'string') return err
  const e = err as any
  return [e.message, e.error_description, e.code, e.status, e.name].filter(Boolean).join(' ')
}

function isNetwork(err: unknown, msg: string) {
  const e = err as any
  if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) return true
  return /network|failed to fetch|fetch failed|load failed|timeout|timed out|econn|enotfound/i.test(msg) || e?.name === 'TypeError' && /fetch/i.test(msg)
}

export function isDuplicateEmailError(err: unknown) {
  const msg = textOf(err).toLowerCase()
  return /already registered|already exists|user already|email.*(taken|exists|registered|used)|duplicate/i.test(msg)
}

export function mapAuthError(err: AuthErrorInput, context?: 'signin' | 'signup' | 'reset' | 'request' | 'generic'): string {
  const msg = textOf(err)
  const lower = msg.toLowerCase()

  if (isDuplicateEmailError(err)) return DUPLICATE

  if (context === 'signin' && (/invalid login credentials|invalid credentials|invalid email or password|email not found|wrong password|invalid_grant/i.test(lower))) {
    return WRONG
  }
  if (/invalid login credentials|invalid credentials|wrong password/i.test(lower)) return WRONG

  if (/email not confirmed|not confirmed|confirm.*email/i.test(lower)) {
    if (import.meta.env?.DEV) console.warn('[auth] account not confirmed', err)
    return NOT_ACTIVE
  }

  if (/rate limit|too many|over.*request|429|for security purposes/i.test(lower)) return RATE

  if (/password.*(short|weak|least|characters|require)|weak password|at least 6|at least 8/i.test(lower)) return WEAK

  if (isNetwork(err, msg)) return NETWORK

  // Never leak provider/internal text
  if (import.meta.env?.DEV && msg) console.warn('[auth] unmapped error', err)
  return GENERIC
}

export const authErrorMessages = { DUPLICATE, WRONG, WEAK, RATE, NETWORK, NOT_ACTIVE, GENERIC }
