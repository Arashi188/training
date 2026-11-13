// Prospectus Part Three rules used by the Academics, Grades and Attendance
// modules. Every function is pure and mirrors the source text:
//
//   §3.7  attendance penalties (1–2 absences → one letter drop, 3 → F)
//   §3.8  registration windows, add/drop refunds, course-load limits
//   §3.12 grading scale (A–F + W/I/AU), GPA/CGPA, class of degree, I → F
//   §3.14 retakes (what counts in the CGPA)
//   §3.16 probation & dismissal      §3.17 graduation minimums
//
// Flags produced here only inform staff — nothing acts on them automatically.

import { letterAndPoints } from './logic'

// ───────────────────────────────────────────── §3.12 letters ──────────────
export type Letter = 'A' | 'B' | 'C' | 'D' | 'F' | 'W' | 'I' | 'AU'

export const LETTERS: Letter[] = ['A', 'B', 'C', 'D', 'F', 'W', 'I', 'AU']

/** Grades that carry credit hours attempted (W/AU never do). */
const NO_ATTEMPT: string[] = ['W', 'AU']

/** §3.12 scale — percentage total → letter (no E). */
export function letterFor(total: number): Letter {
  return letterAndPoints(total).letter as Letter
}

/** §3.12 grade points. W, I and AU are 0.0. */
export function pointsFor(letter: string): number {
  switch ((letter || '').toUpperCase()) {
    case 'A': return 4
    case 'B': return 3
    case 'C': return 2
    case 'D': return 1
    default: return 0
  }
}

/** True when the grade earns credit (A–D). */
export function isCreditBearing(letter: string): boolean {
  return ['A', 'B', 'C', 'D'].includes((letter || '').toUpperCase())
}

// ──────────────────────────────────── §3.12 Incomplete → F ────────────────
/** The student has 30 days from the end of semester to finish "I" work. */
export const INCOMPLETE_DAYS = 30

export function incompleteDeadline(semesterEndIso: string): string {
  const d = new Date(semesterEndIso)
  d.setDate(d.getDate() + INCOMPLETE_DAYS)
  return d.toISOString()
}

/** An "I" that outlives its deadline becomes an "F" (§3.12). */
export function resolveIncomplete(letter: string, deadlineIso: string | null | undefined, now = new Date()): Letter {
  if ((letter || '').toUpperCase() !== 'I') return letter as Letter
  if (!deadlineIso) return 'I'
  const deadline = new Date(deadlineIso)
  if (Number.isNaN(deadline.getTime())) return 'I'
  return deadline.getTime() < now.getTime() ? 'F' : 'I'
}

/** True when an Incomplete is past its 30-day window (staff reminder). */
export function incompleteOverdue(deadlineIso: string | null | undefined, now = new Date()): boolean {
  if (!deadlineIso) return false
  const d = new Date(deadlineIso)
  return !Number.isNaN(d.getTime()) && d.getTime() < now.getTime()
}

// ─────────────────────────────── §3.12 GPA / CGPA / class ─────────────────
export type Attempt = {
  units: number
  letter: string
  /** Retake rows excluded from the CGPA (§3.14: retake after a passing grade). */
  exclude?: boolean
}

/** Credit hours actually attempted — W and AU carry no credit. */
function attemptedUnits(a: Attempt): number {
  return NO_ATTEMPT.includes((a.letter || '').toUpperCase()) ? 0 : Number(a.units || 0)
}

/** Σ(Credit hours × grade points) for one attempt. */
export function qualityPoints(a: Attempt): number {
  if (a.exclude) return 0
  return attemptedUnits(a) * pointsFor(a.letter)
}

/**
 * Semester GPA / CGPA = Σ(credit hours × grade points) ÷ Σcredit hours
 * attempted over the attempts supplied (§3.12). Rounds to 2 dp.
 */
export function gpaOf(attempts: Attempt[]): number {
  let pts = 0
  let units = 0
  for (const a of attempts) {
    if (a.exclude) continue
    pts += qualityPoints(a)
    units += attemptedUnits(a)
  }
  if (!units) return 0
  return Math.round((pts / units) * 100) / 100
}

export type DegreeClass = { label: string; range: string; min: number }

