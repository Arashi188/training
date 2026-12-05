// React Query hooks over the admin API (src/lib/api/admin.ts).
// Every mutation invalidates the queries that read the same data so the
// dashboard stays consistent without manual refetching.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/useAuth'
import * as api from '../api/admin'
import type {
  AnnouncementRow, ApplicationRow, GradeRow, MessageRow, SiteSettings, StudentRow, AccessRow,
  SessionRow,
} from './store'
import type { ApplicationStatus } from '../api/admin'
import type { StaffRole } from '../auth/roles'
import type { Course } from '../../types'
import { supabase } from '../supabase/client'
import { courses as staticCourses } from '../../data/courses'
import { applyCourseEdit, catalogCourses, deleteCustomCourse, saveCustomCourse } from './courseCms'
import { recordAudit } from '../api/admin'
import {
  fetchCourseStudioMeta,
  saveCourseStudioMeta,
  type CourseStudioMeta,
} from '../api/courseWorkflow'
import {
  archiveServerCourse,
  checkSlugAvailable,
  listServerCourses,
  permanentlyDeleteServerCourse,
  restoreServerCourse,
  saveServerCourse,
  setServerCourseStatus,
  type CourseSaveInput,
} from '../api/courses'

export const adminKeys = {
  dashboard: ['admin', 'dashboard'] as const,
  audit: ['admin', 'audit'] as const,
  staff: ['admin', 'staff'] as const,
  applications: ['admin', 'applications'] as const,
  checklist: (ref: string) => ['admin', 'checklist', ref] as const,
  students: ['admin', 'students'] as const,
  grades: (session?: string) => ['admin', 'grades', session ?? 'all'] as const,
  announcements: ['admin', 'announcements'] as const,
  news: ['admin', 'news'] as const,
  messages: ['admin', 'messages'] as const,
  settings: ['admin', 'settings'] as const,
  orders: ['admin', 'orders'] as const,
  access: ['admin', 'access'] as const,
  coupons: ['admin', 'coupons'] as const,
  requests: ['admin', 'requests'] as const,
  invoices: ['admin', 'invoices'] as const,
  payments: ['admin', 'payments'] as const,
  ledger: ['admin', 'ledger'] as const,
  holds: ['admin', 'holds'] as const,
  installments: ['admin', 'installments'] as const,
  scholarships: ['admin', 'scholarships'] as const,
  awards: ['admin', 'awards'] as const,
  pronunciations: ['admin', 'pronunciations'] as const,
  courses: ['admin', 'courses'] as const,
  courseStudioMeta: ['admin', 'course-studio-meta'] as const,
}

/** The signed-in admin's email â€” used as the audit actor. */
export function useActor() {
  const { user } = useAuth()
  return user?.email || 'admin'
}

export function useDashboardCounts() {
  return useQuery({ queryKey: adminKeys.dashboard, queryFn: api.fetchDashboardCounts })
}

export function useAuditLog(limit = 100) {
  return useQuery({ queryKey: [...adminKeys.audit, limit], queryFn: () => api.fetchAuditLog(limit) })
}

export function useStaffAccounts() {
  return useQuery({ queryKey: adminKeys.staff, queryFn: api.fetchStaffAccounts })
}

/** Assign/revoke a staff role by email (super admin only â€” page + RLS gated). */
export function useAssignStaffRole() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ email, role }: { email: string; role: StaffRole | 'student' }) =>
      api.assignStaffRole({ email, role }, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.staff })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
    },
  })
}

export function useApplications() {
  return useQuery({ queryKey: adminKeys.applications, queryFn: api.listApplications })
}

export function useUpdateApplicationStatus() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ ref, status, note }: { ref: string; status: ApplicationStatus; note?: string }) =>
      api.updateApplicationStatus(ref, status, actor, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.applications })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

/** Â§2.1 checklist for one application (per programme level). */
export function useChecklist(app: ApplicationRow | undefined, enabled: boolean) {
  return useQuery({
    queryKey: adminKeys.checklist(app?.ref ?? 'none'),
    queryFn: () => api.fetchChecklist(app!),
    enabled: enabled && !!app,
  })
}

