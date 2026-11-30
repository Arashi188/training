import { describe, expect, it } from 'vitest'
import { postAuthHome } from './redirect'

describe('post-auth redirect', () => {
  it('sends admins to the admin panel', () => {
    expect(postAuthHome({ role: 'admin' }, null)).toBe('/admin')
    expect(postAuthHome({ role: 'admin' }, undefined)).toBe('/admin')
  })

  it('keeps an explicit admin route (e.g. /login?next=%2Fadmin)', () => {
    expect(postAuthHome({ role: 'admin' }, '/admin')).toBe('/admin')
    expect(postAuthHome({ role: 'admin' }, '/admin/applications')).toBe('/admin/applications')
  })

  it('does not send admins to a learner dashboard path via next=/portal', () => {
    expect(postAuthHome({ role: 'admin' }, '/portal')).toBe('/admin')
  })

  it('honours next for students and defaults to courses', () => {
    expect(postAuthHome({ role: 'student' }, null)).toBe('/courses')
    expect(postAuthHome({ role: 'student' }, '/courses?checkout=1')).toBe('/courses?checkout=1')
    expect(postAuthHome(null, '/learn/foundations-of-biblical-interpretation/l1')).toBe(
      '/learn/foundations-of-biblical-interpretation/l1',
    )
  })

  it('lets AdminRoute handle a student asking for /admin (no redirect loop)', () => {
    expect(postAuthHome({ role: 'student' }, '/admin')).toBe('/admin')
  })

  it('ignores non-site next values', () => {
    expect(postAuthHome({ role: 'admin' }, 'https://evil.example')).toBe('/admin')
    expect(postAuthHome({ role: 'student' }, '//evil.example')).toBe('/courses')
    expect(postAuthHome(null, 'https://evil.example')).toBe('/courses')
  })
})
