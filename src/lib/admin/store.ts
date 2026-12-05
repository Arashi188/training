// Admin data layer for the browser-local (demo) backend.
// When Supabase is configured, `src/lib/api/admin.ts` talks to the database
// instead and this store is not used as the source of truth. When it is not
// configured (local dev / demo), every admin module reads and writes here so
// the dashboard is fully functional end-to-end.
//
// Storage key: cct:admin:v1   (applications reuse the public cct:applications key)

import { readJSON, writeJSON, storage } from '../storage'
import type { Course } from '../../types'
import { APPLICATION_STATUSES } from '../admissions'
import type { AdmissionClassification } from '../admissions'
import { canUseCanonicalLocalFallback, CanonicalDataError } from '../dataGuard'

export { APPLICATION_STATUSES }

export type AuditRow = { id: string; at: string; actor: string; action: string; entity: string; entityId: string; detail?: string }
export type StatusHistoryEntry = { at: string; from: string | null; to: string; note?: string }
export type StudentRow = {
  id: string; code?: string; name: string; email: string; programme: string; level: string
  status: 'active' | 'interrupted' | 'inactive' | 'withdrawn' | 'graduated' | 'dismissed'
  admittedAt: string; sourceRef?: string
  track?: 'residential' | 'distance'; advisor?: string; studyMode?: 'full_time' | 'part_time'
  history?: StatusHistoryEntry[]
  /** Students-table linkage (004). linked=true when linked_user_id is set. */
  linked?: boolean
  linkedUserId?: string | null
  applicationId?: string | null
}
export type GradeRow = {
  id: string; studentId: string; session: string; unitCode: string; unitTitle: string; units: number
  ca: number; exam: number; published: boolean
  /** Special grades (W / I / AU) override the computed letter; §3.12. */
  letter?: string
  /** When the grade was posted — drives the 30-day I → F window (§3.12). */
  gradedAt?: string
}
export type AnnouncementRow = { id: string; title: string; body: string; target: 'all' | string; pinned: boolean; published: boolean; at: string }
export type NewsRow = { id: string; slug: string; title: string; body: string; category: string; published: boolean; pinned: boolean; at: string; isSample: boolean }
export type MessageRow = { id: string; type: 'contact' | 'partner' | 'newsletter'; name?: string; email: string; subject?: string; body: string; status: 'new' | 'archived'; at: string }
export type AccessRow = { id: string; email: string; courseId: string; courseTitle: string; granted: boolean; reason: string; at: string; by: string }

// ── Academics: sessions, lecturer assignment, attendance ──────────────────
export type SessionRow = {
  id: string; name: string; semester: 1 | 2; startDate: string; endDate: string; isCurrent: boolean
}
export type LecturerAssignment = {
  /** Catalogue key `${programmeSlug}:${unitCode}` (local) or the unit uuid. */
  unitKey: string; code: string; title: string; programmeSlug: string; lecturerEmail: string
}
export type AttendanceRow = {
  id: string; studentId: string; unitCode: string; date: string
  status: 'present' | 'absent' | 'excused' | 'late'
}

// ── Requests (portal student forms, decided by staff) ─────────────────────
export type RequestRow = {
  id: string; studentId: string
  /** One of REQUEST_TYPES ids — add_drop | excused_absence | appeal | extension | transcript. */
  type: string
  subject: string; details: string
  status: 'submitted' | 'under_review' | 'approved' | 'denied' | 'withdrawn'
  submittedAt: string
  /** Set when staff decide; decisionNotes recorded against the row. */
  decidedAt?: string; decisionNotes?: string; handlerId?: string
}

