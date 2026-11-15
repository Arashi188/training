import { describe, expect, it } from 'vitest'
import {
  REQUEST_TYPES, addBusinessDays, canDecide, daysLeft, dueAt, filingDeadline, isOverdue,
  maxExtensionWeeks, requestLabel, statusLabel,
} from './requests'

describe('request types (prospectus forms)', () => {
  it('covers add/drop, excused absence, appeal, extension and transcript', () => {
    expect(REQUEST_TYPES.map((t) => t.id)).toEqual([
      'add_drop', 'excused_absence', 'appeal', 'extension', 'transcript',
    ])
    expect(requestLabel('appeal')).toBe('Grade appeal')
    expect(requestLabel('nope')).toBe('nope') // safe fallback: raw value, no crash
    expect(statusLabel('under_review')).toBe('Under Review')
  })

  it('sets the decision windows from the prospectus', () => {
    const byId = Object.fromEntries(REQUEST_TYPES.map((t) => [t.id, t]))
    expect(byId.appeal.businessDays).toBe(15)   // Dean decision (§3.15)
    expect(byId.appeal.filingDays).toBe(30)     // file within 30 days of posting
    expect(byId.extension.businessDays).toBe(10) // Dean decision (§3.15)
    expect(byId.transcript.businessDays).toBe(7)  // 5–7 business days (§3.15)
    expect(byId.add_drop.filingDays).toBe(7)      // first 7 days (§3.8)
  })
})

describe('business-day deadlines', () => {
  it('skips weekends', () => {
    // Friday 2026-01-02 + 1 business day = Monday 2026-01-05
    expect(addBusinessDays('2026-01-02T09:00:00.000Z', 1).startsWith('2026-01-05')).toBe(true)
    // + 5 business days from Friday = Friday next week
    expect(addBusinessDays('2026-01-02T09:00:00.000Z', 5).startsWith('2026-01-09')).toBe(true)
    expect(addBusinessDays('2026-01-02T09:00:00.000Z', 0).startsWith('2026-01-02')).toBe(true)
  })

  it('derives due dates per request type', () => {
    const submitted = '2026-01-05T09:00:00.000Z' // Monday
    expect(dueAt('transcript', submitted).slice(0, 10)).toBe('2026-01-14') // 7 business days
    expect(dueAt('appeal', submitted).slice(0, 10)).toBe('2026-01-26')     // 15 business days
  })
})

describe('overdue detection', () => {
  const base = { type: 'appeal', submittedAt: '2026-01-05T09:00:00.000Z' }

  it('marks open requests past their due date', () => {
    expect(isOverdue({ ...base, status: 'submitted' }, new Date('2026-01-20T09:00:00Z'))).toBe(false)
    expect(isOverdue({ ...base, status: 'submitted' }, new Date('2026-02-01T09:00:00Z'))).toBe(true)
    expect(isOverdue({ ...base, status: 'under_review' }, new Date('2026-02-01T09:00:00Z'))).toBe(true)
  })

  it('never flags decided or withdrawn requests', () => {
    const now = new Date('2026-06-01T09:00:00Z')
    expect(isOverdue({ ...base, status: 'approved' }, now)).toBe(false)
    expect(isOverdue({ ...base, status: 'denied' }, now)).toBe(false)
    expect(isOverdue({ ...base, status: 'withdrawn' }, now)).toBe(false)
  })

  it('counts days left (negative when overdue)', () => {
    expect(daysLeft(base, new Date('2026-01-05T09:00:00Z'))).toBeGreaterThan(0)
    expect(daysLeft(base, new Date('2026-03-01T09:00:00Z'))).toBeLessThan(0)
  })
})

describe('filing windows and extension caps', () => {
  it('gives appeals 30 days from grade posting and adds 7 days from semester start', () => {
    expect(filingDeadline('appeal', '2026-01-15T00:00:00Z')?.slice(0, 10)).toBe('2026-02-14')
    expect(filingDeadline('add_drop', '2026-09-01T00:00:00Z')?.slice(0, 10)).toBe('2026-09-08')
    expect(filingDeadline('transcript', '2026-01-15T00:00:00Z')).toBeNull()
  })

  it('caps extensions at 4 weeks undergraduate and 8 weeks graduate', () => {
    expect(maxExtensionWeeks('Bachelor')).toBe(4)
    expect(maxExtensionWeeks('Certificate')).toBe(4)
    expect(maxExtensionWeeks('Master')).toBe(8)
    expect(maxExtensionWeeks('Doctoral')).toBe(8)
    expect(maxExtensionWeeks('')).toBe(4)
  })

  it('restricts decisions to registrar/super admin', () => {
    expect(canDecide('registrar')).toBe(true)
    expect(canDecide('super_admin')).toBe(true)
    expect(canDecide('admin')).toBe(true) // legacy local flag
    expect(canDecide('lecturer')).toBe(false)
    expect(canDecide('finance')).toBe(false)
    expect(canDecide(null)).toBe(false)
  })
})
