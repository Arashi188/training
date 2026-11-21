import { describe, expect, it } from 'vitest'
import {
  can,
  canDo,
  isStaff,
  moduleForPath,
  normalizeRole,
  visibleModules,
} from './roles'

describe('normalizeRole', () => {
  it('maps the local backend admin flag to super_admin', () => {
    expect(normalizeRole('admin')).toBe('super_admin')
  })

  it('passes through the six staff roles', () => {
    for (const r of ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor']) {
      expect(normalizeRole(r)).toBe(r)
    }
  })

  it('defaults unknown or missing roles to student', () => {
    expect(normalizeRole('student')).toBe('student')
    expect(normalizeRole(undefined)).toBe('student')
    expect(normalizeRole(null)).toBe('student')
    expect(normalizeRole('root')).toBe('student')
  })
})

describe('isStaff', () => {
  it('treats admin/super_admin and every staff role as staff', () => {
    expect(isStaff('admin')).toBe(true)
    expect(isStaff('finance')).toBe(true)
    expect(isStaff('student')).toBe(false)
    expect(isStaff('nope')).toBe(false)
  })
})

describe('moduleForPath', () => {
  it('maps the dashboard home to overview', () => {
    expect(moduleForPath('/admin')).toBe('overview')
    expect(moduleForPath('/admin/')).toBe('overview')
  })

  it('maps each module path', () => {
    expect(moduleForPath('/admin/applications')).toBe('applications')
    expect(moduleForPath('/admin/applications/xyz')).toBe('applications')
    expect(moduleForPath('/admin/students')).toBe('students')
    expect(moduleForPath('/admin/academics')).toBe('academics')
    expect(moduleForPath('/admin/grades')).toBe('grades')
    expect(moduleForPath('/admin/attendance')).toBe('attendance')
    expect(moduleForPath('/admin/requests')).toBe('requests')
    expect(moduleForPath('/admin/orders')).toBe('finance')
    expect(moduleForPath('/admin/finance')).toBe('finance')
    expect(moduleForPath('/admin/content')).toBe('announcements')
    expect(moduleForPath('/admin/courses')).toBe('courses')
    expect(moduleForPath('/admin/inbox')).toBe('inbox')
    expect(moduleForPath('/admin/settings')).toBe('settings')
    expect(moduleForPath('/admin/audit')).toBe('audit')
  })

  it('falls back to overview for unknown admin paths', () => {
    expect(moduleForPath('/admin/whatever')).toBe('overview')
  })
})

describe('can', () => {
  it('gives every staff role the overview', () => {
    for (const r of ['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor']) {
      expect(can(r, 'overview')).toBe(true)
    }
    expect(can('student', 'overview')).toBe(false)
    expect(can(undefined, 'overview')).toBe(false)
  })

  it('scopes applications to super_admin + admissions', () => {
    expect(can('super_admin', 'applications')).toBe(true)
    expect(can('admissions', 'applications')).toBe(true)
    expect(can('registrar', 'applications')).toBe(false)
    expect(can('finance', 'applications')).toBe(false)
    expect(can('content_editor', 'applications')).toBe(false)
    expect(can('lecturer', 'applications')).toBe(false)
  })

  it('scopes money to super_admin + finance', () => {
    expect(can('finance', 'finance')).toBe(true)
    expect(can('super_admin', 'finance')).toBe(true)
    expect(can('registrar', 'finance')).toBe(false)
    expect(can('admissions', 'finance')).toBe(false)
  })

  it('scopes the audit log to super_admin only', () => {
    for (const r of ['admissions', 'registrar', 'lecturer', 'finance', 'content_editor']) {
      expect(can(r, 'audit')).toBe(false)
    }
    expect(can('super_admin', 'audit')).toBe(true)
    expect(can('admin', 'audit')).toBe(true) // legacy local flag
  })

  it('lets lecturers see academics/grades/attendance/requests', () => {
    expect(can('lecturer', 'academics')).toBe(true)
    expect(can('lecturer', 'grades')).toBe(true)
    expect(can('lecturer', 'attendance')).toBe(true)
    expect(can('lecturer', 'requests')).toBe(true)
    expect(can('lecturer', 'students')).toBe(false)
  })

  it('treats the legacy admin string as super_admin everywhere', () => {
    expect(can('admin', 'finance')).toBe(true)
    expect(can('admin', 'settings')).toBe(true)
    expect(can('admin', 'students')).toBe(true)
  })
})

