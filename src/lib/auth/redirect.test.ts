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

  // Regression: the header "Student Portal" link is /login?next=/portal, which
  // used to send admins to the student dashboard after signing in.
  it('does not send admins to the student portal via next=/portal', () => {
    expect(postAuthHome({ role: 'admin' }, '/portal')).toBe('/admin')
  })

  it('honours next for students and defaults to the portal', () => {
    expect(postAuthHome({ role: 'student' }, null)).toBe('/portal')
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
    expect(postAuthHome({ role: 'student' }, '//evil.example')).toBe('/portal')
    expect(postAuthHome(null, 'https://evil.example')).toBe('/portal')
  })
})
