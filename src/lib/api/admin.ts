import { supabase } from '../supabase/client'
import { canUseCanonicalLocalFallback } from '../dataGuard'
import { z } from 'zod'
import { readJSON } from '../storage'
import { ensureDemoAccount } from '../auth/seedDemo'
import { localRoleFor, setLocalRole } from '../auth/localRoles'
import { normalizeRole } from '../auth/roles'
import type { StaffRole, UserRole } from '../auth/roles'
import { checklistForLevel, dbStatusToLabel, formatStudentId, nextStudentSeq, reapplyAfter } from '../admissions'
import type { AdmissionClassification } from '../admissions'
import { incompleteDeadline } from '../academics'
import { computeTotal } from '../logic'
import { dueAt } from '../requests'
import {
  invoiceNumber, invoiceStatus, netAfterDiscount, receiptNumber, splitInstallments,
} from '../finance'
import { programmes } from '../../data/programmes'
import {
  readAdmin, writeAdmin, logAudit, readApplications, writeApplications, listAllOrders,
  APPLICATION_STATUSES,
  type AnnouncementRow, type AuditRow, type GradeRow, type MessageRow,
  type NewsRow, type SiteSettings, type StatusHistoryEntry, type StudentRow, type ApplicationRow, type AdminOrder, type AccessRow,
  type SessionRow, type LecturerAssignment, type AttendanceRow,
  type RequestRow, type InvoiceRow, type PaymentRow, type LedgerRow, type HoldRow,
  type InstallmentRow, type ScholarshipRow, type ScholarshipAwardRow, type PronunciationRow,
} from '../admin/store'

// ───────────────────────────────────────────────────────── helpers ────────
const uid = () => Math.random().toString(36).slice(2, 10)

// ─────────────────────────────────────────────────────── dashboard ────────
export async function fetchDashboardCounts(): Promise<{
  newApplications: number; students: number; publishedCourses: number; unreadMessages: number; orders: number;
  activeEnrollments: number; issuedCertificates: number; assessmentPassRate: number;
}> {
  if (supabase) {
    const [apps, students, courses, messages, orders, enrollments, certificates, attempts] = await Promise.all([
      supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'received'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('is_published', true),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
      supabase.from('course_access').select('id', { count: 'exact', head: true }),
      supabase.from('certificates').select('id', { count: 'exact', head: true }).eq('status', 'valid'),
      supabase.from('quiz_attempts').select('correct,checked').eq('checked', true).limit(2000),
    ])
    const attemptRows = (attempts.data || []) as any[]
    const checked = attemptRows.length
    const passed = attemptRows.filter(a => a.correct === true).length
    return {
      newApplications: apps.count ?? 0,
      students: students.count ?? 0,
      publishedCourses: courses.count ?? 0,
      unreadMessages: messages.count ?? 0,
      orders: orders.count ?? 0,
      activeEnrollments: enrollments.count ?? 0,
      issuedCertificates: certificates.count ?? 0,
      assessmentPassRate: checked ? Math.round((passed / checked) * 100) : 0,
    }
  }
  const data = readAdmin()
  const { courses } = await import('../../data/courses')
  const { catalogCourses } = await import('../admin/courseCms')
  const applications = readApplications()
  return {
    newApplications: applications.filter(a => a.status === 'Received').length,
    students: data.students.length,
    publishedCourses: catalogCourses(courses).filter(c => c.isPublished !== false).length,
    unreadMessages: data.messages.filter(m => m.status === 'new').length,
    orders: listAllOrders().length,
    activeEnrollments: 0,
    issuedCertificates: 0,
    assessmentPassRate: 0,
  }
}

// ────────────────────────────────────────────────────────── audit ─────────
export async function fetchAuditLog(limit = 100): Promise<AuditRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('audit_log')
      .select('id, actor, actor_email, action, entity, entity_id, detail, at')
      .order('at', { ascending: false }).limit(limit)
    if (error) throw error
    return (data ?? []).map((r: any): AuditRow => ({
      id: String(r.id),
      at: r.at,
      actor: r.actor_email || r.actor || 'system',
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id ?? '',
      detail: r.detail ?? undefined,
    }))
  }
  return readAdmin().audit.slice(0, limit)
}

export function recordAudit(actor: string, action: string, entity: string, entityId: string, detail?: string) {
  if (supabase) {
    // Fire-and-forget. audit_log.actor is the auth uid; actor_email keeps the
    // human address the dashboard displays. The insert policy admits staff only.
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession()
        const { error } = await supabase.from('audit_log').insert({
          actor: data.session?.user.id ?? null,
          actor_email: actor,
          action, entity, entity_id: entityId,
          detail: detail ?? null,
          at: new Date().toISOString(),
        })
        if (error) console.warn('audit_log insert skipped:', error.message)
      } catch { /* never break the user action on an audit failure */ }
    })()
    return
  }
  logAudit(actor, action, entity, entityId, detail)
}

// ───────────────────────────────────────────────────── applications ───────
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

/** Supabase row → ApplicationRow (display labels, §2.2 fields). */
function mapApplicationRow(r: any): ApplicationRow {
  return {
    id: r.id,
    ref: r.reference,
    status: dbStatusToLabel(r.status),
    programmeLevel: r.programme_level ?? '',
    specialization: r.specialization ?? '',
    mode: r.mode ?? '',
    name: r.name ?? '',
    email: r.email ?? '',
    phone: r.phone ?? '',
    location: r.location ?? '',
    education: typeof r.education === 'string' ? r.education : r.education ? JSON.stringify(r.education) : '',
    background: r.background ?? '',
    faith: r.faith_tradition ?? '',
    docs: Array.isArray(r.document_paths) ? r.document_paths.map(String) : [],
    acknowledged: !!r.notice_acknowledged_at,
    submittedAt: r.submitted_at,
    classification: (r.admission_classification as AdmissionClassification | null) ?? null,
    classificationNotes: r.classification_notes ?? null,
    decidedAt: r.decided_at ?? null,
    validUntil: r.valid_until ?? null,
    deniedUntil: r.denied_until ?? null,
  }
}

export async function listApplications(): Promise<ApplicationRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('applications').select('*').order('submitted_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(mapApplicationRow)
  }
  return readApplications()
}

export async function updateApplicationStatus(ref: string, status: ApplicationStatus, actor: string, note?: string) {
  if (supabase) {
    const { data, error } = await supabase.rpc('set_application_status', { ref_input: ref, status_input: status, note_input: note ?? null })
    if (error) throw error
    return data
  }
  const rows = readApplications()
  const row = rows.find(r => r.ref === ref)
  if (!row) throw new Error(`Application ${ref} not found`)
  const prev = row.status
  row.status = status
  // §2.2 denial: classified as denied, reapply allowed after one year.
  if (status === 'Denied') {
    row.classification = 'denied'
    row.deniedUntil = reapplyAfter(row.submittedAt)
    row.decidedAt = new Date().toISOString()
  }
  writeApplications(rows)
  logAudit(actor, 'application.status', 'application', ref, `${prev} → ${status}${note ? ` · ${note}` : ''}`)
  return row
}

export const statusSchema = z.object({ ref: z.string().min(1), status: z.enum(APPLICATION_STATUSES), note: z.string().optional() })

/**
 * Resolve uploaded document paths for display: signed URLs from the
 * `application-documents` bucket under Supabase, plain names in the
 * browser-local backend (files were never uploaded there).
 */
export async function documentUrls(paths: string[]): Promise<{ name: string; url: string | null }[]> {
  if (!paths.length) return []
  if (supabase) {
    const { data, error } = await supabase.storage.from('application-documents').createSignedUrls(paths, 600)
    if (error) return paths.map((p) => ({ name: p.split('/').pop() ?? p, url: null }))
    return paths.map((p, i) => ({ name: p.split('/').pop() ?? p, url: data?.[i]?.signedUrl ?? null }))
  }
  return paths.map((p) => ({ name: p, url: null }))
}

// ───────────────────────────────────── §2.1 checklist (per level) ─────────
export type ChecklistEntry = { key: string; label: string; done: boolean }

/** The §2.1 checklist for an application (Supabase persists ticks; local overlays them). */
export async function fetchChecklist(app: ApplicationRow): Promise<ChecklistEntry[]> {
  const base = checklistForLevel(app.programmeLevel)
  if (supabase) {
    if (!app.id) return base.map((i) => ({ ...i, done: false }))
    const { data, error } = await supabase.from('application_checklist').select('item_key, label, done').eq('application_id', app.id)
    if (error) throw error
    const byKey = new Map<string, ChecklistEntry>(
      (data ?? []).map((r: any) => [r.item_key, { key: r.item_key, label: r.label, done: !!r.done }]),
    )
    const merged = base.map((i) => byKey.get(i.key) ?? { ...i, done: false })
    // Keep any server-seeded items that aren't in the local level list.
    for (const row of (data ?? [])) {
      if (!base.some((i) => i.key === row.item_key)) {
        merged.push({ key: row.item_key, label: row.label, done: !!row.done })
      }
    }
    return merged
  }
  return base.map((i) => ({ ...i, done: !!app.checklistDone?.[i.key] }))
}

/** Tick/untick one §2.1 requirement. */
export async function setChecklistDone(app: ApplicationRow, item: ChecklistEntry, done: boolean, actor: string): Promise<void> {
  if (supabase) {
    if (!app.id) throw new Error(`Application ${app.ref} not found`)
    const { error } = await supabase
      .from('application_checklist')
      .upsert({ application_id: app.id, item_key: item.key, label: item.label, done }, { onConflict: 'application_id,item_key' })
    if (error) throw error
  } else {
    const rows = readApplications()
    const row = rows.find((r) => r.ref === app.ref)
    if (!row) throw new Error(`Application ${app.ref} not found`)
    row.checklistDone = { ...(row.checklistDone ?? {}), [item.key]: done }
    writeApplications(rows)
  }
  recordAudit(actor, 'application.checklist', 'application', app.ref, `${item.key}: ${done ? 'satisfied' : 'not satisfied'}`)
}

export type AdmitOptions = { programme?: string; classification?: AdmissionClassification; notes?: string }
export type AdmitResult = StudentRow & { claimCode?: string | null; claimExpiresAt?: string | null; linked?: boolean }

