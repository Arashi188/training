import { describe, expect, it } from 'vitest'
import { crumbFor, visibleItems } from './nav'

describe('admin workspace nav', () => {
  it('super admin sees all publisher studio views', () => {
    expect(visibleItems('super_admin').map(i => i.path)).toEqual([
      '/admin', '/admin/courses', '/admin/learners', '/admin/certificates',
    ])
  })

  it('content editor sees overview and courses', () => {
    expect(visibleItems('content_editor').map(i => i.path)).toEqual(['/admin', '/admin/courses'])
  })

  it('registrar sees overview, learners, and certificates', () => {
    expect(visibleItems('registrar').map(i => i.path)).toEqual(['/admin', '/admin/learners', '/admin/certificates'])
  })

  it('roles without inspector capabilities see overview only', () => {
    for (const role of ['admissions', 'finance', 'lecturer']) {
      expect(visibleItems(role).map(i => i.path)).toEqual(['/admin'])
    }
  })

  it('crumb falls back cleanly for legacy path', () => {
    expect(crumbFor('/admin/finance')).toEqual({ group: 'Admin', label: 'Finance' })
  })
})