/** §3.12 "Class of Degree (Bachelor Programs only)". */
export const DEGREE_CLASSES: DegreeClass[] = [
  { label: 'First Class Honours', range: '3.50 – 4.00', min: 3.5 },
  { label: 'Second Class Honours (Upper Division)', range: '3.00 – 3.49', min: 3.0 },
  { label: 'Second Class Honours (Lower Division)', range: '2.50 – 2.99', min: 2.5 },
  { label: 'Third Class Honours', range: '2.00 – 2.49', min: 2.0 },
  { label: 'Pass', range: '1.50 – 1.99', min: 1.5 },
  { label: 'Fail (no degree)', range: 'Below 1.50', min: 0 },
]

export function degreeClass(cgpa: number): DegreeClass {
  return DEGREE_CLASSES.find((c) => cgpa >= c.min) ?? DEGREE_CLASSES[DEGREE_CLASSES.length - 1]
}

// ───────────────────────────────────── §3.14 retakes ──────────────────────
export type RetakeTreatment = 'both' | 'original_only' | 'new_only'

/**
 * §3.14 Course Retake Policy:
 *   after F  → both grades count in the CGPA
 *   after a passing grade (A–D) → only the original counts, new excluded
 *   after W  → W carries no points; the new grade is calculated normally
 */
export function retakeTreatment(originalLetter: string): RetakeTreatment {
  const o = (originalLetter || '').toUpperCase()
  if (o === 'F') return 'both'
  if (o === 'W') return 'new_only'
  if (o === 'I') return 'both'
  return 'original_only'
}

/** A course may be retaken once only — maximum two attempts (§3.14). */
export const MAX_ATTEMPTS = 2

export function retakeAllowed(attemptsSoFar: number): boolean {
  return attemptsSoFar < MAX_ATTEMPTS
}

// ─────────────────────────── §3.16 probation / dismissal ──────────────────
export type FlagInput = {
  level: 'undergraduate' | 'graduate'
  cgpa: number
  /** F grades received in the semester just ended. */
  semesterFails: number
  /** Every course failed in the semester. */
  allCoursesFailed?: boolean
  /** Same course failed twice (max attempts reached with an F). */
  failedCourseTwice?: boolean
  /** Consecutive semesters finished on probation. */
  probationSemesters?: number
  completedCredits?: number
  requiredCredits?: number
  financialHold?: boolean
}

export type StudentFlags = {
  /** §3.16 probation threshold. */
  probationThreshold: number
  probation: boolean
  probationReasons: string[]
  dismissal: boolean
  dismissalReasons: string[]
  /** §3.17 graduation minimum CGPA. */
  graduationMinCgpa: number
  graduationReady: boolean
  graduationBlockers: string[]
  /** Bachelor only — null otherwise. */
  classOfDegree: DegreeClass | null
}

/** §3.16: probation if CGPA < 2.0 UG / 2.5 grad, or 2+ F's in one semester. */
export function probationThreshold(level: 'undergraduate' | 'graduate'): number {
  return level === 'graduate' ? 2.5 : 2.0
}

/** §3.17: minimum CGPA to graduate — 1.5 undergraduate, 2.5 graduate. */
export function graduationMinCgpa(level: 'undergraduate' | 'graduate'): number {
  return level === 'graduate' ? 2.5 : 1.5
}

/**
 * Advisory flags only. The dashboard surfaces them to staff; nothing changes
 * a student's status automatically (see docs/ADMIN_AUDIT.md §5).
 */
