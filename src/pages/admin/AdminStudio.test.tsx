// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AdminOverviewPage from './AdminOverviewPage'
import AdminCoursesWorkspace from './AdminCoursesWorkspace'
import AdminLearnersReportPage from './AdminLearnersReportPage'
import AdminCertificatesWorkspace from './AdminCertificatesWorkspace'

vi.mock('../../store/useLmsStore', () => ({
  useLmsStore: (sel: any) =>
    sel({
      session: { role: 'super_admin', user: { id: 'u1', email: 'admin@cctsrc.test', role: 'super_admin' } },
      pushToast: vi.fn(),
    }),
}))

vi.mock('../../lib/auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'admin@cctsrc.test', role: 'super_admin' } }),
}))

const mockCourses = [
  {
    id: 'c-1',
    slug: 'interfaith-foundations',
    title: 'Interfaith Foundations',
    subtitle: 'Intro subtitle',
    description: 'Intro description',
    category: 'Comparative Interfaith Ethics',
    level: 'Beginner',
    priceNGN: 0,
    instructor: 'CCTSRC Faculty',
    tags: [],
    outcomes: ['Compare civic ethics respectfully'],
    estimatedHours: 2,
    certificateEnabled: true,
    certificatePassMark: 80,
    credentialType: 'certificate',
    createdAt: '2026-01-01',
    popularity: 10,
    isPublished: false,
    chapters: [
      {
        id: 'ch-1',
        title: 'Module 1',
        lessons: [
          {
            id: 'l-1',
            title: 'Lesson 1',
            isPreview: true,
            blocks: [{ type: 'paragraph', text: 'Sample academic reading paragraph.' }],
          },
        ],
      },
    ],
  },
]

vi.mock('../../lib/api/admin', () => ({
  fetchDashboardCounts: vi.fn(async () => ({
    newApplications: 0,
    students: 24,
    publishedCourses: 6,
    unreadMessages: 0,
    orders: 0,
    activeEnrollments: 18,
    issuedCertificates: 9,
    assessmentPassRate: 86,
  })),
  fetchAuditLog: vi.fn(async () => [
    { id: 'a1', at: '2026-12-01T10:00:00Z', actor: 'admin@cctsrc.test', action: 'course.publish', entity: 'course', entityId: 'c-1', detail: 'Published course' },
  ]),
  fetchLearnerProgressReport: vi.fn(async () => [
    {
      learnerId: 'stu-1',
      learnerName: 'Amina Yusuf',
      learnerEmail: 'amina@example.test',
      courseId: 'c-1',
      courseTitle: 'Interfaith Foundations',
      credentialType: 'certificate',
      lastStudied: '2026-12-01T12:00:00Z',
      progressPct: 100,
      assessmentScore: 90,
      passed80: true,
      certified: true,
    },
  ]),
  recordAudit: vi.fn(),
}))

