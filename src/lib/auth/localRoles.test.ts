import { beforeEach, describe, expect, it } from 'vitest'
import { ADMIN_EMAIL, STAFF_ROLES_KEY, localRoleFor, readLocalRoles, setLocalRole } from './localRoles'
import { storage } from '../storage'

beforeEach(() => storage.remove(STAFF_ROLES_KEY))

describe('local staff roles', () => {
  it('defaults unknown or missing emails to student', () => {
    expect(localRoleFor('nobody@example.test')).toBe('student')
    expect(localRoleFor(undefined)).toBe('student')
    expect(localRoleFor('')).toBe('student')
  })

  it('keeps the seeded admin account locked to the legacy admin flag', () => {
    setLocalRole(ADMIN_EMAIL, 'student')
    expect(localRoleFor(ADMIN_EMAIL)).toBe('admin')
    expect(readLocalRoles()[ADMIN_EMAIL]).toBeUndefined()
  })

  it('assigns and revokes roles by email, case-insensitively', () => {
    setLocalRole('Lecturer@Example.TEST', 'lecturer')
    expect(localRoleFor('lecturer@example.test')).toBe('lecturer')
    expect(readLocalRoles()['lecturer@example.test']).toBe('lecturer')

    setLocalRole('lecturer@example.test', 'student')
    expect(localRoleFor('lecturer@example.test')).toBe('student')
    expect(readLocalRoles()['lecturer@example.test']).toBeUndefined()
  })
})