// ── Finance (manual §3.5 fees — no payment gateway) ───────────────────────
export type InvoiceLine = { label: string; amount: number }
export type InvoiceRow = {
  id: string; number: string; studentId: string; title: string
  lines: InvoiceLine[]; subtotal: number; discount: number; total: number
  paid: number; dueDate: string
  status: 'unpaid' | 'partial' | 'paid' | 'void'
  notes?: string; createdAt: string
}
export type PaymentRow = {
  id: string; invoiceId: string; studentId: string; amount: number
  paidAt: string; reference: string; receiptNumber: string
  method: 'bank_transfer' | 'cash' | 'pos' | 'cheque' | 'other'
  notes?: string; recordedBy: string
}
export type LedgerRow = {
  id: string; studentId: string; invoiceId?: string; paymentId?: string
  entryType: 'charge' | 'payment' | 'adjustment' | 'refund' | 'scholarship'
  amount: number; description: string; reference?: string; receiptNumber?: string; at: string
}
export type HoldRow = { id: string; studentId: string; reason: string; active: boolean; placedAt: string; placedBy?: string; releasedAt?: string }
export type InstallmentRow = {
  id: string; invoiceId: string; installments: 3 | 4
  /** [{ dueDate, amount, paid }] — 3–4 interest-free parts (§3.5). */
  schedule: { dueDate: string; amount: number; paid: boolean }[]
}
export type ScholarshipRow = { id: string; name: string; criteria: string; percent: number }
export type ScholarshipAwardRow = { id: string; studentId: string; scholarshipId: string; session: string; percent: number; reason: string }
export type SiteSettings = {
  announcementBar: string; contactEmail: string; feeScheduleYear: number
  /** Student id pattern used by Admit — {YYYY} year, {SEQ} zero-padded sequence. */
  studentIdFormat: string
  faq: { q: string; a: string }[]
}
// Admin edits applied on top of the static short-course catalogue (src/data/courses.ts)
export type CourseEdit = Partial<Pick<Course, 'title' | 'subtitle' | 'description' | 'category' | 'level' | 'priceNGN' | 'isPublished' | 'voice_enabled' | 'objectives' | 'prerequisites' | 'estimatedHours' | 'certificateEnabled' | 'certificatePassMark' | 'credentialType' | 'outcomes'>>
export type CourseStudioMeta = {
  studyPathway?: string
  inReview?: boolean
  estimatedDuration?: string
  updatedAt?: string
}
export type CouponOverride = { expired?: boolean }

export type PronunciationRow = {
  id: string
  term: string
  phonetic: string
  language?: string
  notes?: string
  createdAt?: string
  updatedAt?: string
}

export type AdminData = {
  students: StudentRow[]
  grades: GradeRow[]
  announcements: AnnouncementRow[]
  news: NewsRow[]
  messages: MessageRow[]
  access: AccessRow[]
  sessions: SessionRow[]
  unitLecturers: LecturerAssignment[]
  attendance: AttendanceRow[]
  requests: RequestRow[]
  invoices: InvoiceRow[]
  payments: PaymentRow[]
  ledger: LedgerRow[]
  holds: HoldRow[]
  installments: InstallmentRow[]
  scholarships: ScholarshipRow[]
  scholarshipAwards: ScholarshipAwardRow[]
  courseEdits: Record<string, CourseEdit>
  customCourses: Course[]
  courseStudioMeta?: Record<string, CourseStudioMeta>
  couponOverrides: Record<string, CouponOverride>
  pronunciations: PronunciationRow[]
  settings: SiteSettings
  audit: AuditRow[]
}

export const ADMIN_KEY = 'cct:admin:v1'
export const APPLICATIONS_KEY = 'cct:applications'

export type ApplicationRow = {
  ref: string; status: string; programmeLevel: string; specialization: string; mode: string
  name: string; email: string; phone: string; location: string; education: string
  background: string; faith: string; docs: string[]; acknowledged: boolean; submittedAt: string
  /** Supabase-backed extras (§2.2) — optional in the browser-local store. */
  id?: string
  classification?: AdmissionClassification | null
  classificationNotes?: string | null
  decidedAt?: string | null
  validUntil?: string | null
  deniedUntil?: string | null
  /** Local-backend checklist tick-off, keyed by §2.1 item key. */
  checklistDone?: Record<string, boolean>
}

