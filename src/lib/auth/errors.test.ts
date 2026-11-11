import { describe, expect, it } from 'vitest'
import { authErrorMessages, isDuplicateEmailError, mapAuthError } from './errors'

describe('mapAuthError', () => {
  it('maps wrong credentials', () => {
    expect(mapAuthError({ message: 'Invalid login credentials' }, 'signin')).toBe(authErrorMessages.WRONG)
    expect(mapAuthError({ message: 'wrong password' })).toBe(authErrorMessages.WRONG)
  })
  it('maps duplicate email and detects it', () => {
    const err = { message: 'User already registered' }
    expect(isDuplicateEmailError(err)).toBe(true)
    expect(mapAuthError(err)).toBe(authErrorMessages.DUPLICATE)
  })
  it('maps weak/short password', () => {
    expect(mapAuthError({ message: 'Password should be at least 8 characters' })).toBe(authErrorMessages.WEAK)
  })
  it('maps rate limit', () => {
    expect(mapAuthError({ message: 'Too many requests', status: 429 })).toBe(authErrorMessages.RATE)
  })
  it('maps network failure', () => {
    expect(mapAuthError(new TypeError('Failed to fetch'))).toBe(authErrorMessages.NETWORK)
  })
  it('maps not confirmed and hides details', () => {
    expect(mapAuthError({ message: 'Email not confirmed' })).toBe(authErrorMessages.NOT_ACTIVE)
  })
  it('falls back to generic and never leaks provider text', () => {
    const msg = mapAuthError({ message: 'Supabase internal: something odd' })
    expect(msg).toBe(authErrorMessages.GENERIC)
    expect(msg.toLowerCase()).not.toContain('supabase')
  })
})
