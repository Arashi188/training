import { describe, expect, it } from 'vitest'
import { calcDiscount, canAccessCourse, computeGpa, computeTotal, generateApplicationRef, generateStudentId, letterAndPoints, nextStreak } from './logic'

describe('grade and GPA calculation', () => {
  it('computes total and letter/points (prospectus 4.0 scale: A≥80, B≥70, C≥60, D≥50)', () => {
    expect(computeTotal(28, 45)).toBe(73)
    expect(letterAndPoints(85)).toEqual({ letter: 'A', points: 4 })
    expect(letterAndPoints(73)).toEqual({ letter: 'B', points: 3 })
    expect(letterAndPoints(61)).toEqual({ letter: 'C', points: 2 })
    expect(letterAndPoints(52)).toEqual({ letter: 'D', points: 1 })
    expect(letterAndPoints(49)).toEqual({ letter: 'F', points: 0 })
    expect(letterAndPoints(20)).toEqual({ letter: 'F', points: 0 })
    expect(letterAndPoints(150)).toEqual({ letter: 'A', points: 4 }) // clamped to 100
    expect(letterAndPoints(-5)).toEqual({ letter: 'F', points: 0 }) // clamped to 0
  })
  it('computes GPA by weighted points/units', () => {
    expect(computeGpa([{ units: 3, points: 4 }, { units: 2, points: 3 }])).toBe(3.6)
    expect(computeGpa([])).toBe(0)
  })
})

describe('reference and student ID generation', () => {
  it('generates application ref format', () => {
    const ref = generateApplicationRef(2026, 'abc12')
    expect(ref).toBe('CCT-2026-ABC12')
    expect(generateApplicationRef(2026).startsWith('CCT-2026-')).toBe(true)
  })
  it('generates student ID format', () => {
    expect(generateStudentId(2026, 1)).toBe('CCT/2026/0001')
    expect(generateStudentId(2026, 42)).toBe('CCT/2026/0042')
  })
})

describe('access checks', () => {
  it('allows preview, blocks unauth, blocks paywall, allows owned/granted', () => {
    expect(canAccessCourse({ isPreview: true, purchased: false, enrolled: false, signedIn: false })).toEqual({ allowed: true })
    expect(canAccessCourse({ isPreview: false, purchased: false, enrolled: false, signedIn: false })).toEqual({ allowed: false, reason: 'auth' })
    expect(canAccessCourse({ isPreview: false, purchased: false, enrolled: false, signedIn: true })).toEqual({ allowed: false, reason: 'paywall' })
    expect(canAccessCourse({ isPreview: false, purchased: true, enrolled: false, signedIn: true })).toEqual({ allowed: true })
    expect(canAccessCourse({ isPreview: false, purchased: false, enrolled: true, signedIn: true })).toEqual({ allowed: true })
    expect(canAccessCourse({ isPreview: false, purchased: false, enrolled: false, adminGrant: true, signedIn: true })).toEqual({ allowed: true })
  })
})

describe('coupon calculation', () => {
  it('handles percent/flat/free and min cart', () => {
    expect(calcDiscount(10000, { kind: 'percent', value: 0.2 })).toBe(2000)
    expect(calcDiscount(10000, { kind: 'flat', value: 3000 })).toBe(3000)
    expect(calcDiscount(10000, { kind: 'free', value: 0 })).toBe(10000)
    expect(calcDiscount(1000, { kind: 'flat', value: 3000 })).toBe(1000)
    expect(calcDiscount(1000, { kind: 'percent', value: 0.5, min: 2000 })).toBe(0)
    expect(calcDiscount(5000, null)).toBe(0)
  })
})

describe('streak calculation', () => {
  it('counts consecutive active days ending today/yesterday', () => {
    const days = {
      '2026-11-08': { lessonsCompleted: 1, studySeconds: 0 },
      '2026-11-09': { lessonsCompleted: 0, studySeconds: 400 },
      '2026-11-10': { lessonsCompleted: 1, studySeconds: 100 },
    }
    expect(nextStreak(days, '2026-11-10')).toBe(3)
    expect(nextStreak(days, '2026-11-11')).toBe(3) // yesterday active
    expect(nextStreak({ '2026-11-01': { lessonsCompleted: 1, studySeconds: 0 } }, '2026-11-10')).toBe(0)
  })
})