/** Admit: mark the application admitted (§2.2 classification) and create the student record with a generated ID. */
export async function admitApplication(ref: string, actor: string, opts: AdmitOptions = {}): Promise<AdmitResult> {
  const classification: AdmissionClassification =
    opts.classification && opts.classification !== 'denied' ? opts.classification : 'unconditional'
  const notes = opts.notes?.trim() || null

  if (supabase) {
    const { data: app, error: findError } = await supabase
      .from('applications')
      .select('id, reference, name, email, programme_level, specialization')
      .eq('reference', ref)
      .maybeSingle()
    if (findError) throw findError
    if (!app) throw new Error(`Application ${ref} not found`)
    const { data, error } = await supabase.rpc('admit_application', {
      p_app_id: app.id, p_classification: classification, p_notes: notes,
    })
    if (error) throw error
    const payload = (data ?? {}) as any
    const studentId = String(payload.student_id ?? payload.studentId ?? '')
    const claimCode = payload.claim_code ?? null
    const claimExpiresAt = payload.claim_expires_at ?? null
    const linked = Boolean(payload.linked)
    return {
      id: studentId, code: studentId,
      name: app.name ?? '', email: app.email ?? '',
      programme: opts.programme || `${app.programme_level ?? ''} programme${app.specialization ? ` — ${app.specialization}` : ''}`,
      level: app.programme_level ?? '', status: 'active',
      admittedAt: new Date().toISOString(), sourceRef: ref,
      track: 'residential', studyMode: 'full_time',
      history: [{ at: new Date().toISOString(), from: null, to: 'active', note: `Admitted (${classification})` }],
      linked, claimCode, claimExpiresAt,
    } as AdmitResult
  }

  const rows = readApplications()
  const app = rows.find(r => r.ref === ref)
  if (!app) throw new Error(`Application ${ref} not found`)
  const data = readAdmin()
  const now = new Date().toISOString()
  const studentId = formatStudentId(data.settings.studentIdFormat, nextStudentSeq(data.students.map((s) => s.id)))
  const student: StudentRow = {
    id: studentId, name: app.name, email: app.email,
    programme: opts.programme || `${app.programmeLevel} programme${app.specialization ? ` — ${app.specialization}` : ''}`,
    level: app.programmeLevel, status: 'active', admittedAt: now, sourceRef: app.ref,
    track: 'residential', studyMode: 'full_time',
    history: [{ at: now, from: null, to: 'active', note: `Admitted (${classification})` }],
    linked: true,
  }
  writeAdmin({ students: [student, ...data.students] })
  const updated = rows.map(r => (r.ref === ref
    ? { ...r, status: 'Admitted', classification, classificationNotes: notes ?? r.classificationNotes ?? null, decidedAt: now }
    : r))
  writeApplications(updated)
  logAudit(actor, 'application.admit', 'student', studentId,
    `${app.name} admitted from ${ref} (${classification}${notes ? `: ${notes}` : ''})`)
  return student as AdmitResult
}

// ──────────────────────────────────────────────────────── students ────────
export type StudentPatch = Partial<Pick<StudentRow, 'programme' | 'level' | 'status' | 'name' | 'email' | 'track' | 'advisor' | 'studyMode'>> & {
  /** Note recorded with a status change (reactivation / leave of absence, §3.4). */
  statusNote?: string
}

export async function listStudents(): Promise<StudentRow[]> {
  if (supabase) {
    // Prefer students table (004 claim-link flow); fall back to profiles for legacy envs.
    const [studentsRes, profilesRes, programmesRes, historyRes] = await Promise.all([
      supabase.from('students').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false }),
      supabase.from('programmes').select('id, name'),
      supabase.from('student_status_history').select('user_id, from_status, to_status, note, created_at').order('created_at', { ascending: true }),
    ])
    if (programmesRes.error) throw programmesRes.error
    if (historyRes.error) throw historyRes.error
    const progNames = new Map<string, string>((programmesRes.data ?? []).map((p: any) => [p.id, p.name]))
    const historyByUser = new Map<string, StatusHistoryEntry[]>()
    for (const h of (historyRes.data ?? [])) {
      const list = historyByUser.get(h.user_id) ?? []
      list.push({ at: h.created_at, from: h.from_status, to: h.to_status, note: h.note ?? undefined })
      historyByUser.set(h.user_id, list)
    }
    if (!studentsRes.error && Array.isArray(studentsRes.data)) {
      return (studentsRes.data ?? []).map((s: any): StudentRow => ({
        id: String(s.id),
        code: s.student_id ?? undefined,
        name: s.full_name || (s.email || '').split('@')[0] || 'Student',
        email: s.email ?? '',
        programme: s.programme_id ? progNames.get(s.programme_id) ?? '' : '',
        level: s.level ?? '',
        status: (s.status ?? 'active') as StudentRow['status'],
        admittedAt: s.created_at,
        track: (s.track ?? 'residential') as StudentRow['track'],
        advisor: s.advisor ?? '',
        studyMode: (s.study_mode ?? 'full_time') as StudentRow['studyMode'],
        history: historyByUser.get(s.linked_user_id ?? s.id) ?? [],
        linked: Boolean(s.linked_user_id),
        linkedUserId: s.linked_user_id ?? null,
        applicationId: s.application_id ?? null,
      }))
    }
    if (profilesRes.error) throw profilesRes.error
    return (profilesRes.data ?? []).map((p: any): StudentRow => ({
      id: p.id,
      code: p.student_id ?? undefined,
      name: p.full_name || (p.email || '').split('@')[0] || 'Student',
      email: p.email ?? '',
      programme: p.programme_id ? progNames.get(p.programme_id) ?? '' : '',
      level: p.level ?? '',
      status: (p.academic_status ?? 'active') as StudentRow['status'],
      admittedAt: p.created_at,
      track: (p.track ?? 'residential') as StudentRow['track'],
      advisor: p.advisor ?? '',
      studyMode: (p.study_mode ?? 'full_time') as StudentRow['studyMode'],
      history: historyByUser.get(p.id) ?? [],
      linked: true,
      linkedUserId: p.id,
    }))
  }
  return readAdmin().students
}

export async function updateStudent(id: string, patch: StudentPatch, actor: string) {
  const { statusNote, ...rest } = patch
  if (supabase) {
    const row: Record<string, unknown> = {}
    if (rest.name !== undefined) row.full_name = rest.name
    if (rest.email !== undefined) row.email = rest.email
    if (rest.level !== undefined) row.level = rest.level
    if (rest.track !== undefined) row.track = rest.track
    if (rest.advisor !== undefined) row.advisor = rest.advisor
    if (rest.studyMode !== undefined) row.study_mode = rest.studyMode
    if (rest.status !== undefined) {
      row.academic_status = rest.status
      row.academic_status_reason = statusNote ?? null // trigger writes the history row (§3.4)
    }
    if (rest.programme !== undefined) {
      const { data: progs, error: pErr } = await supabase.from('programmes').select('id, name')
      if (pErr) throw pErr
      const match = (progs ?? []).find((p: any) => (p.name || '').trim().toLowerCase() === rest.programme!.trim().toLowerCase())
      if (!match) throw new Error(`Unknown programme “${rest.programme}” — add it in Academics first`)
      row.programme_id = match.id
    }
    if (!Object.keys(row).length) return
    const { error } = await supabase.from('profiles').update(row).eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    const now = new Date().toISOString()
    writeAdmin({ students: data.students.map(s => {
      if (s.id !== id) return s
      const next: StudentRow = { ...s, ...rest }
      if (rest.status && rest.status !== s.status) {
        // §3.4 history — chronological, newest appended.
        next.history = [...(s.history ?? []), { at: now, from: s.status, to: rest.status, note: statusNote }]
      }
      return next
    }) })
  }
  const parts = Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')
  recordAudit(actor, 'student.update', 'student', id, parts)
}

// ──────────────────────────────────────────────────────── grades ──────────
export const gradeSchema = z.object({
  studentId: z.string().min(1), session: z.string().min(1), unitCode: z.string().min(1),
  unitTitle: z.string().min(1), units: z.number().min(0),
  ca: z.number().min(0).max(100), exam: z.number().min(0).max(100), published: z.boolean(),
  /** W / I / AU (§3.12) — omitted for scored grades, which derive their letter. */
  letter: z.string().optional(),
  gradedAt: z.string().optional(),
})

const GRADE_SELECT =
  'id, user_id, ca_score, exam_score, total, letter, incomplete_deadline, status, updated_at, ' +
  'units:unit_id(code,title,credit_units), academic_sessions:session_id(name)'

function mapGradeRow(r: any): GradeRow {
  return {
    id: r.id,
    studentId: r.user_id ?? '',
    session: r.academic_sessions?.name ?? '',
    unitCode: r.units?.code ?? '',
    unitTitle: r.units?.title ?? '',
    units: Number(r.units?.credit_units ?? 0),
    ca: Number(r.ca_score ?? 0),
    exam: Number(r.exam_score ?? 0),
    published: r.status === 'published',
    letter: r.letter ?? undefined,
    gradedAt: r.incomplete_deadline ?? r.updated_at ?? undefined,
  }
}

export async function listGrades(session?: string): Promise<GradeRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('grades').select(GRADE_SELECT).order('id')
    if (error) throw error
    const rows = (data ?? []).map(mapGradeRow)
    return session ? rows.filter((g) => g.session === session) : rows
  }
  const rows = readAdmin().grades
  return session ? rows.filter(g => g.session === session) : rows
}

/** Resolve the foreign keys a flat grade row needs in Supabase (creating units/sessions on first use). */
async function resolveGradeRefs(parsed: z.infer<typeof gradeSchema>) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: user, error: userErr } = await supabase.from('profiles').select('id').eq('id', parsed.studentId).maybeSingle()
  if (userErr) throw userErr
  if (!user) throw new Error('Unknown student — reload the page and try again')

  let { data: unit } = await supabase.from('units').select('id').eq('code', parsed.unitCode).maybeSingle()
  if (!unit) {
    const { data: created, error } = await supabase
      .from('units')
      .upsert({ code: parsed.unitCode, title: parsed.unitTitle, credit_units: parsed.units }, { onConflict: 'code' })
      .select('id').single()
    if (error) throw error
    unit = created
  }

  let { data: sess } = await supabase.from('academic_sessions').select('id').eq('name', parsed.session).maybeSingle()
  if (!sess) {
    const { data: created, error } = await supabase
      .from('academic_sessions')
      .insert({ name: parsed.session, semester: parsed.session.toLowerCase().includes('second') ? 2 : 1 })
      .select('id').single()
    if (error) throw error
    sess = created
  }
  return { userId: user.id, unitId: unit.id, sessionId: sess.id }
}

