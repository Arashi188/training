import { supabase } from '../supabase/client'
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
import { programmes } from '../../data/programmes'
import {
  readAdmin, writeAdmin, logAudit, readApplications, writeApplications, listAllOrders,
  APPLICATION_STATUSES,
  type AnnouncementRow, type AuditRow, type GradeRow, type MessageRow,
  type NewsRow, type SiteSettings, type StatusHistoryEntry, type StudentRow, type ApplicationRow, type AdminOrder, type AccessRow,
  type SessionRow, type LecturerAssignment, type AttendanceRow,
} from '../admin/store'

// ───────────────────────────────────────────────────────── helpers ────────
const uid = () => Math.random().toString(36).slice(2, 10)

// ─────────────────────────────────────────────────────── dashboard ────────
export async function fetchDashboardCounts(): Promise<{
  newApplications: number; students: number; publishedCourses: number; unreadMessages: number; orders: number
}> {
  if (supabase) {
    const [apps, students, courses, messages, orders] = await Promise.all([
      supabase.from('applications').select('id', { count: 'exact', head: true }).eq('status', 'received'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
      supabase.from('courses').select('id', { count: 'exact', head: true }).eq('is_published', true),
      supabase.from('messages').select('id', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
    ])
    return {
      newApplications: apps.count ?? 0,
      students: students.count ?? 0,
      publishedCourses: courses.count ?? 0,
      unreadMessages: messages.count ?? 0,
      orders: orders.count ?? 0,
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

/** Admit: mark the application admitted (§2.2 classification) and create the student record with a generated ID. */
export async function admitApplication(ref: string, actor: string, opts: AdmitOptions = {}): Promise<StudentRow> {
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
    const studentId = String((data as any)?.student_id ?? '')
    return {
      id: studentId, code: studentId,
      name: app.name ?? '', email: app.email ?? '',
      programme: opts.programme || `${app.programme_level ?? ''} programme${app.specialization ? ` — ${app.specialization}` : ''}`,
      level: app.programme_level ?? '', status: 'active',
      admittedAt: new Date().toISOString(), sourceRef: ref,
      track: 'residential', studyMode: 'full_time',
      history: [{ at: new Date().toISOString(), from: null, to: 'active', note: `Admitted (${classification})` }],
    }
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
  }
  writeAdmin({ students: [student, ...data.students] })
  const updated = rows.map(r => (r.ref === ref
    ? { ...r, status: 'Admitted', classification, classificationNotes: notes ?? r.classificationNotes ?? null, decidedAt: now }
    : r))
  writeApplications(updated)
  logAudit(actor, 'application.admit', 'student', studentId,
    `${app.name} admitted from ${ref} (${classification}${notes ? `: ${notes}` : ''})`)
  return student
}

// ──────────────────────────────────────────────────────── students ────────
export type StudentPatch = Partial<Pick<StudentRow, 'programme' | 'level' | 'status' | 'name' | 'email' | 'track' | 'advisor' | 'studyMode'>> & {
  /** Note recorded with a status change (reactivation / leave of absence, §3.4). */
  statusNote?: string
}

export async function listStudents(): Promise<StudentRow[]> {
  if (supabase) {
    const [profilesRes, programmesRes, historyRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false }),
      supabase.from('programmes').select('id, name'),
      supabase.from('student_status_history').select('user_id, from_status, to_status, note, created_at').order('created_at', { ascending: true }),
    ])
    if (profilesRes.error) throw profilesRes.error
    if (programmesRes.error) throw programmesRes.error
    if (historyRes.error) throw historyRes.error
    const progNames = new Map<string, string>((programmesRes.data ?? []).map((p: any) => [p.id, p.name]))
    const historyByUser = new Map<string, StatusHistoryEntry[]>()
    for (const h of (historyRes.data ?? [])) {
      const list = historyByUser.get(h.user_id) ?? []
      list.push({ at: h.created_at, from: h.from_status, to: h.to_status, note: h.note ?? undefined })
      historyByUser.set(h.user_id, list)
    }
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
  'id, ca_score, exam_score, total, letter, incomplete_deadline, status, updated_at, ' +
  'units:unit_id(code,title,credit_units), academic_sessions:session_id(name), profiles:user_id(id)'

function mapGradeRow(r: any): GradeRow {
  return {
    id: r.id,
    studentId: r.profiles?.id ?? '',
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
    const { data, error } = await supabase
      .from('unit_lecturers')
      .select('unit_id, lecturer_id, units:unit_id(code,title,programme_id), profiles:lecturer_id(email)')
    if (error) throw error
    return (data ?? []).map((r: any): LecturerAssignment => ({
      unitKey: r.unit_id, code: r.units?.code ?? '', title: r.units?.title ?? '',
      programmeSlug: '', lecturerEmail: r.profiles?.email ?? '',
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

// ─────────────────────────────────────────────── announcements & news ─────
export async function listAnnouncements(): Promise<AnnouncementRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('announcements').select('*').order('at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as AnnouncementRow[]
  }
  return readAdmin().announcements
}

export async function saveAnnouncement(row: Omit<AnnouncementRow, 'id'> & { id?: string }, actor: string) {
  const id = row.id ?? uid()
  if (supabase) {
    const { error } = await supabase.from('announcements').upsert({ ...row, id })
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

export async function listNews(): Promise<NewsRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('news_posts').select('*').order('at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as NewsRow[]
  }
  return readAdmin().news
}

export async function saveNews(row: NewsInput, actor: string): Promise<NewsRow> {
  const id = row.id ?? uid()
  const slug = row.slug || row.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  const next: NewsRow = { ...row, id, slug }
  if (supabase) {
    const { error } = await supabase.from('news_posts').upsert(next as any)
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
  return readAdmin().news.filter(n => n.published).sort((a, b) => (b.at || '').localeCompare(a.at || ''))
}

// ─────────────────────────────────────────────────────── messages ─────────
export async function listMessages(): Promise<MessageRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('messages').select('*').order('at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as MessageRow[]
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
    return {
      announcementBar: map.announcement_bar ?? readAdmin().settings.announcementBar,
      contactEmail: map.contact_email ?? readAdmin().settings.contactEmail,
      feeScheduleYear: map.fee_schedule_year ? Number(map.fee_schedule_year) : settingsLocal().feeScheduleYear,
      studentIdFormat: idFmt || settingsLocal().studentIdFormat,
      faq: map.faq ? JSON.parse(map.faq) : readAdmin().settings.faq,
    }
  }
  return settingsLocal()
}

export async function saveSettings(patch: Partial<SiteSettings>, actor: string) {
  if (supabase) {
    const rows = Object.entries({
      announcement_bar: patch.announcementBar, contact_email: patch.contactEmail,
      fee_schedule_year: patch.feeScheduleYear !== undefined ? String(patch.feeScheduleYear) : undefined,
      faq: patch.faq ? JSON.stringify(patch.faq) : undefined,
    }).filter(([, v]) => v !== undefined).map(([key, value]) => ({ key, value }))
    // Student id format lives in a jsonb object — generate_student_id reads ->>'format'.
    if (patch.studentIdFormat !== undefined) {
      rows.push({ key: 'student_id_format', value: { format: patch.studentIdFormat } as unknown as string })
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
  const s = readAdmin().settings
  // Backfill keys added after a store was first written.
  return {
    ...s,
    feeScheduleYear: s.feeScheduleYear ?? new Date().getFullYear(),
    studentIdFormat: s.studentIdFormat || 'CCT/{YYYY}/{SEQ}',
  }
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
    const { data, error } = await supabase.from('course_access').select('*').order('at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as AccessRow[]
  }
  return readAdmin().access
}

export async function grantAccess(row: Omit<AccessRow, 'id' | 'at'>, actor: string) {
  const entry: AccessRow = { ...row, id: uid(), at: new Date().toISOString() }
  if (supabase) {
    const { error } = await supabase.from('course_access').upsert({ user_id: row.email, course_id: row.courseId, granted: row.granted, reason: row.reason, at: entry.at })
    if (error) throw error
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