const uid = () => Math.random().toString(36).slice(2, 10)
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString()

function seed(): AdminData {
  const students: StudentRow[] = [
    { id: 'stu-demo', name: 'Demo Student', email: 'demo@cctsrc.test', programme: 'Bachelor in Theology & Interreligious Studies', level: 'Bachelor', status: 'active', admittedAt: daysAgo(210), track: 'residential', studyMode: 'full_time', advisor: 'Dr. O. Adeyemi', history: [{ at: daysAgo(210), from: null, to: 'active', note: 'Admitted' }] },
    { id: uid(), name: 'Grace Oluwaseun', email: 'grace@example.test', programme: 'Advanced Diploma in Theology & Religious Studies', level: 'Diploma', status: 'active', admittedAt: daysAgo(150), sourceRef: 'CCT-2026-SAMPLE', track: 'distance', studyMode: 'part_time', advisor: 'Rev. Dr. J. Okonkwo', history: [{ at: daysAgo(150), from: null, to: 'active', note: 'Admitted' }] },
    { id: uid(), name: 'Musa Ibrahim', email: 'musa@example.test', programme: 'Master in Chaplaincy (M.Cha.)', level: 'Master', status: 'active', admittedAt: daysAgo(95), track: 'residential', studyMode: 'full_time', advisor: 'Dr. O. Adeyemi', history: [{ at: daysAgo(95), from: null, to: 'active', note: 'Admitted' }] },
    { id: uid(), name: 'Chidinma Eze', email: 'chidinma@example.test', programme: 'Certificate in Interfaith Studies', level: 'Certificate', status: 'interrupted', admittedAt: daysAgo(320), track: 'distance', studyMode: 'part_time', advisor: 'Rev. Dr. J. Okonkwo', history: [{ at: daysAgo(320), from: null, to: 'active', note: 'Admitted' }, { at: daysAgo(40), from: 'active', to: 'interrupted', note: 'Approved leave of absence (§3.4) — return planned next semester' }] },
  ]

  const grades: GradeRow[] = [
    { id: uid(), studentId: 'stu-demo', session: '2025/2026 First Semester', unitCode: 'BTH 101', unitTitle: 'Introduction to Theology', units: 3, ca: 28, exam: 50, published: true },
    { id: uid(), studentId: 'stu-demo', session: '2025/2026 First Semester', unitCode: 'BTH 102', unitTitle: 'Old Testament Survey', units: 3, ca: 25, exam: 41, published: true },
    { id: uid(), studentId: 'stu-demo', session: '2025/2026 First Semester', unitCode: 'BTH 103', unitTitle: 'New Testament Survey', units: 3, ca: 27, exam: 47, published: true },
    { id: uid(), studentId: 'stu-demo', session: '2025/2026 Second Semester', unitCode: 'BTH 104', unitTitle: 'Pastoral Foundations', units: 2, ca: 24, exam: 38, published: false },
    { id: uid(), studentId: students[1].id, session: '2025/2026 First Semester', unitCode: 'ADT 201', unitTitle: 'Sacred Texts of the Traditions', units: 3, ca: 26, exam: 44, published: true },
    { id: uid(), studentId: students[1].id, session: '2025/2026 First Semester', unitCode: 'ADT 202', unitTitle: 'Research Methods', units: 2, ca: 21, exam: 35, published: false },
    { id: uid(), studentId: students[2].id, session: '2025/2026 First Semester', unitCode: 'MCHA 601', unitTitle: 'Foundations of Chaplaincy', units: 3, ca: 27, exam: 49, published: true },
    { id: uid(), studentId: students[3].id, session: '2025/2026 First Semester', unitCode: 'CIS 101', unitTitle: 'Foundations of Interfaith Studies', units: 3, ca: 22, exam: 36, published: false },
  ]

  const announcements: AnnouncementRow[] = [
    { id: uid(), title: 'Second semester registration opens', body: 'Registration for the second semester opens on Eskooly. Meet your advisor before registering.', target: 'all', pinned: true, published: true, at: daysAgo(3) },
    { id: uid(), title: 'Campus/Online intensive — August', body: 'The next Campus/Online intensive runs 3–5 days in August. Travel and accommodation are arranged by students.', target: 'all', pinned: false, published: true, at: daysAgo(9) },
    { id: uid(), title: 'Draft: scholarship deadline reminder', body: 'Scholarship applications close 60 days before semester start.', target: 'all', pinned: false, published: false, at: daysAgo(1) },
  ]

  const news: NewsRow[] = [
    { id: uid(), slug: 'admissions-open', title: 'Admissions open for upcoming programmes', body: 'Admissions are open for Certificate, Diploma, Bachelor, Master and PhD programmes. Prospective students are encouraged to explore programme options and apply online.', category: 'Admissions', published: true, pinned: false, at: daysAgo(6), isSample: true },
    { id: uid(), slug: 'exam-timetables', title: 'First-semester examination timetables published', body: 'First-semester examination timetables have been published for students. Please check official communications and the student portal for guidance relevant to your programme.', category: 'Academics', published: true, pinned: false, at: daysAgo(12), isSample: true },
    { id: uid(), slug: 'new-short-courses', title: 'New short courses available', body: 'New reading-first short courses are available for learners seeking focused study in ministry, chaplaincy, research, and interfaith engagement.', category: 'Short courses', published: true, pinned: false, at: daysAgo(20), isSample: true },
    { id: uid(), slug: 'portal-launch', title: 'Student portal experience launched', body: 'The CCTSRC student portal experience brings learning, academic records, timetable, and announcements into one place for enrolled students.', category: 'Portal', published: true, pinned: false, at: daysAgo(28), isSample: true },
  ]

  const messages: MessageRow[] = [
    { id: uid(), type: 'contact', name: 'Tunde Adeyemi', email: 'tunde@example.test', subject: 'Admission for Diploma', body: 'Please, I want to know when the Diploma in Chaplaincy resumes.', status: 'new', at: daysAgo(1) },
    { id: uid(), type: 'newsletter', email: 'scholar@example.test', body: 'Newsletter signup', status: 'new', at: daysAgo(2) },
    { id: uid(), type: 'partner', name: 'La Plage Meta Verse', email: 'partners@example.test', subject: 'Partnership enquiry', body: 'Interested in extending the professional certificate partnership for the next session.', status: 'new', at: daysAgo(4) },
    { id: uid(), type: 'contact', name: 'Aisha Bello', email: 'aisha@example.test', subject: 'Fees question', body: 'Is the library fee paid every semester for distance students?', status: 'archived', at: daysAgo(11) },
  ]

  const sessions: SessionRow[] = [
    { id: 'sess-2025-1', name: '2025/2026 First Semester', semester: 1, startDate: '2025-09-01', endDate: '2025-12-31', isCurrent: false },
    { id: 'sess-2025-2', name: '2025/2026 Second Semester', semester: 2, startDate: '2026-01-01', endDate: '2026-06-30', isCurrent: false },
    { id: 'sess-2026-1', name: '2026/2027 First Semester', semester: 1, startDate: '2026-09-01', endDate: '2026-12-31', isCurrent: true },
    { id: 'sess-2026-2', name: '2026/2027 Second Semester', semester: 2, startDate: '2027-01-01', endDate: '2027-06-30', isCurrent: false },
  ]

  const unitLecturers: LecturerAssignment[] = [
    { unitKey: 'bachelor-theology:BTH 101', code: 'BTH 101', title: 'Foundations of Practical Theology', programmeSlug: 'bachelor-theology', lecturerEmail: 'registrar@cctsrc.test' },
  ]

  const attendance: AttendanceRow[] = [
    { id: uid(), studentId: students[0].id, unitCode: 'BTH 101', date: daysAgo(7), status: 'present' },
    { id: uid(), studentId: students[0].id, unitCode: 'BTH 101', date: daysAgo(5), status: 'late' },
    { id: uid(), studentId: students[1].id, unitCode: 'BTH 101', date: daysAgo(7), status: 'absent' },
  ]

  // Requests — mirror the prospectus Appendix C/D/E forms and §3.15 timelines.
  const requests: RequestRow[] = [
    { id: uid(), studentId: students[1].id, type: 'appeal', subject: 'BTH 102 grade appeal', details: 'The instructor added 3 marks short of the published rubric (calculation error, §3.15).', status: 'submitted', submittedAt: daysAgo(4) },
    { id: uid(), studentId: students[0].id, type: 'transcript', subject: 'Official transcript (1 copy)', details: 'Needed for a job application. ₦5,000 fee, 5–7 business days.', status: 'under_review', submittedAt: daysAgo(9), decisionNotes: 'Awaiting fee confirmation.' },
    { id: uid(), studentId: students[2].id, type: 'add_drop', subject: 'Drop MCHA 605', details: 'Workload conflict — dropping within the first 7 days (§3.8).', status: 'approved', submittedAt: daysAgo(16), decidedAt: daysAgo(15), decisionNotes: 'Dropped day 10 — 20% refund applies, W recorded.' },
    { id: uid(), studentId: students[3].id, type: 'extension', subject: 'CIS 101 assignment extension', details: 'Hospitalisation with doctor’s note (§3.15).', status: 'denied', submittedAt: daysAgo(30), decidedAt: daysAgo(28), decisionNotes: 'Documentation did not cover the requested period.' },
  ]

  // Finance — manual §3.5 invoices, payments and receipts (no gateway).
  const invoices: InvoiceRow[] = [
    { id: 'inv-1', number: 'CCT/INV/2026/0001', studentId: students[0].id, title: '2026/2027 First Semester fees', lines: [{ label: 'Registration fee', amount: 10000 }, { label: 'Handout per semester (campus)', amount: 7000 }, { label: 'Library fee (campus)', amount: 2000 }, { label: 'Portal fee', amount: 5000 }, { label: 'ID card', amount: 5000 }], subtotal: 29000, discount: 0, total: 29000, paid: 29000, dueDate: daysAgo(-30), status: 'paid', createdAt: daysAgo(60) },
    { id: 'inv-2', number: 'CCT/INV/2026/0002', studentId: students[2].id, title: '2026/2027 First Semester fees (Master)', lines: [{ label: 'Registration fee', amount: 10000 }, { label: 'Handout per semester (campus)', amount: 7000 }, { label: 'Library fee (campus)', amount: 2000 }, { label: 'Portal fee', amount: 5000 }, { label: 'ID card', amount: 5000 }], subtotal: 29000, discount: 0, total: 29000, paid: 10000, dueDate: daysAgo(-5), status: 'partial', createdAt: daysAgo(45), notes: 'Student on a 3-part installment plan.' },
  ]

  const payments: PaymentRow[] = [
    { id: uid(), invoiceId: 'inv-1', studentId: students[0].id, amount: 29000, paidAt: daysAgo(58), reference: 'TRF-884120', receiptNumber: 'CCT/RCPT/2026/0001', method: 'bank_transfer', recordedBy: 'finance@cctsrc.test' },
    { id: uid(), invoiceId: 'inv-2', studentId: students[2].id, amount: 10000, paidAt: daysAgo(44), reference: 'CASH-011', receiptNumber: 'CCT/RCPT/2026/0002', method: 'cash', notes: 'First installment.', recordedBy: 'finance@cctsrc.test' },
  ]

  const ledger: LedgerRow[] = [
    { id: uid(), studentId: students[0].id, invoiceId: 'inv-1', entryType: 'charge', amount: 29000, description: 'Semester fees invoiced (CCT/INV/2026/0001)', at: daysAgo(60) },
    { id: uid(), studentId: students[0].id, invoiceId: 'inv-1', paymentId: payments[0].id, entryType: 'payment', amount: -29000, description: 'Bank transfer received', reference: 'TRF-884120', receiptNumber: 'CCT/RCPT/2026/0001', at: daysAgo(58) },
    { id: uid(), studentId: students[2].id, invoiceId: 'inv-2', entryType: 'charge', amount: 29000, description: 'Semester fees invoiced (CCT/INV/2026/0002)', at: daysAgo(45) },
    { id: uid(), studentId: students[2].id, invoiceId: 'inv-2', paymentId: payments[1].id, entryType: 'payment', amount: -10000, description: 'Cash payment (installment 1)', reference: 'CASH-011', receiptNumber: 'CCT/RCPT/2026/0002', at: daysAgo(44) },
  ]

  const holds: HoldRow[] = [
    { id: uid(), studentId: students[3].id, reason: 'Outstanding balance — transcript withheld until settled (§3.5).', active: true, placedAt: daysAgo(20), placedBy: 'finance@cctsrc.test' },
  ]

  const installments: InstallmentRow[] = [
    { id: uid(), invoiceId: 'inv-2', installments: 3, schedule: [
      { dueDate: daysAgo(44), amount: 9667, paid: true },
      { dueDate: daysAgo(-14), amount: 9667, paid: false },
      { dueDate: daysAgo(-44), amount: 9666, paid: false },
    ] },
  ]

  const scholarships: ScholarshipRow[] = [
    { id: 'sch-1', name: 'Full tuition scholarship', criteria: 'Outstanding academic performance + staff/volunteer service', percent: 100 },
    { id: 'sch-2', name: 'Staff/volunteer scholarship', criteria: 'Active service in a CCTSRC-affiliated ministry', percent: 50 },
    { id: 'sch-3', name: 'Need-based scholarship', criteria: 'Demonstrated financial need with references', percent: 25 },
    { id: 'sch-4', name: 'Distance student grant', criteria: 'Distance-track students outside Ekiti', percent: 25 },
    { id: 'sch-5', name: 'Interfaith engagement award', criteria: 'Documented interfaith project or publication', percent: 75 },
  ]

  const scholarshipAwards: ScholarshipAwardRow[] = [
    { id: uid(), studentId: students[1].id, scholarshipId: 'sch-3', session: '2026/2027 First Semester', percent: 25, reason: 'Need-based award approved by the scholarship committee.' },
  ]

  const settings: SiteSettings = {
    announcementBar: 'Admissions open for Certificate, Diploma, Bachelor, Master, and PhD programmes.',
    contactEmail: 'admission.cctsrc@gmail.com',
    feeScheduleYear: new Date().getFullYear(),
    studentIdFormat: 'CCT/{YYYY}/{SEQ}',
    faq: [
      { q: 'Is CCTSRC accredited?', a: 'CCTSRC is accredited by IAATI (International Accrediting Association of Theological Institutions). Registration with the NUC, recognition by ACTS, and chaplaincy programme certification by the Nigerian Chaplaincy Council are in progress. Credentials are institutional — transferability is subject to the receiving institution\'s policies. Please review the Official Notice.' },
      { q: 'Is it recognized by the Federal Government?', a: 'CCTSRC is registered with the Corporate Affairs Commission (CAC) under CAMA as a non-profit interfaith educational institution. National accreditation (NUC) is in progress; see the Official Notice for the nature of qualifications awarded.' },
      { q: 'Is it affiliated with any university?', a: 'CCTSRC is affiliated with Triumphant Christian University of America (TCUA), USA, and partnered with La Plage Meta Verse, Abuja (professional certificates).' },
      { q: 'Is the certificate recognized in academic institutions?', a: 'Recognition varies by institution. CCTSRC credentials are institutional and transferability is not guaranteed — confirm with the institution you intend to transfer to, and review the Official Notice.' },
      { q: 'Which denominations accept it?', a: 'CCTSRC admits students of any religion or none — no doctrinal or religious test is required for admission to any programme.' },
      { q: 'What does it cost?', a: 'Tuition is fully subsidised; students pay only maintenance and service fees (registration, handouts, library, portal, ID). Five scholarships cover 25%–100% of maintenance fees. See the Fees page for the full schedule.' },
      { q: 'How are programmes delivered — online or on campus?', a: 'Every programme mixes residential study at the Ado-Ekiti campus with distance study via live Zoom classes, plus mandatory Campus/Online intensives in January, June and August. Exact dates are published annually on Eskooly.' },
      { q: 'Who can apply?', a: 'Students of any religion or none, male and female, without discrimination. Requirements vary by level; every applicant signs the Interfaith Ethics Pledge. See Admission Requirements for the full list.' },
    ],
  }

  const audit: AuditRow[] = [
    { id: uid(), at: daysAgo(30), actor: 'system', action: 'seed', entity: 'store', entityId: 'cct:admin:v1', detail: 'Demo admin data initialised' },
  ]

  return {
    students, grades, announcements, news, messages, access: [], sessions, unitLecturers, attendance,
    requests, invoices, payments, ledger, holds, installments, scholarships, scholarshipAwards,
    courseEdits: {}, customCourses: [], courseStudioMeta: {}, couponOverrides: {}, pronunciations: [], settings, audit,
  }
}

