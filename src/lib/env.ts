// Build-time environment flags, resolved in one place so every module agrees.

function flag(value: unknown): boolean {
  return String(value ?? '').toLowerCase() === 'true'
}

/** Explicit demo affordances (sample-data badges, the "Use demo account" button). */
export const demoMode = flag(import.meta.env.VITE_DEMO_MODE)

/** Deployment label. Only `staging` turns on the test-version banner and noindex. */
export const envLabel = String(import.meta.env.VITE_ENV_LABEL ?? '').toLowerCase()
export const isStagingLabel = envLabel === 'staging'

/**
 * The browser-local backend (localStorage auth plus seeded demo accounts) is a
 * demo facility: it can only ever authenticate against data held in the
 * visitor's own browser. It must never run on a public deployment, because the
 * seeded admin account and its password are documented in the README.
 *
 * Allowed in dev builds, and in any build where VITE_DEMO_MODE=true was set
 * deliberately. A production build without Supabase credentials therefore
 * fails closed instead of handing out an admin account.
 */
export const localBackendEnabled = import.meta.env.DEV || demoMode
