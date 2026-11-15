// Student request rules from the prospectus — types, decision deadlines and
// overdue detection used by the Requests module (admin) and the portal.
//
//   §3.7  excused absence: permission before the absence, instructor answers
//         in writing; denial may be appealed to the Dean within 48 hours.
//   §3.8  add/drop: courses added only in the first 7 calendar days.
//   §3.15 appeals: filed within 30 days of grade posting; Dean issues a
//         written decision within 15 business days; Provost appeal within
//         10 business days. Transcript ₦5,000, 5–7 business days.
//   §3.15 extension: Dean decides within 10 business days; max 4 weeks
//         (undergraduate) / 8 weeks (graduate).

export type RequestType = 'add_drop' | 'excused_absence' | 'appeal' | 'extension' | 'transcript'

export type RequestStatus = 'submitted' | 'under_review' | 'approved' | 'denied' | 'withdrawn'

export type RequestMeta = {
  id: RequestType
  label: string
  /** What the student is asking for — shown in the admin list. */
  blurb: string
  /** Decision window in business days (transcript = fulfilment window). */
  businessDays: number
  /** Calendar-day filing window for the student, if any. */
  filingDays?: number
}

export const REQUEST_TYPES: RequestMeta[] = [
  {
    id: 'add_drop',
    label: 'Course add/drop',
    blurb: 'Add or drop a unit — adds need instructor + Dean written approval and are only possible in the first 7 days (§3.8).',
    businessDays: 3,
    filingDays: 7,
  },
  {
    id: 'excused_absence',
    label: 'Excused absence',
    blurb: 'Permission for an absence with documentation; denied requests may be appealed to the Dean within 48 hours (§3.7).',
    businessDays: 2,
  },
  {
    id: 'appeal',
    label: 'Grade appeal',
    blurb: 'Calculation error, rubric inconsistency, bias or policy violation only — filed within 30 days of grade posting (§3.15).',
    businessDays: 15,
    filingDays: 30,
  },
  {
    id: 'extension',
    label: 'Assignment extension',
    blurb: 'Documented illness/family emergency/government duty — Dean decides within 10 business days, max 4 weeks UG / 8 weeks graduate (§3.15).',
    businessDays: 10,
  },
  {
    id: 'transcript',
    label: 'Official transcript',
    blurb: '₦5,000 per copy, processed in 5–7 business days; withheld while a balance hold is active (§3.5/§3.15).',
    businessDays: 7,
  },
]

export const REQUEST_TYPE_IDS = REQUEST_TYPES.map((t) => t.id)

export const REQUEST_STATUSES: RequestStatus[] = ['submitted', 'under_review', 'approved', 'denied', 'withdrawn']

export function requestMeta(type: string): RequestMeta {
  return REQUEST_TYPES.find((t) => t.id === type) ?? REQUEST_TYPES[0]
}

export function requestLabel(type: string): string {
  return REQUEST_TYPES.find((t) => t.id === type)?.label ?? type
}

export function statusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// ───────────────────────────────────────────── deadlines ───────────────────
/** Add whole business days (Mon–Fri) to an ISO timestamp. */
export function addBusinessDays(fromIso: string, days: number): string {
  const d = new Date(fromIso)
  let added = 0
  while (added < days) {
    d.setDate(d.getDate() + 1)
    const day = d.getDay()
    if (day !== 0 && day !== 6) added += 1
  }
  return d.toISOString()
}

/** The date a decision (or fulfilment) is due for this request type. */
export function dueAt(type: string, submittedAt: string): string {
  return addBusinessDays(submittedAt, requestMeta(type).businessDays)
}

/** True when an open request has passed its due date (overdue highlighting). */
export function isOverdue(request: { type: string; submittedAt: string; status: RequestStatus }, now = new Date()): boolean {
  if (request.status === 'approved' || request.status === 'denied' || request.status === 'withdrawn') return false
  return new Date(dueAt(request.type, request.submittedAt)).getTime() < now.getTime()
}

/** Days remaining until the due date (negative = overdue). */
export function daysLeft(request: { type: string; submittedAt: string }, now = new Date()): number {
  const ms = new Date(dueAt(request.type, request.submittedAt)).getTime() - now.getTime()
  return Math.ceil(ms / 86400000)
}

/** §3.15 — the student's own filing window (appeal 30 days, add 7 days). */
export function filingDeadline(type: string, anchorIso: string): string | null {
  const days = requestMeta(type).filingDays
  if (!days) return null
  const d = new Date(anchorIso)
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

/** §3.15 — extension length cap by level (4 weeks undergraduate, 8 graduate). */
export function maxExtensionWeeks(level: string): number {
  const l = (level || '').toLowerCase()
  return ['master', 'doctoral', 'phd', 'graduate', 'professional'].includes(l) ? 8 : 4
}

/** The student is eligible to decide (staff) — mirrors canDecideRequests. */
export function canDecide(role: string | null | undefined): boolean {
  return role === 'super_admin' || role === 'registrar' || role === 'admin'
}