describe('canDo (capabilities)', () => {
  it('restricts role assignment to super_admin', () => {
    expect(canDo('super_admin', 'canAssignRoles')).toBe(true)
    expect(canDo('admin', 'canAssignRoles')).toBe(true)
    expect(canDo('registrar', 'canAssignRoles')).toBe(false)
    expect(canDo('admissions', 'canAssignRoles')).toBe(false)
    expect(canDo('student', 'canAssignRoles')).toBe(false)
  })

  it('restricts grade publishing to super_admin + registrar', () => {
    expect(canDo('registrar', 'canPublishGrades')).toBe(true)
    expect(canDo('super_admin', 'canPublishGrades')).toBe(true)
    expect(canDo('lecturer', 'canPublishGrades')).toBe(false)
  })

  it('restricts request decisions to super_admin + registrar', () => {
    expect(canDo('registrar', 'canDecideRequests')).toBe(true)
    expect(canDo('lecturer', 'canDecideRequests')).toBe(false)
    expect(canDo('finance', 'canDecideRequests')).toBe(false)
  })

  it('restricts money management to super_admin + finance', () => {
    expect(canDo('finance', 'canManageMoney')).toBe(true)
    expect(canDo('super_admin', 'canManageMoney')).toBe(true)
    expect(canDo('admissions', 'canManageMoney')).toBe(false)
  })

  it('restricts admitting to super_admin + admissions', () => {
    expect(canDo('admissions', 'canAdmit')).toBe(true)
    expect(canDo('registrar', 'canAdmit')).toBe(false)
  })

  it('restricts content writes to super_admin + content_editor', () => {
    expect(canDo('content_editor', 'canWriteContent')).toBe(true)
    expect(canDo('admissions', 'canWriteContent')).toBe(false)
    expect(canDo('content_editor', 'canEditSettings')).toBe(true)
    expect(canDo('finance', 'canEditSettings')).toBe(false)
  })
})

describe('visibleModules', () => {
  it('returns all admin modules for super_admin', () => {
    expect(visibleModules('super_admin')).toHaveLength(14)
    expect(visibleModules('admin')).toHaveLength(14)
  })

  it('returns only finance + overview + announcements for finance', () => {
    const mods = visibleModules('finance')
    expect(mods.sort()).toEqual(['announcements', 'finance', 'overview'].sort())
  })

  it('returns nothing for students', () => {
    expect(visibleModules('student')).toEqual([])
    expect(visibleModules(undefined)).toEqual([])
  })

  it('gives content_editor overview, announcements, courses, inbox, settings', () => {
    const mods = visibleModules('content_editor')
    expect(mods.sort()).toEqual(['announcements', 'courses', 'inbox', 'overview', 'settings'].sort())
  })

  it('gives admissions overview, applications, students, announcements, inbox', () => {
    const mods = visibleModules('admissions')
    expect(mods.sort()).toEqual(
      ['announcements', 'applications', 'inbox', 'overview', 'students'].sort(),
    )
  })

  it('gives registrar overview, students, academics, grades, attendance, requests', () => {
    const mods = visibleModules('registrar')
    expect(mods.sort()).toEqual(
      ['academics', 'attendance', 'grades', 'overview', 'requests', 'students'].sort(),
    )
  })

  it('gives lecturer overview, academics, grades, attendance, requests', () => {
    const mods = visibleModules('lecturer')
    expect(mods.sort()).toEqual(
      ['academics', 'attendance', 'grades', 'overview', 'requests'].sort(),
    )
  })
})
