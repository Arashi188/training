import { describe, expect, it } from 'vitest'
import {
  DEGREE_CLASSES,
  REGISTRATION_WINDOWS,
  applyLetterPenalty,
  attendancePenalty,
  canAddCourse,
  checkCreditLoad,
  courseLoad,
  daysLeftInWindow,
  degreeClass,
  dropRefund,
  evaluateStudentFlags,
  gpaOf,
  incompleteDeadline,
  incompleteOverdue,
  isCreditBearing,
  letterFor,
  pointsFor,
  qualityPoints,
  registrationWindow,
  resolveIncomplete,
  retakeAllowed,
  retakeTreatment,
  unexcusedAbsences,
} from './academics'

describe('§3.12 grading scale', () => {
  it('maps totals to letters with no E', () => {
    expect(letterFor(100)).toBe('A')
    expect(letterFor(80)).toBe('A')
    expect(letterFor(79)).toBe('B')
    expect(letterFor(70)).toBe('B')
    expect(letterFor(69)).toBe('C')
    expect(letterFor(60)).toBe('C')
    expect(letterFor(59)).toBe('D')
    expect(letterFor(50)).toBe('D')
    expect(letterFor(49)).toBe('F')
    expect(letterFor(0)).toBe('F')
  })

  it('gives W, I and AU zero points', () => {
    expect(pointsFor('W')).toBe(0)
    expect(pointsFor('I')).toBe(0)
    expect(pointsFor('AU')).toBe(0)
    expect(pointsFor('a')).toBe(4)
    expect(isCreditBearing('D')).toBe(true)
    expect(isCreditBearing('W')).toBe(false)
  })

  it('converts an overdue Incomplete to F after 30 days', () => {
    const end = '2026-06-30T00:00:00.000Z'
    const deadline = incompleteDeadline(end)
    expect(deadline.startsWith('2026-07-30')).toBe(true)
    expect(resolveIncomplete('I', deadline, new Date('2026-07-15T00:00:00Z'))).toBe('I')
    expect(resolveIncomplete('I', deadline, new Date('2026-08-15T00:00:00Z'))).toBe('F')
    expect(resolveIncomplete('B', deadline, new Date('2026-08-15T00:00:00Z'))).toBe('B')
    expect(incompleteOverdue(deadline, new Date('2026-08-15T00:00:00Z'))).toBe(true)
    expect(incompleteOverdue(deadline, new Date('2026-07-01T00:00:00Z'))).toBe(false)
  })
})

describe('§3.12 GPA and class of degree', () => {
  it('reproduces the prospectus worked example (3.0)', () => {
    const gpa = gpaOf([
      { units: 3, letter: 'A' },
      { units: 3, letter: 'B' },
      { units: 3, letter: 'C' },
    ])
    expect(gpa).toBe(3)
    expect(qualityPoints({ units: 3, letter: 'A' })).toBe(12)
  })

  it('ignores W/AU credit hours and excluded retakes', () => {
    const gpa = gpaOf([
      { units: 3, letter: 'A' },
      { units: 3, letter: 'W' },
      { units: 3, letter: 'AU' },
      { units: 3, letter: 'F', exclude: true },
    ])
    expect(gpa).toBe(4)
    expect(gpaOf([])).toBe(0)
  })

  it('classifies a bachelor CGPA per §3.12', () => {
    expect(degreeClass(3.7).label).toBe('First Class Honours')
    expect(degreeClass(3.2).label).toBe('Second Class Honours (Upper Division)')
    expect(degreeClass(2.75).label).toBe('Second Class Honours (Lower Division)')
    expect(degreeClass(2.2).label).toBe('Third Class Honours')
    expect(degreeClass(1.7).label).toBe('Pass')
    expect(degreeClass(1.2).label).toBe('Fail (no degree)')
    expect(DEGREE_CLASSES).toHaveLength(6)
  })
})

describe('§3.14 retakes', () => {
  it('keeps both attempts after an F and excludes the new grade after a pass', () => {
    expect(retakeTreatment('F')).toBe('both')
    expect(retakeTreatment('D')).toBe('original_only')
    expect(retakeTreatment('C')).toBe('original_only')
    expect(retakeTreatment('W')).toBe('new_only')
    expect(retakeAllowed(1)).toBe(true)
    expect(retakeAllowed(2)).toBe(false)
  })
})

describe('§3.16 / §3.17 flags (advisory only)', () => {
  it('flags probation for a low CGPA or two F grades', () => {
    const low = evaluateStudentFlags({ level: 'undergraduate', cgpa: 1.8, semesterFails: 0 })
    expect(low.probation).toBe(true)
    expect(low.probationThreshold).toBe(2)
    expect(low.probationReasons[0]).toContain('below the 2.0')

    const fails = evaluateStudentFlags({ level: 'undergraduate', cgpa: 3.1, semesterFails: 2 })
    expect(fails.probation).toBe(true)
    expect(fails.probationReasons[0]).toContain('2 "F" grades')

    const grad = evaluateStudentFlags({ level: 'graduate', cgpa: 2.4, semesterFails: 0 })
    expect(grad.probationThreshold).toBe(2.5)
  })

  it('flags dismissal triggers', () => {
    const twice = evaluateStudentFlags({ level: 'undergraduate', cgpa: 3.4, semesterFails: 1, failedCourseTwice: true })
    expect(twice.dismissal).toBe(true)
    expect(twice.dismissalReasons[0]).toContain('failed twice')

    const streak = evaluateStudentFlags({ level: 'undergraduate', cgpa: 1.4, semesterFails: 1, probationSemesters: 2 })
    expect(streak.dismissal).toBe(true)
    expect(streak.graduationReady).toBe(false)
  })

  it('reports graduation readiness against §3.17 minimums', () => {
    const ready = evaluateStudentFlags({
      level: 'undergraduate', cgpa: 2.9, semesterFails: 0,
      completedCredits: 74, requiredCredits: 74,
    })
    expect(ready.graduationReady).toBe(true)
    expect(ready.graduationMinCgpa).toBe(1.5)
    expect(ready.classOfDegree?.label).toBe('Second Class Honours (Lower Division)')

    const blocked = evaluateStudentFlags({
      level: 'undergraduate', cgpa: 2.9, semesterFails: 0,
      completedCredits: 60, requiredCredits: 74, financialHold: true,
    })
    expect(blocked.graduationReady).toBe(false)
    expect(blocked.graduationBlockers).toHaveLength(2)
    expect(blocked.graduationBlockers[1]).toContain('hold')

    const gradStudent = evaluateStudentFlags({ level: 'graduate', cgpa: 3.3, semesterFails: 0, completedCredits: 60, requiredCredits: 60 })
    expect(gradStudent.classOfDegree).toBeNull()
    expect(gradStudent.graduationReady).toBe(true)
  })
})

