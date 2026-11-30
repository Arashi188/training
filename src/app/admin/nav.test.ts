import { describe, expect, it } from 'vitest'
import { crumbFor, visibleItems } from './nav'

describe('admin studio nav', () => {
  it('super admin sees the four studio views', () => {
    const paths = visibleItems('super_admin').map(i => i.path)
    expect(paths).toEqual([
      '/admin', '/admin/courses', '/admin/learners', '/admin/certificates',
    ])
  })

  it('content editor sees only overview and course studio', () => {
    const paths = visibleItems('content_editor').map(i => i.path)
    expect(paths).toEqual(['/admin', '/admin/courses'])
  })

  it('finance role has no studio views in this commercial-free scope', () => {
    const paths = visibleItems('finance').map(i => i.path)
    expect(paths).toEqual(['/admin'])
  })

  it('admissions cannot see certificate inspector', () => {
    const paths = visibleItems('admissions').map(i => i.path)
    expect(paths).not.toContain('/admin/certificates')
    expect(paths).not.toContain('/admin/learners')
  })

  it('crumb falls back cleanly for legacy path', () => {
    expect(crumbFor('/admin/finance')).toEqual({ group: 'Admin', label: 'Finance' })
  })
})