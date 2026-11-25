import { supabaseConfigured } from './supabase/client'

export type BackendMode = 'supabase' | 'demo'

function resolveBackendMode(): BackendMode {
  const explicit = String(import.meta.env.VITE_BACKEND_MODE || '').toLowerCase()
  if (explicit === 'supabase' || explicit === 'demo') return explicit
  // Fallback inference for dev/legacy: configured supabase => supabase, else demo.
  return supabaseConfigured ? 'supabase' : 'demo'
}

export const backendMode: BackendMode = resolveBackendMode()
export const isSupabaseMode = backendMode === 'supabase'
export const isDemoMode = backendMode === 'demo'

/**
 * Only these browser-local areas are allowed in supabase mode.
 * Everything else that represents canonical/shared learner/public/admin data
 * must go through the server (Supabase) and must never silently fall back.
 */
export const ALLOWED_LOCAL_STORAGE_PREFIXES = [
  'lumen:v2:',          // UI/preferences/cart/progress local state (see allowed keys below)
  'cct:bar',            // UI dismissal
  'cct:cookie',         // UI dismissal
  'cct:apply-draft',    // draft (device-local) - must be labeled in UI
  'cctsrc:voice:',      // voice preferences
  'cct:notes:',         // offline-only cache for reflection notes (queued to server)
] as const

export const ALLOWED_LOCAL_STORAGE_KEYS = new Set([
  'lumen:v2:progress',
  'lumen:v2:quizAnswers',
  'lumen:v2:purchases',
  'lumen:v2:enrollments',
  'lumen:v2:cart',
  'lumen:v2:coupon',
  'lumen:v2:orders',
  'lumen:v2:activity',
  'lumen:v2:preferences',
  'lumen:v2:session',
  'lumen:v2:session:temp',
  'lumen:v2:users',
  'lumen:v2:resets',
  'lumen:v2:admin:pwcheck',
  'cct:bar',
  'cct:cookie',
  'cct:apply-draft',
])

export function isAllowedLocalStorageKey(key: string): boolean {
  if (ALLOWED_LOCAL_STORAGE_KEYS.has(key)) return true
  if (key.startsWith('cctsrc:voice:')) return true
  if (key.startsWith('lumen:v2:voice:')) return true
  if (key.startsWith('cct:admin:course-draft:')) return true // draft saved on this device
  if (key.startsWith('cct:notes:')) return true // offline queue cache, pending server write
  if (key.startsWith('lumen:sync:queue')) return true // sync queue, visible "not yet synced"
  return false
}

export class CanonicalDataError extends Error {
  readonly retryable: boolean
  constructor(message: string, opts?: { retryable?: boolean; cause?: unknown }) {
    super(message)
    this.name = 'CanonicalDataError'
    this.retryable = opts?.retryable ?? true
    if (opts?.cause) (this as any).cause = opts.cause
  }
}

/** In supabase mode, canonical reads must not fall back to browser-local data. */
export function canUseCanonicalLocalFallback(): boolean {
  return !isSupabaseMode
}

/** Guard a canonical read. In supabase mode, throws CanonicalDataError instead of falling back. */
export function guardCanonicalRead<T>(fallback: () => T, message = 'Unable to load data. Please try again.'): T {
  if (isSupabaseMode) {
    throw new CanonicalDataError(message)
  }
  return fallback()
}

/** Guard a canonical write. In supabase mode, throws and nothing is saved to browser. */
export function guardCanonicalWrite(message = 'Unable to save data. Please try again.'): void {
  if (isSupabaseMode) {
    throw new CanonicalDataError(message)
  }
}

export function canonicalErrorMessage(err: unknown): string {
  if (err instanceof CanonicalDataError) return err.message
  if (err instanceof Error && err.message) return err.message
  return 'Something went wrong. Please try again.'
}