export async function saveGrade(row: Omit<GradeRow, 'id'> & { id?: string }, actor: string) {
  const parsed = gradeSchema.parse(row)
  if (supabase) {
    const refs = await resolveGradeRefs(parsed)
    const payload = {
      unit_id: refs.unitId, user_id: refs.userId, session_id: refs.sessionId,
      ca_score: parsed.ca, exam_score: parsed.exam,
      total: computeTotal(parsed.ca, parsed.exam),
      letter: parsed.letter ?? null,
      status: parsed.published ? 'published' : 'draft',
      incomplete_deadline: parsed.letter === 'I'
        ? incompleteDeadline(new Date().toISOString()).slice(0, 10)
        : null,
    }
    const { error } = row.id
      ? await supabase.from('grades').update(payload).eq('id', row.id)
      : await supabase.from('grades').upsert(payload, { onConflict: 'unit_id,user_id,session_id' })
    if (error) throw error
  } else {
    const data = readAdmin()
    const id = row.id ?? uid()
    const existing = data.grades.find(g => g.id === id)
    const next: GradeRow = { ...parsed, id, published: parsed.published, gradedAt: parsed.gradedAt ?? new Date().toISOString() }
    writeAdmin({ grades: existing ? data.grades.map(g => (g.id === id ? next : g)) : [...data.grades, next] })
    row.id = id
  }
  recordAudit(actor, row.id ? 'grade.update' : 'grade.create', 'grade', `${parsed.unitCode}/${parsed.studentId}`,
    `${parsed.letter ? `${parsed.letter} · ` : ''}CA ${parsed.ca} + Exam ${parsed.exam}${parsed.published ? ' (published)' : ' (draft)'}`)
}

export async function publishGrades(ids: string[], published: boolean, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('grades').update({ status: published ? 'published' : 'draft' }).in('id', ids)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ grades: data.grades.map(g => (ids.includes(g.id) ? { ...g, published } : g)) })
  }
  recordAudit(actor, published ? 'grade.publish' : 'grade.unpublish', 'grade', ids.join(',').slice(0, 120), `${ids.length} grade(s) ${published ? 'published' : 'unpublished'}`)
}

export async function deleteGrade(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('grades').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ grades: data.grades.filter(g => g.id !== id) })
  }
  recordAudit(actor, 'grade.delete', 'grade', id)
}

/** Every session name the grade book can use (backfill for older stores). */
export const gradeSessions = ['2025/2026 First Semester', '2025/2026 Second Semester', '2026/2027 First Semester', '2026/2027 Second Semester'] as const

// ──────────────────────────────── academics: sessions ─────────────────────
export async function listSessions(): Promise<SessionRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('academic_sessions').select('*').order('start_date', { ascending: false })
    if (error) throw error
    return (data ?? []).map((s: any): SessionRow => ({
      id: s.id, name: s.name, semester: s.semester === 2 ? 2 : 1,
      startDate: s.start_date ?? '', endDate: s.end_date ?? '', isCurrent: !!s.is_current,
    }))
  }
  const seeded = readAdmin().sessions
  return seeded.length ? seeded : gradeSessions.map((name, i): SessionRow => ({
    id: `sess-${i}`, name, semester: (i % 2 === 0 ? 1 : 2) as 1 | 2,
    startDate: '', endDate: '', isCurrent: false,
  }))
}

export async function saveSession(row: Omit<SessionRow, 'id'> & { id?: string }, actor: string) {
  if (supabase) {
    const payload = {
      name: row.name, semester: row.semester, start_date: row.startDate || null,
      end_date: row.endDate || null, is_current: row.isCurrent,
    }
    const { error } = row.id
      ? await supabase.from('academic_sessions').update(payload).eq('id', row.id)
      : await supabase.from('academic_sessions').insert(payload)
    if (error) throw error
  } else {
    const data = readAdmin()
    const id = row.id ?? uid()
    const next: SessionRow = { ...row, id }
    const exists = data.sessions.some((s) => s.id === id)
    let sessions = exists ? data.sessions.map((s) => (s.id === id ? next : s)) : [next, ...data.sessions]
    if (row.isCurrent) {
      // Only one session may be current.
      sessions = sessions.map((s) => (s.id === id ? s : { ...s, isCurrent: false }))
    }
    writeAdmin({ sessions })
  }
  recordAudit(actor, row.id ? 'session.update' : 'session.create', 'academic_sessions', row.name,
    `${row.name} (${row.startDate || '?'} → ${row.endDate || '?'})`)
}

// ───────────────────────────── academics: units & lecturers ───────────────
export type UnitRow = {
  key: string; code: string; title: string; credits: number
  programmeSlug: string; programmeName: string; level: string; term: string
}

/** Units from the prospectus curriculum (src/data/programmes.ts). */
export function catalogueUnits(): UnitRow[] {
  const out: UnitRow[] = []
  const seen = new Set<string>()
  for (const p of programmes) {
    const blocks: { label: string; courses: [string, string, number][] }[] = [
      ...(p.curriculum ?? []), ...(p.categories ?? []),
    ]
    for (const block of blocks) {
      for (const [code, title, credits] of block.courses ?? []) {
        const key = `${p.slug}:${code}`
        if (seen.has(key)) continue
        seen.add(key)
        out.push({
          key, code, title, credits: Number(credits || 0),
          programmeSlug: p.slug, programmeName: p.name, level: p.level, term: block.label,
        })
      }
    }
  }
  return out
}

export async function listUnits(programmeSlug?: string): Promise<UnitRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('units').select('id, code, title, credit_units, level, programmes:programme_id(slug, name, level)')
      .order('code')
    if (error) throw error
    const rows = (data ?? []).map((u: any): UnitRow => ({
      key: u.id, code: u.code, title: u.title, credits: Number(u.credit_units ?? 0),
      programmeSlug: u.programmes?.slug ?? '', programmeName: u.programmes?.name ?? '',
      level: u.programmes?.level ?? u.level ?? '', term: u.level ?? '',
    }))
    return programmeSlug ? rows.filter((u) => u.programmeSlug === programmeSlug) : rows
  }
  const rows = catalogueUnits()
  return programmeSlug ? rows.filter((u) => u.programmeSlug === programmeSlug) : rows
}

export async function listLecturerAssignments(): Promise<LecturerAssignment[]> {
  if (supabase) {
    const [{ data: ul, error }, { data: profiles }] = await Promise.all([
      supabase.from('unit_lecturers').select('unit_id, lecturer_id, units:unit_id(code,title,programme_id)'),
      supabase.from('profiles').select('id, email'),
    ])
    if (error) throw error
    const profMap = new Map((profiles ?? []).map(p => [p.id, p.email]))
    return (ul ?? []).map((r: any): LecturerAssignment => ({
      unitKey: r.unit_id, code: r.units?.code ?? '', title: r.units?.title ?? '',
      programmeSlug: '', lecturerEmail: profMap.get(r.lecturer_id) ?? '',
    }))
  }
  return readAdmin().unitLecturers
}

export async function assignLecturer(row: { unitKey: string; code: string; title: string; programmeSlug: string; lecturerEmail: string }, actor: string) {
  const email = row.lecturerEmail.trim().toLowerCase()
  if (!email) throw new Error('Choose a lecturer first')
  if (supabase) {
    const { data: profile, error: pErr } = await supabase.from('profiles').select('id').eq('email', email).maybeSingle()
    if (pErr) throw pErr
    if (!profile) throw new Error(`No account found for ${email} — they must sign up first`)
    // The unit may not exist yet (catalogue-only curricula) — create it.
    let unitId = row.unitKey
    const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(row.unitKey)
    if (!looksLikeUuid) {
      const { data: unit } = await supabase.from('units').select('id').eq('code', row.code).maybeSingle()
      if (unit) unitId = unit.id
      else {
        const { data: created, error } = await supabase.from('units')
          .upsert({ code: row.code, title: row.title }, { onConflict: 'code' }).select('id').single()
        if (error) throw error
        unitId = created.id
      }
    }
    const { error } = await supabase.from('unit_lecturers').upsert(
      { unit_id: unitId, lecturer_id: profile.id }, { onConflict: 'unit_id,lecturer_id,session_id' },
    )
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({
      unitLecturers: [
        ...data.unitLecturers.filter((a) => a.unitKey !== row.unitKey),
        { ...row, lecturerEmail: email },
      ],
    })
  }
  recordAudit(actor, 'unit.lecturer.assign', 'unit_lecturers', row.code, `${row.code} → ${email}`)
}

export async function removeLecturer(unitKey: string, code: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('unit_lecturers').delete().eq('unit_id', unitKey)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ unitLecturers: data.unitLecturers.filter((a) => a.unitKey !== unitKey) })
  }
  recordAudit(actor, 'unit.lecturer.remove', 'unit_lecturers', code, `Lecturer removed from ${code}`)
}

/** Units a lecturer is assigned to (empty array = every unit, for other roles). */
export function assignedUnitCodes(rows: LecturerAssignment[], email: string): string[] | null {
  const mine = rows.filter((r) => r.lecturerEmail.toLowerCase() === (email || '').toLowerCase()).map((r) => r.code)
  return mine.length ? mine : null
}

// ───────────────────────────────────────────── attendance ─────────────────
const attendanceSchema = z.object({
  studentId: z.string().min(1), unitCode: z.string().min(1), date: z.string().min(1),
  status: z.enum(['present', 'absent', 'excused', 'late']),
})