export function useSetChecklist(app: ApplicationRow | undefined) {
  const qc = useQueryClient()
  const actor = useActor()
  const ref = app?.ref ?? 'none'
  return useMutation({
    mutationFn: ({ item, done }: { item: api.ChecklistEntry; done: boolean }) =>
      api.setChecklistDone(app!, item, done, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.checklist(ref) })
      // Local backend stores ticks on the application row itself.
      qc.invalidateQueries({ queryKey: adminKeys.applications })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useAdmitApplication() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ ref, opts }: { ref: string; opts?: api.AdmitOptions }) =>
      api.admitApplication(ref, actor, opts),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.applications })
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useStudents() {
  return useQuery({ queryKey: adminKeys.students, queryFn: api.listStudents })
}

export function useUpdateStudent() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: api.StudentPatch }) => api.updateStudent(id, patch, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useRegenerateStudentClaim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (studentUuid: string) => api.regenerateStudentClaimCode(studentUuid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useAdminLinkStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ studentUuid, userId }: { studentUuid: string; userId: string }) => api.adminLinkStudent(studentUuid, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useAdminUnlinkStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (studentUuid: string) => api.adminUnlinkStudent(studentUuid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useGrades(session?: string) {
  return useQuery({ queryKey: adminKeys.grades(session), queryFn: () => api.listGrades(session) })
}

export function useSaveGrade() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Omit<GradeRow, 'id'> & { id?: string }) => api.saveGrade(row, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'grades'] })
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function usePublishGrades() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ ids, published }: { ids: string[]; published: boolean }) =>
      api.publishGrades(ids, published, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'grades'] })
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useDeleteGrade() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.deleteGrade(id, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'grades'] })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ academics: sessions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function useSessions() {
  return useQuery({ queryKey: ['admin', 'sessions'] as const, queryFn: api.listSessions })
}

export function useSaveSession() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Omit<SessionRow, 'id'> & { id?: string }) => api.saveSession(row, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'sessions'] })
      qc.invalidateQueries({ queryKey: adminKeys.grades() })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ units & lecturer assignment â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function useUnits(programmeSlug?: string) {
  return useQuery({
    queryKey: ['admin', 'units', programmeSlug ?? 'all'] as const,
    queryFn: () => api.listUnits(programmeSlug),
  })
}

export function useLecturerAssignments() {
  return useQuery({ queryKey: ['admin', 'unit-lecturers'] as const, queryFn: api.listLecturerAssignments })
}

export function useAssignLecturer() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: { unitKey: string; code: string; title: string; programmeSlug: string; lecturerEmail: string }) =>
      api.assignLecturer(row, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'unit-lecturers'] })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useRemoveLecturer() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ unitKey, code }: { unitKey: string; code: string }) =>
      api.removeLecturer(unitKey, code, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'unit-lecturers'] })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ attendance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function useAttendance(filter?: { unitCode?: string; date?: string }) {
  return useQuery({
    queryKey: ['admin', 'attendance', filter?.unitCode ?? 'all', filter?.date ?? 'all'] as const,
    queryFn: () => api.listAttendance(filter),
  })
}

export function useSaveAttendance() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ rows, sessionId }: { rows: Parameters<typeof api.saveAttendance>[0]; sessionId?: string }) =>
      api.saveAttendance(rows, actor, sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'attendance'] })
      qc.invalidateQueries({ queryKey: adminKeys.students })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useAnnouncements() {
  return useQuery({ queryKey: adminKeys.announcements, queryFn: api.listAnnouncements })
}

export function useSaveAnnouncement() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Omit<AnnouncementRow, 'id'> & { id?: string }) => api.saveAnnouncement(row, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.announcements }),
  })
}

export function useDeleteAnnouncement() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.deleteAnnouncement(id, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.announcements }),
  })
}

export function useNews() {
  return useQuery({ queryKey: adminKeys.news, queryFn: api.listNews })
}

export function useSaveNews() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: api.NewsInput) => api.saveNews(row, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.news }),
  })
}

export function useDeleteNews() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.deleteNews(id, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.news }),
  })
}

export function useMessages() {
  return useQuery({ queryKey: adminKeys.messages, queryFn: api.listMessages })
}

export function useSetMessageStatus() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: MessageRow['status'] }) => api.setMessageStatus(id, status, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.messages })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
    },
  })
}

export function useDeleteMessage() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.deleteMessage(id, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.messages })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
    },
  })
}

export function useSettings() {
  return useQuery({ queryKey: adminKeys.settings, queryFn: api.fetchSettings })
}

export function useSaveSettings() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (patch: Partial<SiteSettings>) => api.saveSettings(patch, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.settings }),
  })
}

export function useOrders() {
  return useQuery({ queryKey: adminKeys.orders, queryFn: api.listOrders })
}

