import { describe, expect, it } from 'vitest'
import { crumbFor, searchNav, visibleItems, visibleNav } from './nav'

describe('visibleNav', () => {
  it('shows the overview to every staff role', () => {
    for (const r of ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor', 'admin']) {
      expect(visibleItems(r).map((i) => i.path)).toContain('/admin')
    }
  })

  it('has exactly the five studio views for a super admin', () => {
    expect(visibleItems('super_admin').map((i) => i.path)).toEqual([
      '/admin', '/admin/courses', '/admin/learners', '/admin/certificates', '/admin/orders',
    ])
  })

  it('gives admissions learners and certificates but no course or finance views', () => {
    const paths = visibleItems('admissions').map((i) => i.path)
    expect(paths).toContain('/admin/learners')
    expect(paths).toContain('/admin/certificates')
    expect(paths).not.toContain('/admin/courses')
    expect(paths).not.toContain('/admin/orders')
  })

  it('gives finance only the overview and orders/ledger view', () => {
    const paths = visibleItems('finance').map((i) => i.path)
    expect(paths).toEqual(['/admin', '/admin/orders'])
  })

  it('gives a content editor the overview and course studio only', () => {
    const paths = visibleItems('content_editor').map((i) => i.path)
    expect(paths).toEqual(['/admin', '/admin/courses'])
  })

  it('hides everything from students and treats the legacy admin flag as super admin', () => {
    expect(visibleNav('student')).toEqual([])
    expect(visibleNav(undefined)).toEqual([])
    expect(visibleItems('admin').map((i) => i.path)).toEqual(visibleItems('super_admin').map((i) => i.path))
  })
})

describe('crumbFor', () => {
  it('returns the studio group and label for canonical paths', () => {
    expect(crumbFor('/admin')).toEqual({ group: 'Studio', label: 'Overview' })
    expect(crumbFor('/admin/courses')).toEqual({ group: 'Studio', label: 'Course studio' })
    expect(crumbFor('/admin/learners')).toEqual({ group: 'Studio', label: 'Learners' })
  })

  it('aliases the ledger path to the orders view', () => {
    expect(crumbFor('/admin/ledger')).toEqual({ group: 'Studio', label: 'Orders & ledger' })
  })

  it('falls back to the module name for unknown admin paths', () => {
    expect(crumbFor('/admin/not-a-page')).toEqual({ group: 'Admin', label: 'Overview' })
  })
})

describe('searchNav', () => {
  it('only returns views the role can open', () => {
    expect(searchNav('finance', 'settings')).toEqual([])
    expect(searchNav('super_admin', 'course').map((i) => i.path)).toContain('/admin/courses')
    expect(searchNav('lecturer', 'audit')).toEqual([])
  })

  it('returns nothing for blank queries', () => {
    expect(searchNav('super_admin', '   ')).toEqual([])
  })
})