export async function listAttendance(filter?: { unitCode?: string; date?: string }): Promise<AttendanceRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('attendance_records')
      .select('id, date, status, user_id, units:unit_id(code)')
      .order('date', { ascending: false })
    if (error) throw error
    let rows = (data ?? []).map((r: any): AttendanceRow => ({
      id: r.id, studentId: r.user_id, unitCode: r.units?.code ?? '', date: String(r.date).slice(0, 10),
      status: r.status as AttendanceRow['status'],
    }))
    if (filter?.unitCode) rows = rows.filter((r) => r.unitCode === filter.unitCode)
    if (filter?.date) rows = rows.filter((r) => r.date === filter.date)
    return rows
  }
  let rows = readAdmin().attendance
  if (filter?.unitCode) rows = rows.filter((r) => r.unitCode === filter.unitCode)
  if (filter?.date) rows = rows.filter((r) => r.date === filter.date)
  return rows
}

/** Save a whole marking sheet (one row per student) — upserts by student/unit/date. */
export async function saveAttendance(rows: z.infer<typeof attendanceSchema>[], actor: string, sessionId?: string) {
  if (!rows.length) return
  const parsed = rows.map((r) => attendanceSchema.parse(r))
  if (supabase) {
    const { data: units } = await supabase.from('units').select('id, code')
    const byCode = new Map<string, string>((units ?? []).map((u: any) => [u.code, u.id]))
    const { data: sess } = await supabase.from('academic_sessions').select('id').eq('name', sessionId ?? '').maybeSingle()
    for (const r of parsed) {
      const unitId = byCode.get(r.unitCode)
      if (!unitId) throw new Error(`Unit ${r.unitCode} is not in the database yet — assign it in Academics first`)
      const payload = { unit_id: unitId, user_id: r.studentId, date: r.date, status: r.status, session_id: sess?.id ?? null }
      const { error } = await supabase.from('attendance_records').upsert(payload, { onConflict: 'unit_id,user_id,date' })
      if (error) throw error
    }
  } else {
    const data = readAdmin()
    const next = [...data.attendance]
    for (const r of parsed) {
      const idx = next.findIndex((a) => a.studentId === r.studentId && a.unitCode === r.unitCode && a.date === r.date)
      const row: AttendanceRow = { id: idx >= 0 ? next[idx].id : uid(), ...r }
      if (idx >= 0) next[idx] = row
      else next.push(row)
    }
    writeAdmin({ attendance: next })
  }
  const codes = [...new Set(parsed.map((r) => r.unitCode))]
  const counts = parsed.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {})
  recordAudit(actor, 'attendance.save', 'attendance_records', codes.join(','),
    `${parsed.length} mark(s) — ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ')}`)
}

export async function deleteAttendance(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('attendance_records').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ attendance: data.attendance.filter((a) => a.id !== id) })
  }
  recordAudit(actor, 'attendance.delete', 'attendance_records', id)
}

// ───────────────────────────────────────────────────── requests ───────────
const requestDecisionSchema = z.object({
  status: z.enum(['under_review', 'approved', 'denied']),
  notes: z.string().trim().max(2000).optional(),
})
const requestSubmitSchema = z.object({
  type: z.enum(['add_drop', 'excused_absence', 'appeal', 'extension', 'transcript']),
  subject: z.string().trim().min(1, 'Enter a subject').max(300),
  details: z.string().trim().max(4000).default(''),
})

export async function listRequests(): Promise<RequestRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('student_requests')
      .select('id, user_id, request_type, subject, details, status, handler_id, decision_notes, submitted_at, decided_at')
      .order('submitted_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): RequestRow => ({
      id: String(r.id), studentId: r.user_id, type: r.request_type,
      subject: r.subject ?? '', details: r.details ?? '',
      status: r.status as RequestRow['status'],
      submittedAt: r.submitted_at, decidedAt: r.decided_at ?? undefined,
      decisionNotes: r.decision_notes ?? undefined, handlerId: r.handler_id ?? undefined,
    }))
  }
  return [...readAdmin().requests].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
}

/** Registrar/super-admin decision — records status, notes, decision time and handler (§3.15). */
export async function decideRequest(id: string, patch: z.infer<typeof requestDecisionSchema>, actor: string) {
  const parsed = requestDecisionSchema.parse(patch)
  const decidedAt = parsed.status === 'under_review' ? null : new Date().toISOString()
  if (supabase) {
    const { data: auth } = await supabase.auth.getSession()
    const { error } = await supabase.from('student_requests').update({
      status: parsed.status,
      decision_notes: parsed.notes ?? null,
      decided_at: decidedAt,
      handler_id: auth.session?.user.id ?? null,
    }).eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    const row = data.requests.find((r) => r.id === id)
    if (!row) throw new Error('Request not found')
    writeAdmin({
      requests: data.requests.map((r) => (r.id === id
        ? { ...r, status: parsed.status, decisionNotes: parsed.notes ?? r.decisionNotes, decidedAt: decidedAt ?? undefined, handlerId: actor }
        : r)),
    })
  }
  recordAudit(actor, 'request.decide', 'student_requests', id,
    `${parsed.status}${parsed.notes ? ` — ${parsed.notes}` : ''}`)
}

/** Portal submit — Supabase uses the signed-in uid (RLS) and the §3.15 due date;
 *  the local backend stores against the passed student id. */
export async function submitRequest(
  input: z.infer<typeof requestSubmitSchema>,
  actor: string,
  studentId?: string,
): Promise<void> {
  const parsed = requestSubmitSchema.parse(input)
  const due = dueAt(parsed.type, new Date().toISOString())
  if (supabase) {
    const uid = await authUserId()
    if (!uid) throw new Error('You must be signed in to submit a request')
    const { error } = await supabase.from('student_requests').insert({
      user_id: uid,
      request_type: parsed.type, subject: parsed.subject, details: parsed.details,
      status: 'submitted', due_at: due,
    })
    if (error) throw error
  } else {
    const data = readAdmin()
    const row: RequestRow = {
      id: uid(), studentId: studentId ?? actor, type: parsed.type,
      subject: parsed.subject, details: parsed.details,
      status: 'submitted', submittedAt: new Date().toISOString(),
    }
    writeAdmin({ requests: [row, ...data.requests] })
  }
  recordAudit(actor, 'request.submit', 'student_requests', parsed.type, parsed.subject)
}

/** Student withdrawal of their own open request. */
export async function withdrawRequest(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('student_requests')
      .update({ status: 'withdrawn', decided_at: null, decision_notes: null, handler_id: null })
      .eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({
      requests: data.requests.map((r) => (r.id === id
        ? { ...r, status: 'withdrawn' as const, decidedAt: new Date().toISOString() }
        : r)),
    })
  }
  recordAudit(actor, 'request.withdraw', 'student_requests', id)
}

// ─────────────────────────────────────────────────────── finance ──────────
async function authUserId(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

/** Outstanding balance per the §3.5 rule mirrored by sync_balance_hold():  */
function localBalance(data: ReturnType<typeof readAdmin>, studentId: string): number {
  const invoiced = data.invoices
    .filter((i) => i.studentId === studentId && i.status !== 'void')
    .reduce((s, i) => s + i.total, 0)
  const paid = data.payments.filter((p) => p.studentId === studentId).reduce((s, p) => s + p.amount, 0)
  return invoiced - paid
}

/** Mirror of the sync_balance_hold() trigger: balance sets the hold, clearing it releases it. */
function syncLocalHold(data: ReturnType<typeof readAdmin>, studentId: string, actor: string): HoldRow[] {
  const holds = [...data.holds]
  const outstanding = localBalance(data, studentId) > 0
  const active = holds.find((h) => h.studentId === studentId && h.active)
  if (outstanding && !active) {
    holds.unshift({ id: uid(), studentId, reason: 'Outstanding balance', active: true, placedAt: new Date().toISOString(), placedBy: actor })
  } else if (!outstanding && active && active.reason === 'Outstanding balance') {
    return holds.map((h) => (h.id === active.id ? { ...h, active: false, releasedAt: new Date().toISOString() } : h))
  }
  return holds
}

export async function listInvoices(): Promise<InvoiceRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('invoices')
      .select('id, number, user_id, title, subtotal, discount, total, paid, due_date, status, notes, created_at')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): InvoiceRow => ({
      id: String(r.id), number: r.number, studentId: r.user_id, title: r.title,
      lines: [], subtotal: Number(r.subtotal), discount: Number(r.discount),
      total: Number(r.total), paid: Number(r.paid), dueDate: r.due_date ?? '',
      status: r.status as InvoiceRow['status'], notes: r.notes ?? undefined,
      createdAt: r.created_at,
    }))
  }
  return [...readAdmin().invoices].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

const invoiceSchema = z.object({
  id: z.string().optional(),
  number: z.string().trim().min(3),
  studentId: z.string().min(1),
  title: z.string().trim().min(1, 'Enter a title'),
  lines: z.array(z.object({ label: z.string().trim().min(1), amount: z.number().nonnegative() })).default([]),
  subtotal: z.number().nonnegative(),
  discount: z.number().nonnegative().default(0),
  dueDate: z.string().default(''),
  notes: z.string().trim().max(2000).optional(),
})

