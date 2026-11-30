import { describe, expect, it } from 'vitest'
import { crumbFor, visibleItems } from './nav'

describe('admin nav', () => {
  it('all staff roles see the single admin dashboard', () => {
    for (const role of ['super_admin', 'content_editor', 'registrar', 'admissions', 'finance', 'lecturer']) {
      expect(visibleItems(role).map(i => i.path)).toEqual(['/admin'])
    }
  })

  it('crumb resolves dashboard path', () => {
    expect(crumbFor('/admin')).toEqual({ group: 'Admin', label: 'Dashboard' })
  })

  it('crumb falls back cleanly for legacy path', () => {
    expect(crumbFor('/admin/finance')).toEqual({ group: 'Admin', label: 'Finance' })
  })
})
