import { supabase } from '../supabase/client'
import { z } from 'zod'
import { readJSON } from '../storage'
import { ensureDemoAccount } from '../auth/seedDemo'
import { localRoleFor, setLocalRole } from '../auth/localRoles'
import { normalizeRole } from '../auth/roles'
import type { StaffRole, UserRole } from '../auth/roles'
import {
  readAdmin, writeAdmin, logAudit, readApplications, writeApplications, listAllOrders,
  APPLICATION_STATUSES,
  type AnnouncementRow, type AuditRow, type GradeRow, type MessageRow,
  type NewsRow, type SiteSettings, type StudentRow, type ApplicationRow, type AdminOrder, type AccessRow,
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
    const { data, error } = await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(limit)
    if (error) throw error
    return (data ?? []) as AuditRow[]
  }
  return readAdmin().audit.slice(0, limit)
}

export function recordAudit(actor: string, action: string, entity: string, entityId: string, detail?: string) {
  if (supabase) {
    // Fire-and-forget; RLS restricts writes to admins.
    supabase.from('audit_log').insert({ actor, action, entity, entity_id: entityId, detail: detail ?? null, at: new Date().toISOString() }).then(() => undefined)
    return
  }
  logAudit(actor, action, entity, entityId, detail)
}

// ───────────────────────────────────────────────────── applications ───────
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export async function listApplications(): Promise<ApplicationRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('applications').select('*').order('submitted_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as ApplicationRow[]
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
  writeApplications(rows)
  logAudit(actor, 'application.status', 'application', ref, `${prev} → ${status}${note ? ` · ${note}` : ''}`)
  return row
}

export const statusSchema = z.object({ ref: z.string().min(1), status: z.enum(APPLICATION_STATUSES), note: z.string().optional() })

/** Admit: mark the application admitted and create the student record with a generated ID. */
export async function admitApplication(ref: string, actor: string, programme?: string) {
  const rows = readApplications()
  const app = rows.find(r => r.ref === ref)
  if (!app) throw new Error(`Application ${ref} not found`)
  const data = readAdmin()
  const studentId = `CCT/${new Date().getFullYear()}/${String(data.students.length + 1).padStart(4, '0')}`
  const student: StudentRow = {
    id: studentId, name: app.name, email: app.email,
    programme: programme || `${app.programmeLevel} programme${app.specialization ? ` — ${app.specialization}` : ''}`,
    level: app.programmeLevel, status: 'active', admittedAt: new Date().toISOString(), sourceRef: app.ref,
  }
  writeAdmin({ students: [student, ...data.students] })
  const updated = rows.map(r => (r.ref === ref ? { ...r, status: 'Admitted' } : r))
  writeApplications(updated)
  logAudit(actor, 'application.admit', 'student', studentId, `${app.name} admitted from ${ref}`)
  return student
}

// ──────────────────────────────────────────────────────── students ────────
export type StudentPatch = Partial<Pick<StudentRow, 'programme' | 'level' | 'status' | 'name' | 'email'>>

export async function listStudents(): Promise<StudentRow[]> {
  if (supabase) {
    const { data, error } = await supabase.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false })
    if (error) throw error
    return (data ?? []) as unknown as StudentRow[]
  }
  return readAdmin().students
}

export async function updateStudent(id: string, patch: StudentPatch, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', id)
    if (error) throw error
  } else {
    const data = readAdmin()
    writeAdmin({ students: data.students.map(s => (s.id === id ? { ...s, ...patch } : s)) })
  }
  const parts = Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')
  recordAudit(actor, 'student.update', 'student', id, parts)
}

// ──────────────────────────────────────────────────────── grades ──────────
export const gradeSchema = z.object({
  studentId: z.string().min(1), session: z.string().min(1), unitCode: z.string().min(1),
  unitTitle: z.string().min(1), units: z.number().min(0),
  ca: z.number().min(0).max(100), exam: z.number().min(0).max(100), published: z.boolean(),
})

export async function listGrades(session?: string): Promise<GradeRow[]> {
  if (supabase) {
    let q = supabase.from('grades').select('*').order('unit_code', { ascending: true })
    if (session) q = q.eq('session', session)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []) as unknown as GradeRow[]
  }
  const rows = readAdmin().grades
  return session ? rows.filter(g => g.session === session) : rows
}

export async function saveGrade(row: Omit<GradeRow, 'id'> & { id?: string }, actor: string) {
  const parsed = gradeSchema.parse(row)
  if (supabase) {
    const { error } = await supabase.from('grades').upsert({ ...parsed, id: row.id ?? uid() })
    if (error) throw error
  } else {
    const data = readAdmin()
    const id = row.id ?? uid()
    const existing = data.grades.find(g => g.id === id)
    const next: GradeRow = { ...parsed, id, published: parsed.published }
    writeAdmin({ grades: existing ? data.grades.map(g => (g.id === id ? next : g)) : [...data.grades, next] })
    row.id = id
  }
  recordAudit(actor, row.id ? 'grade.update' : 'grade.create', 'grade', `${parsed.unitCode}/${parsed.studentId}`,
    `CA ${parsed.ca} + Exam ${parsed.exam}${parsed.published ? ' (published)' : ' (draft)'}`)
}

export async function publishGrades(ids: string[], published: boolean, actor: string) {
  if (supabase) {
    const { error } = await supabase.from('grades').update({ published }).in('id', ids)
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

export const gradeSessions = ['2025/2026 First Semester', '2025/2026 Second Semester'] as const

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
    const map: Record<string, string> = {}
    ;(data ?? []).forEach((r: any) => { map[r.key] = r.value })
    return {
      announcementBar: map.announcement_bar ?? readAdmin().settings.announcementBar,
      contactEmail: map.contact_email ?? readAdmin().settings.contactEmail,
      feeScheduleYear: map.fee_schedule_year ? Number(map.fee_schedule_year) : settingsLocal().feeScheduleYear,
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
  return { ...s, feeScheduleYear: s.feeScheduleYear ?? new Date().getFullYear() }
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