/** Create or edit an invoice; new invoices post a ledger charge (§3.5). */
export async function saveInvoice(row: z.infer<typeof invoiceSchema>, actor: string): Promise<void> {
  const parsed = invoiceSchema.parse(row)
  const total = netAfterDiscount(parsed.subtotal, parsed.discount)
  const isNew = !parsed.id

  if (supabase) {
    const payload: Record<string, unknown> = {
      number: parsed.number, user_id: parsed.studentId, title: parsed.title,
      subtotal: parsed.subtotal, discount: parsed.discount, total,
      due_date: parsed.dueDate || null, notes: parsed.notes ?? null,
      status: 'unpaid', created_by: await authUserId(),
    }
    let invoiceId = parsed.id
    if (isNew) {
      const { data, error } = await supabase.from('invoices').insert(payload).select('id').single()
      if (error) throw error
      invoiceId = String(data.id)
      const { error: ledErr } = await supabase.from('ledger_entries').insert({
        user_id: parsed.studentId, invoice_id: invoiceId, entry_type: 'charge',
        amount: total, description: `Invoiced — ${parsed.title} (${parsed.number})`,
      })
      if (ledErr) console.warn('ledger charge skipped:', ledErr.message)
    } else {
      const { data: prev, error: prevErr } = await supabase.from('invoices').select('total').eq('id', parsed.id).maybeSingle()
      if (prevErr) throw prevErr
      const diff = total - Number(prev?.total ?? total)
      const { error } = await supabase.from('invoices').update(payload).eq('id', parsed.id)
      if (error) throw error
      if (diff !== 0) {
        const { error: ledErr } = await supabase.from('ledger_entries').insert({
          user_id: parsed.studentId, invoice_id: parsed.id, entry_type: 'adjustment',
          amount: diff, description: `Invoice ${parsed.number} total adjusted`,
        })
        if (ledErr) console.warn('ledger adjustment skipped:', ledErr.message)
      }
    }
  } else {
    const data = readAdmin()
    const seq = data.invoices.filter((i) => i.number.includes(`/${new Date().getFullYear()}/`)).length + 1
    const next: InvoiceRow = {
      id: parsed.id ?? uid(),
      number: parsed.number || invoiceNumber(new Date().getFullYear(), seq),
      studentId: parsed.studentId, title: parsed.title, lines: parsed.lines,
      subtotal: parsed.subtotal, discount: parsed.discount, total, paid: 0,
      dueDate: parsed.dueDate, status: 'unpaid', notes: parsed.notes,
      createdAt: new Date().toISOString(),
    }
    const invoices = parsed.id
      ? data.invoices.map((i) => (i.id === parsed.id ? { ...next, paid: i.paid, status: i.status, createdAt: i.createdAt } : i))
      : [next, ...data.invoices]
    const prevTotal = parsed.id ? data.invoices.find((i) => i.id === parsed.id)?.total ?? total : null
    const ledger = [...data.ledger]
    if (isNew) {
      ledger.unshift({ id: uid(), studentId: parsed.studentId, invoiceId: next.id, entryType: 'charge', amount: total, description: `Invoiced — ${parsed.title} (${next.number})`, at: new Date().toISOString() })
    } else if (prevTotal !== null && prevTotal !== total) {
      ledger.unshift({ id: uid(), studentId: parsed.studentId, invoiceId: next.id, entryType: 'adjustment', amount: total - prevTotal, description: `Invoice ${next.number} total adjusted`, at: new Date().toISOString() })
    }
    const holds = syncLocalHold({ ...data, invoices, ledger }, parsed.studentId, actor)
    writeAdmin({ invoices, ledger, holds })
  }
  recordAudit(actor, isNew ? 'invoice.create' : 'invoice.update', 'invoices', parsed.id ?? parsed.number,
    `${parsed.title} — ₦${total.toLocaleString()}`)
}

export async function listPayments(): Promise<PaymentRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('payments')
      .select('id, invoice_id, user_id, amount, paid_at, reference, receipt_number, method, notes')
      .order('paid_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): PaymentRow => ({
      id: String(r.id), invoiceId: r.invoice_id ?? '', studentId: r.user_id,
      amount: Number(r.amount), paidAt: String(r.paid_at).slice(0, 10),
      reference: r.reference ?? '', receiptNumber: r.receipt_number ?? '',
      method: r.method as PaymentRow['method'], notes: r.notes ?? undefined,
      recordedBy: '',
    }))
  }
  return [...readAdmin().payments].sort((a, b) => b.paidAt.localeCompare(a.paidAt))
}

const paymentSchema = z.object({
  invoiceId: z.string().min(1, 'Choose an invoice'),
  studentId: z.string().min(1),
  amount: z.number().positive('Payment must be above zero'),
  method: z.enum(['bank_transfer', 'cash', 'pos', 'cheque', 'other']),
  reference: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(1000).optional(),
})

/** Record a manual payment — issues the next receipt number and (locally)  */
/** keeps invoice.paid, the ledger and the balance hold in step with it.     */
export async function recordPayment(input: z.infer<typeof paymentSchema>, actor: string): Promise<PaymentRow> {
  const parsed = paymentSchema.parse(input)
  const year = new Date().getFullYear()

  let seq: number
  if (supabase) {
    const { count, error: countErr } = await supabase
      .from('payments').select('id', { count: 'exact', head: true })
      .like('receipt_number', `CCT/RCPT/${year}/%`)
    if (countErr) throw countErr
    seq = (count ?? 0) + 1
  } else {
    seq = readAdmin().payments.filter((p) => p.receiptNumber.includes(`/${year}/`)).length + 1
  }
  const rcpt = receiptNumber(year, seq)

  if (supabase) {
    const { data, error } = await supabase.from('payments').insert({
      invoice_id: parsed.invoiceId, user_id: parsed.studentId, amount: parsed.amount,
      paid_at: new Date().toISOString().slice(0, 10),
      reference: parsed.reference || null, receipt_number: rcpt,
      method: parsed.method, notes: parsed.notes ?? null,
      recorded_by: await authUserId(),
    }).select('id').single()
    if (error) throw error
    recordAudit(actor, 'payment.record', 'payments', rcpt, `₦${parsed.amount.toLocaleString()} via ${parsed.method}`)
    return {
      id: String(data.id), invoiceId: parsed.invoiceId, studentId: parsed.studentId,
      amount: parsed.amount, paidAt: new Date().toISOString().slice(0, 10),
      reference: parsed.reference, receiptNumber: rcpt, method: parsed.method,
      notes: parsed.notes, recordedBy: actor,
    }
  }

  const data = readAdmin()
  const payment: PaymentRow = {
    id: uid(), invoiceId: parsed.invoiceId, studentId: parsed.studentId,
    amount: parsed.amount, paidAt: new Date().toISOString().slice(0, 10),
    reference: parsed.reference, receiptNumber: rcpt, method: parsed.method,
    notes: parsed.notes, recordedBy: actor,
  }
  const invoices = data.invoices.map((i) => {
    if (i.id !== parsed.invoiceId || i.status === 'void') return i
    const paid = i.paid + parsed.amount
    return { ...i, paid, status: invoiceStatus(i.total, paid) }
  })
  const ledger: LedgerRow[] = [{
    id: uid(), studentId: parsed.studentId, invoiceId: parsed.invoiceId, paymentId: payment.id,
    entryType: 'payment', amount: -parsed.amount,
    description: `Manual payment (${parsed.method})`, reference: parsed.reference,
    receiptNumber: rcpt, at: payment.paidAt,
  }, ...data.ledger]
  const payments = [payment, ...data.payments]
  const holds = syncLocalHold({ ...data, invoices, ledger, payments }, parsed.studentId, actor)
  writeAdmin({ payments, invoices, ledger, holds })
  recordAudit(actor, 'payment.record', 'payments', rcpt, `₦${parsed.amount.toLocaleString()} via ${parsed.method}`)
  return payment
}

export async function listLedger(): Promise<LedgerRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('ledger_entries')
      .select('id, user_id, invoice_id, payment_id, entry_type, amount, description, reference, receipt_number, created_at')
      .order('created_at', { ascending: false })
      .limit(500)
    if (error) throw error
    return (data ?? []).map((r: any): LedgerRow => ({
      id: String(r.id), studentId: r.user_id, invoiceId: r.invoice_id ?? undefined,
      paymentId: r.payment_id ?? undefined, entryType: r.entry_type,
      amount: Number(r.amount), description: r.description ?? '',
      reference: r.reference ?? undefined, receiptNumber: r.receipt_number ?? undefined,
      at: r.created_at,
    }))
  }
  return [...readAdmin().ledger].sort((a, b) => b.at.localeCompare(a.at))
}

export async function listHolds(): Promise<HoldRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('student_holds')
      .select('id, user_id, reason, active, placed_at:created_at, released_at')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): HoldRow => ({
      id: String(r.id), studentId: r.user_id, reason: r.reason, active: r.active,
      placedAt: r.placed_at, releasedAt: r.released_at ?? undefined,
    }))
  }
  return readAdmin().holds
}

/** Manual hold (any reason). Balance holds are placed automatically — see syncLocalHold. */
export async function placeHold(studentId: string, reason: string, actor: string): Promise<void> {
  if (!reason.trim()) throw new Error('Enter a reason for the hold')
  if (supabase) {
    const { data: existing } = await supabase.from('student_holds')
      .select('id').eq('user_id', studentId).eq('active', true).maybeSingle()
    if (existing) throw new Error('Student already has an active hold')
    const { error } = await supabase.from('student_holds').insert({
      user_id: studentId, reason: reason.trim(), placed_by: await authUserId(),
    })
    if (error) throw error
  } else {
    const data = readAdmin()
    if (data.holds.some((h) => h.studentId === studentId && h.active)) throw new Error('Student already has an active hold')
    writeAdmin({
      holds: [{ id: uid(), studentId, reason: reason.trim(), active: true, placedAt: new Date().toISOString(), placedBy: actor }, ...data.holds],
    })
  }
  recordAudit(actor, 'hold.place', 'student_holds', studentId, reason.trim())
}

export async function releaseHold(id: string, actor: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('student_holds')
      .update({ active: false, released_at: new Date().toISOString(), released_by: await authUserId() })
      .eq('id', id).eq('active', true)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({
      holds: data.holds.map((h) => (h.id === id ? { ...h, active: false, releasedAt: new Date().toISOString() } : h)),
    })
  }
  recordAudit(actor, 'hold.release', 'student_holds', id)
}

export async function listInstallments(): Promise<InstallmentRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('installment_plans')
      .select('id, invoice_id, installments, schedule')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): InstallmentRow => ({
      id: String(r.id), invoiceId: r.invoice_id,
      installments: Number(r.installments) as 3 | 4,
      schedule: r.schedule ?? [],
    }))
  }
  return readAdmin().installments
}

/** Create an interest-free 3 or 4 part plan for an invoice (§3.5). */
export async function saveInstallmentPlan(
  input: { invoiceId: string; installments: 3 | 4; firstDueIso?: string },
  actor: string,
): Promise<void> {
  const data0 = await listInvoices()
  const invoice = data0.find((i) => i.id === input.invoiceId)
  if (!invoice) throw new Error('Invoice not found')
  const remaining = invoice.total - invoice.paid
  if (remaining <= 0) throw new Error('Invoice is already settled')
  if (![3, 4].includes(input.installments)) throw new Error('Installments must be 3 or 4')
  const schedule = splitInstallments(remaining, input.installments, input.firstDueIso ?? new Date().toISOString())

  if (supabase) {
    const { error } = await supabase.from('installment_plans').insert({
      invoice_id: input.invoiceId, installments: input.installments,
      schedule, created_by: await authUserId(),
    })
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({
      installments: [
        { id: uid(), invoiceId: input.invoiceId, installments: input.installments, schedule },
        ...data.installments.filter((p) => p.invoiceId !== input.invoiceId),
      ],
    })
  }
  recordAudit(actor, 'installment.create', 'installment_plans', input.invoiceId,
    `${input.installments} parts of ₦${Math.floor(remaining / input.installments).toLocaleString()}`)
}