export function useAccess() {
  return useQuery({ queryKey: adminKeys.access, queryFn: api.listAccess })
}

export function useGrantAccess() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Omit<AccessRow, 'id' | 'at' | 'by'>) => api.grantAccess({ ...row, by: actor }, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.access }),
  })
}

export function useSetCouponOverride() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ code, expired }: { code: string; expired: boolean }) => api.setCouponOverride(code, expired, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.orders })
      qc.invalidateQueries({ queryKey: adminKeys.coupons })
    },
  })
}

export function useCouponOverrides() {
  return useQuery({
    queryKey: adminKeys.coupons,
    queryFn: async () => (await import('./store')).readAdmin().couponOverrides,
  })
}

/** Students list helper used by grade entry (keeps one cache for both modules). */
export function useStudentRows(): StudentRow[] {
  const q = useStudents()
  return q.data ?? []
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ requests â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function useRequests() {
  return useQuery({ queryKey: adminKeys.requests, queryFn: api.listRequests })
}

export function useDecideRequest() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: 'under_review' | 'approved' | 'denied'; notes?: string }) =>
      api.decideRequest(id, { status, notes }, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.requests })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
    },
  })
}

/** Portal: student files a new request (Â§3.7/Â§3.8/Â§3.15 forms). */
export function useSubmitRequest() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (input: { type: string; subject: string; details: string; studentId?: string }) =>
      api.submitRequest(input as Parameters<typeof api.submitRequest>[0], actor, input.studentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.requests })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

/** Portal: student withdraws their own open request. */
export function useWithdrawRequest() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.withdrawRequest(id, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.requests })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ finance â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export function useInvoices() {
  return useQuery({ queryKey: adminKeys.invoices, queryFn: api.listInvoices })
}

export function useSaveInvoice() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Parameters<typeof api.saveInvoice>[0]) => api.saveInvoice(row, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.invoices })
      qc.invalidateQueries({ queryKey: adminKeys.ledger })
      qc.invalidateQueries({ queryKey: adminKeys.holds })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function usePayments() {
  return useQuery({ queryKey: adminKeys.payments, queryFn: api.listPayments })
}

export function useRecordPayment() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (input: Parameters<typeof api.recordPayment>[0]) => api.recordPayment(input, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.payments })
      qc.invalidateQueries({ queryKey: adminKeys.invoices })
      qc.invalidateQueries({ queryKey: adminKeys.ledger })
      qc.invalidateQueries({ queryKey: adminKeys.holds })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useLedger() {
  return useQuery({ queryKey: adminKeys.ledger, queryFn: api.listLedger })
}

export function useHolds() {
  return useQuery({ queryKey: adminKeys.holds, queryFn: api.listHolds })
}

export function usePlaceHold() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ studentId, reason }: { studentId: string; reason: string }) => api.placeHold(studentId, reason, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.holds })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useReleaseHold() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.releaseHold(id, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.holds })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useInstallments() {
  return useQuery({ queryKey: adminKeys.installments, queryFn: api.listInstallments })
}

export function useSaveInstallmentPlan() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (input: { invoiceId: string; installments: 3 | 4; firstDueIso?: string }) =>
      api.saveInstallmentPlan(input, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.installments })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useScholarships() {
  return useQuery({ queryKey: adminKeys.scholarships, queryFn: api.listScholarships })
}

export function useScholarshipAwards() {
  return useQuery({ queryKey: adminKeys.awards, queryFn: api.listScholarshipAwards })
}

export function useAwardScholarship() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (input: { studentId: string; scholarshipId: string; session: string; percent: number; reason: string }) =>
      api.awardScholarship(input, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.awards })
      qc.invalidateQueries({ queryKey: adminKeys.ledger })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function usePronunciations() {
  return useQuery({ queryKey: adminKeys.pronunciations, queryFn: api.listPronunciations })
}

export function useSavePronunciation() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (row: Parameters<typeof api.savePronunciation>[0]) => api.savePronunciation(row, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.pronunciations })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useDeletePronunciation() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: (id: string) => api.deletePronunciation(id, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.pronunciations })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useAdminCourses() {
  return useQuery({
    queryKey: adminKeys.courses,
    queryFn: async (): Promise<(Course & { _server?: any })[]> => {
      if (supabase) {
        try {
          return await listServerCourses({ withContent: true })
        } catch {
          // fallback to local/static for dev-offline
        }
      }
      return catalogCourses(staticCourses) as any
    },
  })
}