export function readAdmin(): AdminData {
  if (!canUseCanonicalLocalFallback()) {
    throw new CanonicalDataError('Admin local store is unavailable in supabase mode. Connect to the server and retry.')
  }
  const data = readJSON<Partial<AdminData> | null>(ADMIN_KEY, null)
  if (data && data.students && data.settings && data.audit) {
    // Backfill fields added after earlier seeds
    return {
      courseEdits: {}, customCourses: [], courseStudioMeta: {}, couponOverrides: {}, pronunciations: [],
      sessions: [], unitLecturers: [], attendance: [],
      requests: [], invoices: [], payments: [], ledger: [], holds: [],
      installments: [], scholarships: [], scholarshipAwards: [],
      ...data,
    } as AdminData
  }
  const fresh = seed()
  writeJSON(ADMIN_KEY, fresh)
  return fresh
}

export function writeAdmin(patch: Partial<AdminData>) {
  if (!canUseCanonicalLocalFallback()) {
    throw new CanonicalDataError('Cannot save to local admin store in supabase mode. Connect to the server and retry.')
  }
  const next = { ...readAdmin(), ...patch }
  writeJSON(ADMIN_KEY, next)
  return next
}

export function logAudit(actor: string, action: string, entity: string, entityId: string, detail?: string) {
  const data = readAdmin()
  const row: AuditRow = { id: uid(), at: new Date().toISOString(), actor, action, entity, entityId, detail }
  writeJSON(ADMIN_KEY, { ...data, audit: [row, ...data.audit].slice(0, 500) })
  return row
}