export async function listScholarships(): Promise<ScholarshipRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('scholarships').select('id, name, criteria, percent').order('percent', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): ScholarshipRow => ({
      id: String(r.id), name: r.name, criteria: r.criteria ?? '', percent: Number(r.percent),
    }))
  }
  return readAdmin().scholarships
}

export async function listScholarshipAwards(): Promise<ScholarshipAwardRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('scholarship_awards')
      .select('id, user_id, scholarship_id, percent, reason, session_id, academic_sessions:session_id(name)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map((r: any): ScholarshipAwardRow => ({
      id: String(r.id), studentId: r.user_id, scholarshipId: r.scholarship_id,
      session: r.academic_sessions?.name ?? '', percent: Number(r.percent), reason: r.reason ?? '',
    }))
  }
  return readAdmin().scholarshipAwards
}

/** Award a scholarship — writes a ledger credit so the balance reflects it (§3.5). */
export async function awardScholarship(
  input: { studentId: string; scholarshipId: string; session: string; percent: number; reason: string },
  actor: string,
): Promise<void> {
  if (![25, 50, 75, 100].includes(input.percent)) throw new Error('Scholarship must be 25, 50, 75 or 100 percent')
  if (supabase) {
    let sessionId: string | null = null
    if (input.session) {
      const { data: sess } = await supabase.from('academic_sessions').select('id').eq('name', input.session).maybeSingle()
      sessionId = sess?.id ?? null
    }
    const { data, error } = await supabase.from('scholarship_awards').insert({
      user_id: input.studentId, scholarship_id: input.scholarshipId,
      session_id: sessionId, percent: input.percent, reason: input.reason || null,
      awarded_by: await authUserId(),
    }).select('id').single()
    if (error) throw error
    const { data: sch } = await supabase.from('scholarships').select('name').eq('id', input.scholarshipId).maybeSingle()
    const { error: ledErr } = await supabase.from('ledger_entries').insert({
      user_id: input.studentId, entry_type: 'scholarship', amount: 0,
      description: `Scholarship awarded — ${sch?.name ?? ''} (${input.percent}%)`,
      reference: String(data.id),
    })
    if (ledErr) console.warn('ledger scholarship note skipped:', ledErr.message)
  } else {
    const data = readAdmin()
    const sch = data.scholarships.find((s) => s.id === input.scholarshipId)
    const award: ScholarshipAwardRow = {
      id: uid(), studentId: input.studentId, scholarshipId: input.scholarshipId,
      session: input.session, percent: input.percent, reason: input.reason,
    }
    writeAdmin({
      scholarshipAwards: [award, ...data.scholarshipAwards],
      ledger: [{
        id: uid(), studentId: input.studentId, entryType: 'scholarship', amount: 0,
        description: `Scholarship awarded — ${sch?.name ?? ''} (${input.percent}%)`,
        reference: award.id, at: new Date().toISOString(),
      }, ...data.ledger],
    })
  }
  recordAudit(actor, 'scholarship.award', 'scholarship_awards', input.studentId,
    `${input.percent}% — ${input.reason || 'no note'}`)
}

function mapAnnouncementRow(r: any): AnnouncementRow {
  return {
    id: String(r.id),
    title: r.title,
    body: r.body,
    target: r.audience ?? r.target ?? 'all',
    pinned: Boolean(r.pinned),
    published: Boolean(r.published_at != null || r.published),
    at: r.published_at ?? r.created_at ?? r.at ?? '',
  }
}

// ─────────────────────────────────────────────── announcements & news ─────
export async function listAnnouncements(): Promise<AnnouncementRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(mapAnnouncementRow)
  }
  return readAdmin().announcements
}

export async function saveAnnouncement(row: Omit<AnnouncementRow, 'id'> & { id?: string }, actor: string) {
  const id = row.id ?? uid()
  if (supabase) {
    const payload = {
      id,
      title: row.title,
      body: row.body,
      audience: (row.target === 'all' || row.target === 'students' || row.target === 'lecturers') ? row.target : 'all',
      pinned: Boolean(row.pinned),
      published_at: row.published ? (row.at || new Date().toISOString()) : null,
    }
    const { error } = await supabase.from('announcements').upsert(payload)
    if (error) throw error
  } else {
    const data = readAdmin()
    const next: AnnouncementRow = { ...row, id }
    writeAdmin({ announcements: data.announcements.some(a => a.id === id) ? data.announcements.map(a => (a.id === id ? next : a)) : [next, ...data.announcements] })
  }
  recordAudit(actor, row.id ? 'announcement.update' : 'announcement.create', 'announcement', id, `${row.title}${row.published ? ' (published)' : ' (draft)'}`)
}

export async function deleteAnnouncement(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('announcements').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ announcements: data.announcements.filter(a => a.id !== id) })
  }
  recordAudit(actor, 'announcement.delete', 'announcement', id)
}

export type NewsInput = Omit<NewsRow, 'id' | 'slug'> & { id?: string; slug?: string }

function mapNewsRow(r: any): NewsRow {
  return {
    id: String(r.id),
    slug: r.slug,
    title: r.title,
    body: r.body ?? '',
    category: r.category ?? 'General',
    published: Boolean(r.is_published || r.published_at != null || r.published),
    pinned: Boolean(r.pinned),
    at: r.published_at ?? r.created_at ?? r.at ?? '',
    isSample: false,
  }
}

export async function listNews(): Promise<NewsRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('news_posts').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(mapNewsRow)
  }
  return readAdmin().news
}

export async function saveNews(row: NewsInput, actor: string): Promise<NewsRow> {
  const id = row.id ?? uid()
  const slug = row.slug || row.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  const next: NewsRow = { ...row, id, slug }
  if (supabase) {
    const payload = {
      id,
      slug,
      title: row.title,
      body: row.body ?? '',
      excerpt: (row.body || '').slice(0, 160),
      is_published: Boolean(row.published),
      published_at: row.published ? (row.at || new Date().toISOString()) : null,
    }
    const { error } = await supabase.from('news_posts').upsert(payload)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ news: data.news.some(n => n.id === id) ? data.news.map(n => (n.id === id ? next : n)) : [next, ...data.news] })
  }
  recordAudit(actor, row.id ? 'news.update' : 'news.create', 'news', slug, `${row.title}${row.published ? ' (published)' : ' (draft)'}`)
  return next
}

export async function deleteNews(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('news_posts').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ news: data.news.filter(n => n.id !== id) })
  }
  recordAudit(actor, 'news.delete', 'news', id)
}

/** Public-facing published news (used by the site when Supabase is not configured). */
export function publishedNewsLocal(): NewsRow[] {
  if (!canUseCanonicalLocalFallback()) return []
  return readAdmin().news.filter(n => n.published).sort((a, b) => (b.at || '').localeCompare(a.at || ''))
}

function mapMessageRow(r: any): MessageRow {
  return {
    id: String(r.id),
    type: r.type,
    name: r.name ?? undefined,
    email: r.email ?? '',
    subject: r.subject ?? undefined,
    body: r.body ?? '',
    status: r.status,
    at: r.created_at ?? r.at ?? '',
  }
}

// ─────────────────────────────────────────────────────── messages ─────────
export async function listMessages(): Promise<MessageRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(mapMessageRow)
  }
  return readAdmin().messages
}

export async function setMessageStatus(id: string, status: MessageRow['status'], actor: string) {
  if (supabase) {
    const { error } = await supabase.from('messages').update({ status }).eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ messages: data.messages.map(m => (m.id === id ? { ...m, status } : m)) })
  }
  recordAudit(actor, 'message.status', 'message', id, status)
}

export async function deleteMessage(id: string, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('messages').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ messages: data.messages.filter(m => m.id !== id) })
  }
  recordAudit(actor, 'message.delete', 'message', id)
}

/** Public contact/partner/newsletter submissions (local fallback used when Supabase is off). */
export function saveMessageLocal(payload: Pick<MessageRow, 'type'> & Partial<Omit<MessageRow, 'type' | 'status' | 'at' | 'id'>>) {
  const data = readAdmin()
  const row: MessageRow = { id: uid(), type: payload.type, name: payload.name, email: payload.email || '', subject: payload.subject, body: payload.body || '', status: 'new', at: new Date().toISOString() }
  writeAdmin({ messages: [row, ...data.messages] })
  return row
}

// ────────────────────────────────────────────────────────── staff ─────────
export type StaffAccount = {
  id: string; name: string; email: string; role: UserRole; createdAt?: string
}

const STAFF_ROLE_SCHEMA = z.enum(['super_admin', 'admissions', 'registrar', 'lecturer', 'finance', 'content_editor', 'student'])
const assignRoleSchema = z.object({ email: z.string().trim().toLowerCase().email(), role: STAFF_ROLE_SCHEMA })

/**
 * Every account with its effective role — the Staff page lets the super
 * admin promote/demote by email (roles cannot be self-assigned; the DB
 * trigger enforces the same rule under Supabase).
 */
export async function fetchStaffAccounts(): Promise<StaffAccount[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, created_at')
      .order('created_at', { ascending: true })
    if (error) throw error
    return (data ?? []).map((r: any) => ({
      id: r.id,
      name: r.full_name || (r.email || '').split('@')[0] || 'User',
      email: r.email || '',
      role: normalizeRole(r.role),
      createdAt: r.created_at,
    }))
  }
  // Local backend: make sure the seeded accounts exist, then read them all.
  await ensureDemoAccount()
  const users = readJSON<Array<{ id: string; name: string; email: string; createdAt: string }>>('lumen:v2:users', [])
  return users.map((u) => ({
    id: u.id,
    name: u.name || (u.email || '').split('@')[0] || 'User',
    email: u.email,
    role: normalizeRole(localRoleFor(u.email)),
    createdAt: u.createdAt,
  }))
}

