import { beforeEach, describe, expect, it } from 'vitest'
import { findPrevious, previousInScope, recordVisit, resetNavTrail, truncateToIndex } from './navBack'

/** Simulates what BackButton.goBack does before navigating. */
function pressBack(scope: 'site' | 'admin', current: string): string | null {
  const target = findPrevious(scope, current)
  if (!target) return null
  truncateToIndex(target.index)
  return target.path
}

describe('navBack trail', () => {
  beforeEach(() => resetNavTrail())

  it('has no previous page on a freshly opened route', () => {
    recordVisit('/courses')
    expect(previousInScope('site', '/courses')).toBeNull()
  })

  it('returns the previously visited site page', () => {
    recordVisit('/courses')
    recordVisit('/courses/foundations')
    expect(previousInScope('site', '/courses/foundations')).toBe('/courses')
  })

  it('never sends the site header into the admin panel', () => {
    recordVisit('/admin')
    recordVisit('/admin/courses')
    recordVisit('/')
    expect(previousInScope('site', '/')).toBeNull()
  })

  it('never sends the admin back control out to the public site', () => {
    // Public site -> admin dashboard: no earlier page inside the admin
    // scope, so there is nowhere to go back to (the public homepage is
    // out of scope and must never be the destination).
    recordVisit('/')
    recordVisit('/admin')
    expect(previousInScope('admin', '/admin')).toBeNull()

    // Deeper in the panel, Back stays inside the admin scope.
    recordVisit('/admin/courses')
    expect(previousInScope('admin', '/admin/courses')).toBe('/admin')
  })

  it('from the dashboard root Back goes to the admin page just left, not the public site', () => {
    recordVisit('/')
    recordVisit('/admin')
    recordVisit('/admin/courses')
    // Breadcrumb back to the dashboard root (a forward link, not a Back click).
    recordVisit('/admin', 'breadcrumb')
    expect(previousInScope('admin', '/admin')).toBe('/admin/courses')
    // Pressing Back from there keeps shrinking the trail inside the admin
    // scope and never lands on the public homepage.
    expect(pressBack('admin', '/admin')).toBe('/admin/courses')
    recordVisit('/admin/courses', 'after-back')
    expect(pressBack('admin', '/admin/courses')).toBe('/admin')
    recordVisit('/admin', 'after-back-2')
    expect(previousInScope('admin', '/admin')).toBeNull()
  })

  it('keeps an admin page reached from the public site inside the admin panel', () => {
    recordVisit('/')
    recordVisit('/admin/courses')
    expect(previousInScope('admin', '/admin/courses')).toBeNull()
  })

  it('does not bounce back onto the page a Back click just left', () => {
    recordVisit('/')
    recordVisit('/admin')
    recordVisit('/admin/courses')
    // Back click: /admin/courses -> /admin (trail is truncated first).
    expect(pressBack('admin', '/admin/courses')).toBe('/admin')
    recordVisit('/admin', 'key-after-back')
    // Pressing Back again must not return to /admin/courses.
    expect(previousInScope('admin', '/admin')).toBeNull()
  })

  it('moves the cursor on a known history key (browser back/forward)', () => {
    recordVisit('/courses', 'k1')
    recordVisit('/community', 'k2')
    recordVisit('/verify', 'k3')
    // Browser back to /community reuses k2: no new entry, cursor moves.
    recordVisit('/community', 'k2')
    expect(previousInScope('site', '/community')).toBe('/courses')
    // Browser forward to /verify reuses k3.
    recordVisit('/verify', 'k3')
    expect(previousInScope('site', '/verify')).toBe('/community')
  })

  it('ignores consecutive duplicate entries without keys', () => {
    recordVisit('/community')
    recordVisit('/community')
    recordVisit('/verify')
    expect(previousInScope('site', '/verify')).toBe('/community')
  })

  it('stays inside the admin scope across a chain of admin pages', () => {
    recordVisit('/')
    recordVisit('/admin')
    recordVisit('/admin/courses')
    recordVisit('/admin/certificates')
    expect(pressBack('admin', '/admin/certificates')).toBe('/admin/courses')
    recordVisit('/admin/courses', 'after-back-1')
    expect(pressBack('admin', '/admin/courses')).toBe('/admin')
    recordVisit('/admin', 'after-back-2')
    expect(previousInScope('admin', '/admin')).toBeNull()
  })
})