export function useSaveAdminCourse() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async (input: CourseSaveInput | { course: Course; mode?: 'metadata' | 'full'; expectedVersion?: number | null }) => {
      const course = ('course' in input ? input.course : input) as CourseSaveInput
      const expectedVersion = ('expectedVersion' in input ? input.expectedVersion : (course as any).expectedVersion) ?? (course as any)._server?.dbVersion ?? null
      if (supabase) {
        const saved = await saveServerCourse({ ...(course as any), expectedVersion }, actor)
        recordAudit(actor, 'course.save', 'course', saved.id, `${saved.title}`)
        return saved
      }
      // Local/dev fallback: preserve previous behavior
      if ((input as any).mode === 'metadata') {
        applyCourseEdit(course.id, {
          title: course.title, subtitle: course.subtitle, description: course.description,
          category: course.category as any, level: course.level as any, priceNGN: course.priceNGN,
          isPublished: course.isPublished, voice_enabled: course.voice_enabled,
        })
      } else {
        saveCustomCourse(course)
      }
      recordAudit(actor, 'course.save_local', 'course', course.id, `${course.title}`)
      return course
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function useSetCourseStatus() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async ({ course, status }: { course: any; status: 'draft' | 'published' | 'archived' }) => {
      const res = supabase
        ? await setServerCourseStatus(course, status, actor)
        : (() => {
            applyCourseEdit(course.id, { isPublished: status === 'published' })
            const action = status === 'published' ? 'course.publish' : status === 'archived' ? 'course.archive' : 'course.unpublish'
            recordAudit(actor, action, 'course', course.id, `${course.title} -> ${status}`)
            return { ...course, isPublished: status === 'published' }
          })()
      try {
        await saveCourseStudioMeta(course.id, { inReview: false }, actor)
      } catch {
        // non-blocking metadata sync
      }
      return res
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.courseStudioMeta })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function useCourseStudioMeta() {
  return useQuery({
    queryKey: adminKeys.courseStudioMeta,
    queryFn: fetchCourseStudioMeta,
  })
}

export function useSaveCourseStudioMeta() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: ({ courseId, patch, auditAction }: { courseId: string; patch: Partial<CourseStudioMeta>; auditAction?: string }) =>
      saveCourseStudioMeta(courseId, patch, actor, auditAction),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courseStudioMeta })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
    },
  })
}

export function useArchiveCourse() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async (course: any) => {
      if (supabase) return archiveServerCourse(course, actor)
      applyCourseEdit(course.id, { isPublished: false })
      recordAudit(actor, 'course.archive_local', 'course', course.id, `${course.title}`)
      return { ...course, isPublished: false }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function useRestoreCourse() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async (course: any) => {
      if (supabase) return restoreServerCourse(course, actor)
      applyCourseEdit(course.id, { isPublished: false })
      recordAudit(actor, 'course.restore_local', 'course', course.id, `${course.title}`)
      return { ...course, isPublished: false }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function useDeleteCourse() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async (course: any) => {
      // Archive by default (restorable). Permanent deletion is separate and restricted.
      if (supabase) return archiveServerCourse(course, actor)
      deleteCustomCourse(course.id)
      recordAudit(actor, 'course.archive_local', 'course', course.id, `${course.title}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function usePermanentlyDeleteCourse() {
  const qc = useQueryClient()
  const actor = useActor()
  return useMutation({
    mutationFn: async (course: any) => {
      if (supabase) return permanentlyDeleteServerCourse(course, actor)
      deleteCustomCourse(course.id)
      recordAudit(actor, 'course.delete_permanent_local', 'course', course.id, `${course.title}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminKeys.courses })
      qc.invalidateQueries({ queryKey: adminKeys.dashboard })
      qc.invalidateQueries({ queryKey: adminKeys.audit })
      qc.invalidateQueries({ queryKey: ['public-courses'] })
      qc.invalidateQueries({ queryKey: ['course'] })
    },
  })
}

export function useCheckCourseSlug() {
  return useMutation({
    mutationFn: ({ slug, excludeExternalId }: { slug: string; excludeExternalId?: string | null }) => {
      if (supabase) return checkSlugAvailable(slug, excludeExternalId)
      const s = slugifyCourse(slug)
      const taken = catalogCourses(staticCourses).some(c => c.slug === s && c.id !== excludeExternalId)
      return Promise.resolve(!taken)
    },
  })
}

function slugifyCourse(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'course'
}