/**
 * Assign (or revoke, with role 'student') a staff role for an email.
 * Throws on invalid input, unknown accounts and self-assignment; the
 * Supabase branch additionally relies on the escalation trigger in
 * migration 002 (super admin only, never yourself).
 */
export async function assignStaffRole(
  input: { email: string; role: StaffRole | 'student' },
  actor: string,
): Promise<void> {
  const parsed = assignRoleSchema.safeParse({ email: input.email, role: input.role })
  if (!parsed.success) throw new Error('Enter a valid email address and a known role')
  const { email, role } = parsed.data
  if (actor.trim().toLowerCase() === email) {
    throw new Error('Roles can only be assigned by a super admin (not by yourself)')
  }

  if (supabase) {
    const { data: profile, error: findError } = await supabase
      .from('profiles')
      .select('id, email, role')
      .ilike('email', email)
      .maybeSingle()
    if (findError) throw findError
    if (!profile) throw new Error(`No account found for ${email}`)
    const from = normalizeRole(profile.role)
    const { error } = await supabase.from('profiles').update({ role }).eq('id', profile.id)
    if (error) throw error
    recordAudit(actor, 'role.assign', 'profiles', email, `${from} → ${role}`)
    return
  }

  const from = normalizeRole(localRoleFor(email))
  const known = readJSON<Array<{ email: string }>>('lumen:v2:users', []).some(
    (u) => (u.email || '').trim().toLowerCase() === email,
  )
  if (!known) throw new Error(`No account found for ${email}`)
  setLocalRole(email, role)
  recordAudit(actor, 'role.assign', 'profiles', email, `${from} → ${role}`)
}

// ─────────────────────────────────────────────────────── settings ─────────
export async function fetchSettings(): Promise<SiteSettings> {
  if (supabase) {
    const { data, error } = await supabase.from('site_settings').select('*')
    if (error) throw error
    const map: Record<string, any> = {}
    ;(data ?? []).forEach((r: any) => { map[r.key] = r.value })
    // student_id_format is stored as {"format": "CCT/{YYYY}/{SEQ}"} (see generate_student_id).
    const idFmt = typeof map.student_id_format === 'string'
      ? map.student_id_format
      : map.student_id_format?.format
    const ab = map.announcement_bar
    const announcementBar = typeof ab === 'string' ? ab : (ab?.text ?? '')
    const contact = map.contact
    const contactEmail = map.contact_email ?? (typeof contact === 'string' ? contact : contact?.email) ?? 'admission.cctsrc@gmail.com'
    const faqVal = map.faq
    let faq: SiteSettings['faq'] = []
    if (Array.isArray(faqVal)) faq = faqVal
    else if (faqVal && Array.isArray(faqVal.items)) faq = faqVal.items
    else if (typeof faqVal === 'string') { try { const p = JSON.parse(faqVal); faq = Array.isArray(p) ? p : (p?.items ?? []) } catch { /* keep empty */ } }
    const fsy = map.fee_schedule_year
    const feeScheduleYear = typeof fsy === 'number' ? fsy : (typeof fsy === 'string' ? Number(fsy) : (fsy?.year ?? NaN))
    return {
      announcementBar,
      contactEmail,
      feeScheduleYear: Number.isFinite(feeScheduleYear) ? feeScheduleYear : new Date().getFullYear(),
      studentIdFormat: idFmt || 'CCT/{YYYY}/{SEQ}',
      faq,
    }
  }
  return settingsLocal()
}

export async function saveSettings(patch: Partial<SiteSettings>, actor: string) {
  if (supabase) {
    const rows: { key: string; value: unknown }[] = []
    if (patch.announcementBar !== undefined) {
      rows.push({ key: 'announcement_bar', value: { text: patch.announcementBar, enabled: patch.announcementBar.trim().length > 0 } })
    }
    if (patch.contactEmail !== undefined) {
      rows.push({ key: 'contact_email', value: patch.contactEmail })
      rows.push({ key: 'contact', value: { email: patch.contactEmail, phone: '', whatsapp: '' } })
    }
    if (patch.feeScheduleYear !== undefined) {
      rows.push({ key: 'fee_schedule_year', value: patch.feeScheduleYear })
    }
    if (patch.faq !== undefined) {
      rows.push({ key: 'faq', value: { items: patch.faq } })
    }
    // Student id format lives in a jsonb object — generate_student_id reads ->>'format'.
    if (patch.studentIdFormat !== undefined) {
      rows.push({ key: 'student_id_format', value: { format: patch.studentIdFormat } })
    }
    if (rows.length) {
      const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' })
      if (error) throw error
    }
  } else {
    const data = readAdmin()
    writeAdmin({ settings: { ...data.settings, ...patch } })
  }
  recordAudit(actor, 'settings.update', 'site_settings', Object.keys(patch).join(','), Object.keys(patch).join(', '))
}

/** Local settings for public pages (announcement bar, FAQ) when Supabase is off. */
export function settingsLocal(): SiteSettings {
  if (!canUseCanonicalLocalFallback()) {
    return {
      announcementBar: '',
      contactEmail: 'info@cctsrc.edu.ng',
      feeScheduleYear: new Date().getFullYear(),
      studentIdFormat: 'CCT/{YYYY}/{SEQ}',
      faq: [],
    } as SiteSettings
  }
  const s = readAdmin().settings
  // Backfill keys added after a store was first written.
  return {
    ...s,
    feeScheduleYear: s.feeScheduleYear ?? new Date().getFullYear(),
    studentIdFormat: s.studentIdFormat || 'CCT/{YYYY}/{SEQ}',
  }
}

/** Public site settings (announcement bar, FAQ) — Supabase-aware with local fallback. */
export async function fetchPublicSettings(): Promise<Pick<SiteSettings, 'announcementBar' | 'faq' | 'contactEmail'>> {
  if (supabase) {
    const { data, error } = await supabase.from('site_settings').select('key,value')
    if (error) throw error
    const map: Record<string, any> = {}
    ;(data ?? []).forEach((r: any) => { map[r.key] = r.value })
    const ab = map.announcement_bar
    const announcementBar = typeof ab === 'string' ? ab : (ab?.text ?? '')
    const enabled = typeof ab === 'object' && ab ? ab.enabled !== false : true
    const faqVal = map.faq
    let faq: SiteSettings['faq'] = []
    if (Array.isArray(faqVal)) faq = faqVal
    else if (faqVal && Array.isArray(faqVal.items)) faq = faqVal.items
    else if (typeof faqVal === 'string') { try { const p = JSON.parse(faqVal); faq = Array.isArray(p) ? p : (p?.items ?? []) } catch { faq = [] } }
    const contact = map.contact
    const contactEmail = map.contact_email ?? (typeof contact === 'string' ? contact : contact?.email) ?? 'admission.cctsrc@gmail.com'
    return { announcementBar: enabled ? announcementBar : '', faq, contactEmail }
  }
  const s = settingsLocal()
  return { announcementBar: s.announcementBar, faq: s.faq, contactEmail: s.contactEmail }
}

/** Published news for the public site — Supabase-aware with local fallback. */
export async function fetchPublishedNews(): Promise<NewsRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('news_posts')
      .select('*')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
    if (error) throw error
    return (data ?? []).map(mapNewsRow)
  }
  return publishedNewsLocal()
}

// ──────────────────────────────────────────────────────── orders ──────────
export async function listOrders(): Promise<AdminOrder[]> {
  if (supabase) {
    const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as AdminOrder[]
  }
  return listAllOrders()
}

// ─────────────────────────────────────────────── course access grants ─────
export async function listAccess(): Promise<AccessRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('course_access').select('id,user_id,course_id,source,reason,granted_by,created_at').order('created_at', { ascending: false })
    if (error) throw error
    const rows = (data ?? []) as any[]
    const userIds = Array.from(new Set(rows.map(r => r.user_id).filter(Boolean)))
    const courseIds = Array.from(new Set(rows.map(r => r.course_id).filter(Boolean)))
    const [profilesRes, coursesRes] = await Promise.all([
      userIds.length ? supabase.from('profiles').select('id,email').in('id', userIds) : Promise.resolve({ data: [] as any[] }),
      courseIds.length ? supabase.from('courses').select('id,title').in('id', courseIds) : Promise.resolve({ data: [] as any[] }),
    ])
    const emailById = new Map((profilesRes.data || []).map((p: any) => [p.id, p.email]))
    const titleById = new Map((coursesRes.data || []).map((c: any) => [c.id, c.title]))
    return rows.map((r: any): AccessRow => ({
      id: String(r.id),
      email: emailById.get(r.user_id) || r.user_id,
      courseId: r.course_id,
      courseTitle: titleById.get(r.course_id) || '',
      granted: true,
      reason: r.reason ?? r.source ?? '',
      at: r.created_at ?? '',
      by: r.granted_by ?? '',
    }))
  }
  return readAdmin().access
}

export async function grantAccess(row: Omit<AccessRow, 'id' | 'at'>, actor: string) {
  const entry: AccessRow = { ...row, id: uid(), at: new Date().toISOString() }
  if (supabase) {
    // Resolve learner email to profile id
    const email = row.email.trim().toLowerCase()
    const { data: profile, error: pErr } = await supabase.from('profiles').select('id').ilike('email', email).maybeSingle()
    if (pErr) throw pErr
    if (!profile?.id) throw new Error(`No account found for ${email}`)
    if (row.granted) {
      const { error } = await supabase.from('course_access').upsert({
        user_id: profile.id,
        course_id: row.courseId,
        source: 'admin_grant',
        reason: row.reason || null,
      }, { onConflict: 'user_id,course_id' })
      if (error) throw error
    } else {
      const { error } = await supabase.from('course_access').delete().eq('user_id', profile.id).eq('course_id', row.courseId)
      if (error) throw error
    }
  } else {
    const data = readAdmin()
    const access = [entry, ...data.access.filter(a => !(a.email === row.email && a.courseId === row.courseId))]
    writeAdmin({ access })
  }
  recordAudit(actor, row.granted ? 'access.grant' : 'access.revoke', 'course_access', `${row.email}:${row.courseId}`, `${row.granted ? 'Granted' : 'Revoked'} access to ${row.courseTitle} — ${row.reason}`)
}