export function evaluateStudentFlags(input: FlagInput): StudentFlags {
  const threshold = probationThreshold(input.level)
  const gradMin = graduationMinCgpa(input.level)
  const cgpa = Number(input.cgpa || 0)

  const probationReasons: string[] = []
  if (cgpa < threshold) {
    probationReasons.push(`CGPA ${cgpa.toFixed(2)} is below the ${threshold.toFixed(1)} ${input.level} threshold`)
  }
  if (input.semesterFails >= 2) {
    probationReasons.push(`${input.semesterFails} "F" grades in a single semester`)
  }

  const dismissalReasons: string[] = []
  if ((input.probationSemesters ?? 0) >= 2) {
    dismissalReasons.push('CGPA below threshold for two consecutive probation semesters')
  }
  if (input.allCoursesFailed) dismissalReasons.push('All courses failed in a semester')
  if (input.failedCourseTwice) dismissalReasons.push('The same course failed twice')

  const graduationBlockers: string[] = []
  if (cgpa < gradMin) graduationBlockers.push(`CGPA ${cgpa.toFixed(2)} is below the ${gradMin.toFixed(1)} minimum`)
  if (input.requiredCredits && (input.completedCredits ?? 0) < input.requiredCredits) {
    graduationBlockers.push(`${input.completedCredits ?? 0} of ${input.requiredCredits} credits completed`)
  }
  if (input.financialHold) graduationBlockers.push('Outstanding financial obligations (balance hold)')

  const graduationReady = graduationBlockers.length === 0 && !dismissalReasons.length

  return {
    probationThreshold: threshold,
    probation: probationReasons.length > 0,
    probationReasons,
    dismissal: dismissalReasons.length > 0,
    dismissalReasons,
    graduationMinCgpa: gradMin,
    graduationReady,
    graduationBlockers,
    classOfDegree: input.level === 'undergraduate' ? degreeClass(cgpa) : null,
  }
}

// ───────────────────────────── §3.7 attendance penalties ──────────────────
export const ATTENDANCE_STATUSES = ['present', 'absent', 'excused', 'late'] as const
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

/** §3.9: a late arrival counts as 0.5 absence unless justified. */
export const LATE_ABSENCE_EQUIVALENT = 0.5

/** Unexcused absence load: absent = 1, late = 0.5, excused/present = 0. */
export function unexcusedAbsences(records: { status: string }[]): number {
  let total = 0
  for (const r of records) {
    if (r.status === 'absent') total += 1
    else if (r.status === 'late') total += LATE_ABSENCE_EQUIVALENT
  }
  // Guard against floating point noise (0.5 + 0.5 + 0.5).
  return Math.round(total * 100) / 100
}

export type AttendancePenalty = {
  /** One letter grade reduction (§3.7). */
  dropOneLetter: boolean
  /** Automatic failure of the course at 3 absences. */
  fail: boolean
  /** 3+ absences in multiple courses → referral to the Academic Dean. */
  referral: boolean
  message: string
}

/** §3.7 penalties for unexcused absences. */
export function attendancePenalty(absences: number, otherCoursesAtThreePlus = 0): AttendancePenalty {
  if (absences >= 3) {
    return {
      dropOneLetter: false,
      fail: true,
      referral: otherCoursesAtThreePlus >= 1,
      message: otherCoursesAtThreePlus >= 1
        ? '3+ unexcused absences in multiple courses — refer to the Academic Dean for probation or dismissal consideration.'
        : 'Automatic failure of the course ("F") — 3 unexcused absences.',
    }
  }
  if (absences >= 1) {
    return {
      dropOneLetter: true,
      fail: false,
      referral: false,
      message: `Grade reduction of one letter (${absences} unexcused absence${absences === 1 ? '' : 's'}).`,
    }
  }
  return { dropOneLetter: false, fail: false, referral: false, message: 'No attendance penalty.' }
}

/** Apply the one-letter reduction (§3.7). Special grades are untouched. */
export function applyLetterPenalty(letter: string, penalty: AttendancePenalty): Letter {
  const l = (letter || '').toUpperCase() as Letter
  if (!penalty.dropOneLetter || !['A', 'B', 'C', 'D'].includes(l)) return l
  const order: Letter[] = ['A', 'B', 'C', 'D', 'F']
  return order[Math.min(order.indexOf(l) + 1, order.length - 1)]
}

/** True when a student has 3+ unexcused absences in two or more courses. */
export function chronicAbsenceReferral(perCourseAbsences: number[]): boolean {
  return perCourseAbsences.filter((n) => n >= 3).length >= 2
}

// ─────────────────────── §3.8 course load & registration ──────────────────
export type CourseLoad = { min: number; max: number; overloadMax: number }

/**
 * §3.8 Course Load:
 *   full-time undergraduate 12–18, part-time undergraduate 3–9
 *   full-time graduate 9–12,     part-time graduate 3–6
 *   overload ceiling: 21 undergraduate / 15 graduate with CGPA 3.5+ and
 *   the Dean's approval.
 */
export function courseLoad(level: 'undergraduate' | 'graduate', fullTime: boolean): CourseLoad {
  if (level === 'graduate') {
    return fullTime ? { min: 9, max: 12, overloadMax: 15 } : { min: 3, max: 6, overloadMax: 15 }
  }
  return fullTime ? { min: 12, max: 18, overloadMax: 21 } : { min: 3, max: 9, overloadMax: 21 }
}