describe('§3.7 attendance penalties', () => {
  it('counts absent as 1 and late as 0.5, ignoring excused', () => {
    expect(unexcusedAbsences([
      { status: 'absent' }, { status: 'late' }, { status: 'excused' }, { status: 'present' },
    ])).toBe(1.5)
    expect(unexcusedAbsences([{ status: 'late' }, { status: 'late' }])).toBe(1)
    expect(unexcusedAbsences([])).toBe(0)
  })

  it('drops one letter for 1–2 absences and fails at 3', () => {
    const one = attendancePenalty(2)
    expect(one.dropOneLetter).toBe(true)
    expect(one.fail).toBe(false)
    expect(applyLetterPenalty('A', one)).toBe('B')
    expect(applyLetterPenalty('D', one)).toBe('F')

    const three = attendancePenalty(3)
    expect(three.fail).toBe(true)
    expect(three.referral).toBe(false)
    expect(applyLetterPenalty('A', three)).toBe('A') // fail is handled by the F, not a drop

    const chronic = attendancePenalty(3, 1)
    expect(chronic.referral).toBe(true)
    expect(attendancePenalty(0).message).toBe('No attendance penalty.')
  })
})

describe('§3.8 course load', () => {
  it('mirrors the prospectus bands', () => {
    expect(courseLoad('undergraduate', true)).toEqual({ min: 12, max: 18, overloadMax: 21 })
    expect(courseLoad('undergraduate', false)).toEqual({ min: 3, max: 9, overloadMax: 21 })
    expect(courseLoad('graduate', true)).toEqual({ min: 9, max: 12, overloadMax: 15 })
    expect(courseLoad('graduate', false)).toEqual({ min: 3, max: 6, overloadMax: 15 })
  })

  it('blocks overloads without CGPA 3.5+ and Dean approval', () => {
    expect(checkCreditLoad(15, { level: 'undergraduate', fullTime: true }).ok).toBe(true)
    expect(checkCreditLoad(15, { level: 'undergraduate', fullTime: true }).band).toBe('normal')

    const lowCgpa = checkCreditLoad(20, { level: 'undergraduate', fullTime: true, cgpa: 3.2, deanApproved: true })
    expect(lowCgpa.ok).toBe(false)
    expect(lowCgpa.message).toContain('CGPA 3.5+')

    const noDean = checkCreditLoad(20, { level: 'undergraduate', fullTime: true, cgpa: 3.8 })
    expect(noDean.ok).toBe(false)
    expect(noDean.message).toContain("Dean's written approval")

    const approved = checkCreditLoad(21, { level: 'undergraduate', fullTime: true, cgpa: 3.8, deanApproved: true })
    expect(approved.ok).toBe(true)
    expect(approved.band).toBe('overload')

    expect(checkCreditLoad(22, { level: 'undergraduate', fullTime: true, cgpa: 4, deanApproved: true }).ok).toBe(false)
    expect(checkCreditLoad(5, { level: 'graduate', fullTime: true }).band).toBe('below')
    expect(checkCreditLoad(5, { level: 'graduate', fullTime: true }).ok).toBe(true)
  })

  it('opens the July and November registration windows only', () => {
    expect(registrationWindow(new Date('2026-07-15T12:00:00'))?.id).toBe('fall')
    expect(registrationWindow(new Date('2026-08-31T12:00:00'))?.id).toBe('fall')
    expect(registrationWindow(new Date('2026-11-01T12:00:00'))?.id).toBe('spring')
    expect(registrationWindow(new Date('2026-12-31T12:00:00'))?.id).toBe('spring')
    expect(registrationWindow(new Date('2026-09-15T12:00:00'))).toBeNull()
    expect(registrationWindow(new Date('2026-01-15T12:00:00'))).toBeNull()
    expect(REGISTRATION_WINDOWS[0].label).toBe('Fall semester')
    expect(daysLeftInWindow(new Date('2026-08-30T12:00:00'))).toBeGreaterThan(0)
    expect(daysLeftInWindow(new Date('2026-09-15T12:00:00'))).toBeNull()
  })

  it('applies the add/drop refund tiers', () => {
    expect(dropRefund(0)).toBe(100)
    expect(dropRefund(7)).toBe(100)
    expect(dropRefund(8)).toBe(20)
    expect(dropRefund(21)).toBe(20)
    expect(dropRefund(22)).toBe(0)
    expect(canAddCourse(7)).toBe(true)
    expect(canAddCourse(8)).toBe(false)
  })
})