export async function setCouponOverride(code: string, expired: boolean, actor: string) {
  const data = readAdmin()
  const couponOverrides = { ...data.couponOverrides, [code]: { expired } }
  writeAdmin({ couponOverrides })
  recordAudit(actor, expired ? 'coupon.deactivate' : 'coupon.activate', 'coupon', code, expired ? 'Deactivated' : 'Activated')
}

export async function listCourseEdits(actor?: string) {
  void actor
  const { readCourseEdits } = await import('../admin/courseCms')
  return readCourseEdits()
}

export async function claimStudentRecord(studentId: string, claimCode: string) {
  if (!supabase) throw new Error('Claim linking requires Supabase/staging backend')
  const { data, error } = await supabase.rpc('claim_student_record', { p_student_id: studentId, p_claim_code: claimCode })
  if (error) throw error
  return data
}
export async function regenerateStudentClaimCode(studentUuid: string) {
  if (!supabase) throw new Error('Regenerate claim requires Supabase/staging backend')
  const { data, error } = await supabase.rpc('regenerate_student_claim_code', { p_student: studentUuid })
  if (error) throw error
  return data
}
export async function adminLinkStudent(studentUuid: string, userId: string) {
  if (!supabase) throw new Error('Manual link requires Supabase/staging backend')
  const { data, error } = await supabase.rpc('admin_link_student', { p_student: studentUuid, p_user: userId })
  if (error) throw error
  return data
}
export async function adminUnlinkStudent(studentUuid: string) {
  if (!supabase) throw new Error('Unlink requires Supabase/staging backend')
  const { data, error } = await supabase.rpc('admin_unlink_student', { p_student: studentUuid })
  if (error) throw error
  return data
}

export async function listPronunciations(): Promise<PronunciationRow[]> {
  if (supabase) {
    const { data, error } = await supabase
      .from('pronunciations')
      .select('id, term, phonetic, language, notes, created_at, updated_at')
      .order('term', { ascending: true })
    if (error) throw error
    return (data ?? []).map((r: any): PronunciationRow => ({
      id: String(r.id),
      term: r.term ?? '',
      phonetic: r.phonetic ?? '',
      language: r.language ?? undefined,
      notes: r.notes ?? undefined,
      createdAt: r.created_at ?? undefined,
      updatedAt: r.updated_at ?? undefined,
    }))
  }
  return readAdmin().pronunciations ?? []
}

export async function savePronunciation(row: Omit<PronunciationRow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, actor: string): Promise<PronunciationRow> {
  const term = (row.term || '').trim()
  const phonetic = (row.phonetic || '').trim()
  if (!term || !phonetic) throw new Error('Term and phonetic respelling are required')
  if (supabase) {
    const payload: any = { term, phonetic, language: row.language?.trim() || null, notes: row.notes?.trim() || null }
    if (row.id) {
      const { data, error } = await supabase.from('pronunciations').update(payload).eq('id', row.id).select('*').single()
      if (error) throw error
      recordAudit(actor, 'pronunciation.update', 'pronunciations', String(data.id), term)
      return { id: String(data.id), term: data.term, phonetic: data.phonetic, language: data.language ?? undefined, notes: data.notes ?? undefined, createdAt: data.created_at ?? undefined, updatedAt: data.updated_at ?? undefined }
    } else {
      const { data: auth } = await supabase.auth.getSession()
      const { data, error } = await supabase.from('pronunciations').insert({ ...payload, created_by: auth.session?.user.id ?? null }).select('*').single()
      if (error) throw error
      recordAudit(actor, 'pronunciation.create', 'pronunciations', String(data.id), term)
      return { id: String(data.id), term: data.term, phonetic: data.phonetic, language: data.language ?? undefined, notes: data.notes ?? undefined, createdAt: data.created_at ?? undefined, updatedAt: data.updated_at ?? undefined }
    }
  }
  const data = readAdmin()
  const now = new Date().toISOString()
  if (row.id) {
    const next = (data.pronunciations || []).map((p) => p.id === row.id ? { ...p, term, phonetic, language: row.language?.trim() || undefined, notes: row.notes?.trim() || undefined, updatedAt: now } : p)
    writeAdmin({ pronunciations: next })
    recordAudit(actor, 'pronunciation.update', 'pronunciations', row.id, term)
    return next.find(p => p.id === row.id)!
  }
  const created: PronunciationRow = { id: uid(), term, phonetic, language: row.language?.trim() || undefined, notes: row.notes?.trim() || undefined, createdAt: now, updatedAt: now }
  writeAdmin({ pronunciations: [...(data.pronunciations || []), created] })
  recordAudit(actor, 'pronunciation.create', 'pronunciations', created.id, term)
  return created
}

export async function deletePronunciation(id: string, actor: string): Promise<void> {
  if (supabase) {
    const { error } = await supabase.from('pronunciations').delete().eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ pronunciations: (data.pronunciations || []).filter((p) => p.id !== id) })
  }
  recordAudit(actor, 'pronunciation.delete', 'pronunciations', id)
}

export async function fetchPronunciationOverrides(): Promise<Record<string, string>> {
  const rows = await listPronunciations()
  const map: Record<string, string> = {}
  for (const r of rows) {
    if (r.term && r.phonetic) map[r.term] = r.phonetic
  }
  return map
}

export type LearnerProgressRow = {
  learnerId: string
  learnerName: string
  learnerEmail: string
  courseId: string
  courseTitle: string
  credentialType: string
  lastStudied: string | null
  progressPct: number
  assessmentScore: number | null
  passed80: boolean
  certified: boolean
}

export async function fetchLearnerProgressReport(): Promise<LearnerProgressRow[]> {
  if (!supabase) return []
  const [
    { data: profiles, error: pErr },
    { data: access, error: aErr },
    { data: courses, error: cErr },
    { data: dbLessons, error: lErr },
    { data: certs, error: certErr },
    { data: progress, error: progErr },
    { data: attempts, error: attErr },
  ] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email').eq('role', 'student').limit(500),
    supabase.from('course_access').select('user_id, course_id, created_at').limit(2000),
    supabase.from('courses').select('id, external_id, slug, title, credential_type').limit(500),
    supabase.from('lessons').select('id, course_id, external_id, blocks').limit(5000),
    supabase.from('certificates').select('user_id, course_id, status').eq('status', 'valid').limit(2000),
    supabase.from('lesson_progress').select('user_id, course_id, lesson_id, completed, updated_at').eq('completed', true).limit(5000),
    supabase.from('quiz_attempts').select('user_id, quiz_id, correct, checked, updated_at').eq('checked', true).limit(5000),
  ])
  if (pErr) throw pErr; if (aErr) throw aErr; if (cErr) throw cErr; if (lErr) throw lErr; if (certErr) throw certErr; if (progErr) throw progErr; if (attErr) throw attErr

  const profileById = new Map((profiles || []).map((p: any) => [p.id, p]))
  const courseById = new Map((courses || []).map((c: any) => [c.id, c]))
  const certSet = new Set((certs || []).map((c: any) => `${c.user_id}:${c.course_id}`))
  const serverLessonsByCourseId = new Map<string, any[]>()
  for (const l of (dbLessons || []) as any[]) {
    const arr = serverLessonsByCourseId.get(l.course_id) || []
    arr.push({ id: l.external_id || l.id, blocks: Array.isArray(l.blocks) ? l.blocks : [] })
    serverLessonsByCourseId.set(l.course_id, arr)
  }

  // Fallback to static catalog only if a legacy course has no server lessons yet.
  let catalog: any[] = []
  try { const mod = await import('../../data/courses'); catalog = (mod.courses || []) as any[] } catch { /* ignore */ }
  const catalogByKey = new Map<string, any>()
  for (const c of catalog) { catalogByKey.set(c.id, c); catalogByKey.set(c.slug, c) }

  const rows: LearnerProgressRow[] = []
  for (const a of (access || []) as any[]) {
    const profile = profileById.get(a.user_id)
    const course = courseById.get(a.course_id)
    if (!profile || !course) continue
    const cat = catalogByKey.get(course.external_id) || catalogByKey.get(course.slug)
    const serverLessons = serverLessonsByCourseId.get(course.id) || []
    const lessons = serverLessons.length ? serverLessons : (cat ? cat.chapters.flatMap((ch: any) => ch.lessons || []) : [])
    const totalLessons = lessons.length
    const lessonIds = new Set(lessons.map((l: any) => l.id))
    const courseProgress = (progress || []).filter((p: any) => p.user_id === a.user_id && p.course_id === a.course_id && (lessonIds.size === 0 || lessonIds.has(p.lesson_id)))
    const completed = courseProgress.length
    const progressPct = totalLessons ? Math.min(100, Math.round((completed / totalLessons) * 100)) : 0
    const lastProgress = courseProgress.map((p: any) => p.updated_at).filter(Boolean).sort().slice(-1)[0] || null

    const quizIds = new Set(lessons.flatMap((l: any) => (l.blocks || []).filter((b: any) => b.type === 'quiz').map((b: any) => b.quiz?.id)).filter(Boolean))
    const courseAttempts = (attempts || []).filter((q: any) => q.user_id === a.user_id && (quizIds.size === 0 ? false : quizIds.has(q.quiz_id)))
    const correct = courseAttempts.filter((q: any) => q.correct === true).length
    const totalChecked = courseAttempts.length
    const assessmentScore = totalChecked ? Math.round((correct / totalChecked) * 100) : null
    const lastAttempt = courseAttempts.map((q: any) => q.updated_at).filter(Boolean).sort().slice(-1)[0] || null
    const lastStudied = [lastProgress, lastAttempt, a.created_at].filter(Boolean).sort().slice(-1)[0] || null
    const certified = certSet.has(`${a.user_id}:${a.course_id}`)

    rows.push({
      learnerId: a.user_id,
      learnerName: profile.full_name || profile.email || 'Learner',
      learnerEmail: profile.email || '',
      courseId: a.course_id,
      courseTitle: course.title || cat?.title || 'Course',
      credentialType: course.credential_type || cat?.credentialType || 'certificate',
      lastStudied,
      progressPct,
      assessmentScore,
      passed80: (assessmentScore ?? 0) >= 80 && totalChecked > 0,
      certified,
    })
  }
  return rows.sort((a, b) => String(b.lastStudied || '').localeCompare(String(a.lastStudied || '')))
}