/** §3.16 probation course-load cap (12 UG / 6 graduate). */
export function probationLoadCap(level: 'undergraduate' | 'graduate'): number {
  return level === 'graduate' ? 6 : 12
}

export type LoadCheck = {
  ok: boolean
  band: 'below' | 'normal' | 'overload' | 'exceeds'
  message: string
}

/** Validate a registration credit load against §3.8 (and CGPA/Dean for overload). */
export function checkCreditLoad(
  credits: number,
  opts: { level: 'undergraduate' | 'graduate'; fullTime: boolean; cgpa?: number; deanApproved?: boolean },
): LoadCheck {
  const load = courseLoad(opts.level, opts.fullTime)
  const n = Number(credits || 0)
  if (n > load.overloadMax) {
    return {
      ok: false,
      band: 'exceeds',
      message: `${n} credits exceeds the maximum overload of ${load.overloadMax} for ${opts.level} study.`,
    }
  }
  if (n > load.max) {
    const cgpa = Number(opts.cgpa || 0)
    if (cgpa < 3.5) {
      return {
        ok: false,
        band: 'overload',
        message: `Overload (${n} > ${load.max} credits) requires CGPA 3.5+ — current CGPA ${cgpa.toFixed(2)}.`,
      }
    }
    if (!opts.deanApproved) {
      return {
        ok: false,
        band: 'overload',
        message: `Overload (${n} > ${load.max} credits) requires the Dean's written approval.`,
      }
    }
    return { ok: true, band: 'overload', message: `Overload of ${n} credits approved (CGPA ${cgpa.toFixed(2)}, Dean approved).` }
  }
  if (n < load.min) {
    return {
      ok: true,
      band: 'below',
      message: `${n} credits is below the ${opts.level} minimum of ${load.min} (${load.min}–${load.max}${opts.fullTime ? ' full-time' : ' part-time'}).`,
    }
  }
  return { ok: true, band: 'normal', message: `${n} credits within the ${load.min}–${load.max} ${opts.level} load.` }
}

export type RegistrationWindow = { id: 'fall' | 'spring'; label: string; opens: string; closes: string }

/** §3.8 Registration Schedule (month-day, inclusive). */
export const REGISTRATION_WINDOWS: RegistrationWindow[] = [
  { id: 'fall', label: 'Fall semester', opens: '07-01', closes: '08-31' },
  { id: 'spring', label: 'Spring semester', opens: '11-01', closes: '12-31' },
]

const monthDay = (d: Date) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** The registration window open on `date`, or null outside both windows. */
export function registrationWindow(date = new Date()): RegistrationWindow | null {
  const md = monthDay(date)
  return REGISTRATION_WINDOWS.find((w) => md >= w.opens && md <= w.closes) ?? null
}

/** Whole days left in the open window (0 on the closing day). */
export function daysLeftInWindow(date = new Date()): number | null {
  const w = registrationWindow(date)
  if (!w) return null
  const [cm, cd] = w.closes.split('-').map(Number)
  const closes = new Date(date.getFullYear(), cm - 1, cd, 23, 59, 59)
  return Math.max(0, Math.ceil((closes.getTime() - date.getTime()) / 86400000))
}

/** §3.8 add/drop refund tiers — days from semester start. */
export const DROP_REFUNDS: { days: string; refund: number; notation: string; grade: string }[] = [
  { days: '0–7 days from semester start', refund: 100, notation: 'No notation', grade: 'None' },
  { days: '8–21 days from semester start', refund: 20, notation: '"W" (Withdrawal)', grade: 'None' },
  { days: '22 days – last day of semester', refund: 0, notation: '"W" or "WF" (Dean\'s decision)', grade: 'May receive "F"' },
]

/** Refund percentage for a drop `days` after the semester starts (§3.8). */
export function dropRefund(daysSinceStart: number): number {
  if (daysSinceStart <= 7) return 100
  if (daysSinceStart <= 21) return 20
  return 0
}

/** Courses may be added only within the first 7 calendar days (§3.8). */
export function canAddCourse(daysSinceStart: number): boolean {
  return daysSinceStart <= 7
}