// ── Applications (shared with the public apply flow) ──────────────────────
export function readApplications(): ApplicationRow[] {
  if (!canUseCanonicalLocalFallback()) {
    throw new CanonicalDataError('Local applications store is unavailable in supabase mode. Connect to the server and retry.')
  }
  return readJSON<ApplicationRow[]>(APPLICATIONS_KEY, [])
}
export function writeApplications(rows: ApplicationRow[]) {
  if (!canUseCanonicalLocalFallback()) {
    throw new CanonicalDataError('Cannot save to local applications store in supabase mode. Connect to the server and retry.')
  }
  writeJSON(APPLICATIONS_KEY, rows)
}

// ── Orders: collected from every local user's data blob ───────────────────
export type AdminOrder = { id: string; date: string; total: number; userEmail: string; items: { courseId: string; title: string; priceNGN: number }[]; payment_status: 'demo' }

export function listAllOrders(): AdminOrder[] {
  const out: AdminOrder[] = []
  for (const key of storage.keys('lumen:v2:user:')) {
    const data = readJSON<{ orders?: AdminOrder[] } | null>(key, null)
    if (!data?.orders) continue
    const email = key.replace('lumen:v2:user:', '')
    for (const o of data.orders) out.push({ ...o, userEmail: o.userEmail || email })
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}
