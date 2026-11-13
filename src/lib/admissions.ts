// Admissions logic from the prospectus — §2.1 (per-level checklists),
// §2.2 (classification of admission, one-year validity) and the shared
// status-label mapping between the local store (display labels) and the
// database (snake_case values in applications.status).
//
// The checklists mirror the seeding in supabase/migrations/002
// (submit_application) item-for-item, including keys.

export type AdmissionClassification = 'unconditional' | 'provisional' | 'conditional' | 'denied'

export type ChecklistItem = { key: string; label: string }

/** §2.1 — requirements per programme level. */
const CHECKLISTS: Record<string, ChecklistItem[]> = {
  certificate: [
    { key: 'form', label: 'Completed application form' },
    { key: 'secondary_certificate', label: 'Secondary school certificate (WAEC/NECO) or equivalent' },
    { key: 'recommendation', label: 'Letter of recommendation (any responsible individual)' },
    { key: 'interview', label: 'Interview (in-person or virtual)' },
    { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
  ],
  diploma: [
    { key: 'form', label: 'Completed application form' },
    { key: 'secondary_certificate', label: 'WAEC/NECO with minimum 5 credits including English' },
    { key: 'recommendation', label: 'Letter of recommendation' },
    { key: 'interview', label: 'Interview' },
    { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
  ],
  bachelor: [
    { key: 'form', label: 'Completed application form' },
    { key: 'secondary_certificate', label: 'WAEC/NECO with 5 credits including English and Mathematics' },
    { key: 'recommendation', label: 'Letter of recommendation (religious leader, teacher, or employer preferred)' },
    { key: 'personal_statement', label: 'Personal statement (500 words on motivation for interfaith study)' },
    { key: 'interview', label: 'Interview' },
    { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
  ],
  master: [
    { key: 'form', label: 'Completed application form' },
    { key: 'bachelor_degree', label: 'Recognized bachelor degree (minimum 3rd class or equivalent)' },
    { key: 'transcript', label: 'Official transcript from previous institution(s)' },
    { key: 'recommendation', label: 'Two letters of recommendation (academic or professional)' },
    { key: 'personal_statement', label: 'Personal statement (1000 words)' },
    { key: 'research_proposal', label: 'Research proposal (for thesis track)' },
    { key: 'interview', label: 'Interview' },
    { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
  ],
  phd: [
    { key: 'form', label: 'Completed application form' },
    { key: 'masters_degree', label: 'Recognized master degree in relevant field' },
    { key: 'transcript', label: 'Official transcripts (bachelor and master)' },
    { key: 'recommendation', label: 'Three letters of recommendation (academic)' },
    { key: 'research_proposal', label: 'Research proposal (3000 words)' },
    { key: 'writing_sample', label: 'Writing sample (published paper or thesis chapter)' },
    { key: 'interview', label: 'Interview (may include examination)' },
    { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
  ],
}

const GENERIC: ChecklistItem[] = [
  { key: 'form', label: 'Completed application form' },
  { key: 'recommendation', label: 'Letter of recommendation' },
  { key: 'interview', label: 'Interview' },
  { key: 'pledge', label: 'Signed Interfaith Ethics Pledge' },
]

/** §2.1 checklist for a programme level (matches submit_application seeding). */
export function checklistForLevel(level: string | null | undefined): ChecklistItem[] {
  const lvl = (level || '').trim().toLowerCase()
  if (lvl.startsWith('cert')) return CHECKLISTS.certificate
  if (lvl.startsWith('dip')) return CHECKLISTS.diploma
  if (lvl.startsWith('bach')) return CHECKLISTS.bachelor
  if (lvl.startsWith('mast') || lvl.includes('master')) return CHECKLISTS.master
  if (lvl.startsWith('phd') || lvl.startsWith('doctor')) return CHECKLISTS.phd
  return GENERIC
}

// ─────────────────────────────────────────── §2.2 classification ──────────
export const CLASSIFICATIONS: AdmissionClassification[] = ['unconditional', 'provisional', 'conditional', 'denied']

/** Prospectus §2.2 — label + condition for each classification. */
export const CLASSIFICATION_INFO: Record<AdmissionClassification, { label: string; condition: string }> = {
  unconditional: {
    label: 'Unconditional admission',
    condition: 'All requirements fully met. Full registration permitted.',
  },
  provisional: {
    label: 'Provisional admission',
    condition: 'Minor missing requirement (e.g. one transcript, recommendation letter pending). Must be satisfied within the first semester. Limited course load (max 9 credits).',
  },
  conditional: {
    label: 'Conditional admission',
    condition: 'Academic deficiency (e.g. low GPA, missing prerequisite knowledge). Must complete remedial courses or maintain minimum GPA (2.5) for the first year.',
  },
  denied: {
    label: 'Denial of admission',
    condition: 'Requirements not met. May reapply after one year. No refund of application fee.',
  },
}

// ─────────────────────────────────────────── validity (§2.2) ──────────────
/** Applications are valid for one year from the date of submission. */
export function validUntil(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const out = new Date(d)
  out.setFullYear(out.getFullYear() + 1)
  return out.toISOString()
}

export function isExpired(iso: string | null | undefined, now = new Date()): boolean {
  const v = validUntil(iso)
  return !!v && new Date(v).getTime() < now.getTime()
}

/** A denied applicant may reapply after one year (§2.2). */
export function reapplyAfter(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString()
}

// ─────────────────────────────────── status label ⇄ database value ───────
/**
 * Local store / UI display labels — the single source of truth.
 * snake_case equivalents live in DB_STATUSES (applications.status CHECK).
 */
export const APPLICATION_STATUSES = [
  'Received', 'Under review', 'Documents needed', 'Interview', 'Admitted',
  'Offer accepted', 'Waitlisted', 'Not admitted', 'Denied',
] as const
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

/** All database status values (applications.status CHECK). */
export const DB_STATUSES = [
  'received', 'under_review', 'documents_needed', 'interview', 'offer_accepted',
  'waitlisted', 'admitted', 'not_admitted', 'denied',
] as const
export type DbStatus = (typeof DB_STATUSES)[number]

/** 'Under review' → 'under_review' (safe for the applications.status CHECK). */
export function labelToDbStatus(label: string): DbStatus | null {
  const v = label.trim().toLowerCase().replace(/\s+/g, '_')
  return (DB_STATUSES as readonly string[]).includes(v) ? (v as DbStatus) : null
}

/** Reverse map so round-trips return the exact display label ('Under review'). */
const LABEL_BY_DB = new Map<string, string>()
for (const label of APPLICATION_STATUSES) {
  const db = labelToDbStatus(label)
  if (db) LABEL_BY_DB.set(db, label)
}

/** 'under_review' → 'Under review' for display (unknown values pass through). */
export function dbStatusToLabel(value: string): string {
  const v = (value || '').trim().toLowerCase()
  return LABEL_BY_DB.get(v) ?? value
}

// ─────────────────────────────────────── student ID format ───────────────
/** Mirror of generate_student_id(): {YYYY} = year, {SEQ} = zero-padded sequence. */
export function formatStudentId(pattern: string | null | undefined, seq: number, now = new Date()): string {
  const fmt = pattern && pattern.trim() ? pattern.trim() : 'CCT/{YYYY}/{SEQ}'
  const zeros = /0{2,}/.exec(fmt)?.[0].length ?? 4
  const n = String(Math.max(0, Math.floor(seq))).padStart(zeros, '0')
  return fmt.replace('{YYYY}', String(now.getFullYear())).replace('{SEQ}', n)
}

/** Highest sequence number already used for an id like CCT/2026/0007. */
export function nextStudentSeq(ids: string[]): number {
  let max = 0
  for (const id of ids) {
    const m = /(\d+)\s*$/.exec(id || '')
    if (m) max = Math.max(max, Number(m[1]))
  }
  return max + 1
}