vi.mock('../../lib/admin/hooks', () => ({
  useActor: () => 'admin@cctsrc.test',
  useDashboardCounts: () => ({
    data: { publishedCourses: 6, students: 24, activeEnrollments: 18, assessmentPassRate: 86, issuedCertificates: 9 },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAuditLog: () => ({
    data: [{ id: 'a1', at: '2026-12-01T10:00:00Z', actor: 'admin@cctsrc.test', action: 'course.publish', entity: 'course', entityId: 'c-1', detail: 'Published' }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAdminCourses: () => ({ data: mockCourses, isLoading: false, isError: false, refetch: vi.fn() }),
  useCourseStudioMeta: () => ({ data: {}, isLoading: false }),
  useSaveAdminCourse: () => ({ isPending: false, mutateAsync: vi.fn(async (c: any) => c) }),
  useSaveCourseStudioMeta: () => ({ isPending: false, mutateAsync: vi.fn(async () => ({})) }),
  useSetCourseStatus: () => ({ isPending: false, mutateAsync: vi.fn(async ({ course, status }: any) => ({ ...course, isPublished: status === 'published' })) }),
  useRestoreCourse: () => ({ isPending: false, mutateAsync: vi.fn() }),
  usePermanentlyDeleteCourse: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useCheckCourseSlug: () => ({ mutateAsync: vi.fn(async () => true) }),
  useAccess: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }),
  useGrantAccess: () => ({ isPending: false, mutateAsync: vi.fn(async () => undefined) }),
}))

vi.mock('../../lib/api/certificates', () => ({
  listAllCertificates: vi.fn(async () => [
    {
      id: 'cert-1',
      credential_code: 'CCT-ABCD-EFGH-JKLM',
      user_id: 'stu-1',
      course_id: 'c-1',
      course_title_snapshot: 'Interfaith Foundations',
      learner_name_snapshot: 'Amina Yusuf',
      score: 90,
      pass_mark_snapshot: 80,
      completed_at: '2026-12-01T12:00:00Z',
      issued_at: '2026-12-01T12:05:00Z',
      status: 'valid',
      revoked_at: null,
      revoked_reason: null,
      show_score: false,
    },
  ]),
  revokeCertificate: vi.fn(async () => ({ ok: true })),
  reissueCertificate: vi.fn(async () => ({ ok: true, code: 'CCT-NEW1-2345-6789' })),
}))

vi.mock('../../lib/api/feedback', () => ({
  listContentReports: vi.fn(async () => [
    {
      id: 'rep-1',
      course_id: 'c-1',
      lesson_id: 'l-1',
      reason: 'editorial_issue',
      details: 'Clarify historical timeline dates.',
      status: 'open',
      created_at: '2026-12-01T11:00:00Z',
    },
  ]),
  updateContentReportStatus: vi.fn(async () => {}),
  fetchCourseReviews: vi.fn(async () => []),
  listReportedCourseReviews: vi.fn(async () => []),
  hideCourseReview: vi.fn(async () => {}),
}))

function wrap(ui: React.ReactElement, initialEntries = ['/admin']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => cleanup())

describe('Alison-style Publisher & Admin Dashboard', () => {
  it('renders Overview KPI cards and required quick actions', () => {
    wrap(<AdminOverviewPage />)
    expect(screen.getByText('Published Courses')).toBeTruthy()
    expect(screen.getByText('Total Learners')).toBeTruthy()
    expect(screen.getByText('Active Enrollments')).toBeTruthy()
    expect(screen.getByText('80%+ Assessment Pass Rate')).toBeTruthy()
    expect(screen.getByText('Issued Certificates')).toBeTruthy()
    expect(screen.getByText('+ Create Course with AI')).toBeTruthy()
    expect(screen.getByText('+ Blank Course')).toBeTruthy()
    expect(screen.getByText('Review Content Flags')).toBeTruthy()
    expect(screen.getByText('Manage Certificates')).toBeTruthy()
  })

  it('opens 4-step Course Studio with AI Co-Author, generates draft outline, and keeps it Draft', async () => {
    wrap(<AdminCoursesWorkspace />, ['/admin/courses'])
    fireEvent.click(screen.getByText('Create Course with AI'))
    expect(screen.getByRole('dialog', { name: 'AI Course Co-Author' })).toBeTruthy()

    fireEvent.click(screen.getByText('Generate Full Course Outline'))
    await waitFor(() => expect(screen.getByText('Apply Outline to Draft Studio')).toBeTruthy())
    fireEvent.click(screen.getByText('Apply Outline to Draft Studio'))

    // Should navigate to Step 2 (Module Tree) and remain Draft (never auto-published)
    expect(screen.getByTestId('module-tree')).toBeTruthy()
    expect(screen.getAllByText('Draft').length).toBeGreaterThanOrEqual(2)

    // Navigate to Step 3 (80% Assessment) & Step 4 (Live Student Preview & Publishing Pipeline)
    fireEvent.click(screen.getByText('3. 80% Assessment'))
    expect(screen.getByText('80% Credential Assessment Summary')).toBeTruthy()

    fireEvent.click(screen.getByText('4. Preview & Publish'))
    expect(screen.getByText('Live Student Preview')).toBeTruthy()
    expect(screen.getByText('Publishing Pipeline')).toBeTruthy()
    expect(screen.getByText('Submit for Review')).toBeTruthy()
  })

  it('renders Learners Report with privacy notice and 80%+ metrics', async () => {
    wrap(<AdminLearnersReportPage />, ['/admin/learners'])
    expect(screen.getByText(/reflection_notes/i)).toBeTruthy()
    await waitFor(() => expect(screen.getByText('Amina Yusuf')).toBeTruthy())
    expect(screen.getByText('90%')).toBeTruthy()
    expect(screen.getAllByText('Certified').length).toBeGreaterThanOrEqual(2)
  })

  it('renders Certificates lookup and Content Flags moderation queue', async () => {
    wrap(<AdminCertificatesWorkspace />, ['/admin/certificates'])
    await waitFor(() => expect(screen.getByText('CCT-ABCD-EFGH-JKLM')).toBeTruthy())
    fireEvent.click(screen.getByText('Content Flags & Reviews Moderation'))
    await waitFor(() => expect(screen.getByText('Clarify historical timeline dates.')).toBeTruthy())
    expect(screen.getByText('Resolve')).toBeTruthy()
  })
})
