import { describe, expect, it, vi } from 'vitest'

// A slow bootstrap getSession must not clobber a login that completed while it
// was in flight — otherwise ProtectedRoute redirects the user back to /login.
vi.mock('../lib/auth/AuthService', () => ({
  auth: {
    getSession: vi.fn(() => new Promise((resolve) => setTimeout(() => resolve({ user: null }), 20))),
    signOut: vi.fn(async () => undefined),
    signIn: vi.fn(async () => ({ ok: false })),
  },
  ensureDemoAccount: vi.fn(async () => null),
}))
vi.mock('../lib/auth/seedDemo', () => ({ ensureDemoAccount: vi.fn(async () => null) }))

import { useLmsStore, type SessionUser } from './useLmsStore'

const freshUser: SessionUser = {
  id: 'fresh-user',
  name: 'Fresh User',
  email: 'fresh@example.test',
  avatarColor: '#0b2a4a',
  createdAt: '2026-11-27T00:00:00.000Z',
  role: 'student',
}

describe('session bootstrap', () => {
  it('keeps a session established while initSession is still resolving', async () => {
    const bootstrap = useLmsStore.getState().initSession()
    useLmsStore.getState().refreshAfterAuth(freshUser)
    await bootstrap

    const state = useLmsStore.getState().session
    expect(state.user?.id).toBe('fresh-user')
    expect(state.loading).toBe(false)
  })
})
