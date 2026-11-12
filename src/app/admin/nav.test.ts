import { describe, expect, it } from 'vitest'
import { crumbFor, searchNav, visibleItems, visibleNav } from './nav'

describe('visibleNav', () => {
  it('shows the dashboard to every staff role', () => {
    for (const r of ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor', 'admin']) {
      expect(visibleItems(r).map((i) => i.path)).toContain('/admin')
    }
  })

  it('gives admissions only its own modules', () => {
    const paths = visibleItems('admissions').map((i) => i.path)
    expect(paths).toContain('/admin/applications')
    expect(paths).toContain('/admin/students')
    expect(paths).not.toContain('/admin/audit')
    expect(paths).not.toContain('/admin/staff')
    expect(paths).not.toContain('/admin/orders')
  })

  it('keeps the staff page for super admins only (capability gate)', () => {
    const editor = visibleItems('content_editor').map((i) => i.path)
    expect(editor).toContain('/admin/settings')
    expect(editor).not.toContain('/admin/staff')
    expect(visibleItems('super_admin').map((i) => i.path)).toContain('/admin/staff')
    expect(visibleItems('registrar').map((i) => i.path)).not.toContain('/admin/staff')
  })

  it('hides everything from students and treats the legacy admin flag as super admin', () => {
    expect(visibleNav('student')).toEqual([])
    expect(visibleNav(undefined)).toEqual([])
    expect(visibleItems('admin').map((i) => i.path)).toContain('/admin/staff')
    expect(visibleItems('admin').map((i) => i.path)).toContain('/admin/audit')
  })
})

describe('crumbFor', () => {
  it('returns the group and label for known paths', () => {
    expect(crumbFor('/admin')).toEqual({ group: 'Overview', label: 'Dashboard' })
    expect(crumbFor('/admin/staff')).toEqual({ group: 'Administration', label: 'Staff & roles' })
    expect(crumbFor('/admin/applications')).toEqual({ group: 'Admissions', label: 'Applications' })
  })

  it('falls back to the module name for unknown admin paths', () => {
    expect(crumbFor('/admin/not-a-page')).toEqual({ group: 'Admin', label: 'Overview' })
  })
})

describe('searchNav', () => {
  it('only returns modules the role can open', () => {
    expect(searchNav('finance', 'settings')).toEqual([])
    expect(searchNav('super_admin', 'settings').map((i) => i.path)).toContain('/admin/settings')
    expect(searchNav('lecturer', 'audit')).toEqual([])
  })

  it('returns nothing for blank queries', () => {
    expect(searchNav('super_admin', '   ')).toEqual([])
  })
})
