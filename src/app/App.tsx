import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { MarketingLayout, AuthLayout, AppLayout, ReaderLayout } from './layouts'
import { AdminLayout } from './admin/AdminLayout'
import { ProtectedRoute, GuestOnlyRoute, AdminRoute } from './RouteGuards'

const HomePage = lazy(() => import('../pages/HomePage'))
const CatalogPage = lazy(() => import('../features/catalog/CatalogPage').then(m => ({ default: m.CatalogPage })))
const CourseDetailPage = lazy(() => import('../features/catalog/CourseDetailPage').then(m => ({ default: m.CourseDetailPage })))
const ReaderPage = lazy(() => import('../features/reader/ReaderPage').then(m => ({ default: m.ReaderPage })))
const LoginPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.SignupPage })))
const ForgotPasswordPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.ResetPasswordPage })))
const OnboardingPage = lazy(() => import('../features/app/OnboardingPage').then(m => ({ default: m.OnboardingPage })))
const MyCoursesPage = lazy(() => import('../features/app/MyCoursesPage').then(m => ({ default: m.MyCoursesPage })))
const OrdersPage = lazy(() => import('../features/app/OrdersPage').then(m => ({ default: m.OrdersPage })))
const OrderReceiptPage = lazy(() => import('../features/app/OrdersPage').then(m => ({ default: m.OrderReceiptPage })))
const AccountPage = lazy(() => import('../features/app/AccountPage').then(m => ({ default: m.AccountPage })))
const CertificatePage = lazy(() => import('../features/app/CertificatePage').then(m => ({ default: m.CertificatePage })))
const NotFoundPage = lazy(() => import('../features/marketing/NotFoundPage').then(m => ({ default: m.NotFoundPage })))
const CertificateViewPage = lazy(() => import('../pages/CertificatePage'))
const VerifyPage = lazy(() => import('../pages/VerifyPage'))
const CertificateRequirementsPage = lazy(() => import('../pages/CertificateRequirementsPage'))
const StudyPathwaysPage = lazy(() => import('../pages/StudyPathwaysPage'))
const CommunityPage = lazy(() => import('../pages/CommunityPage'))
const AdminCoursesPage = lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminCoursesPage })))
const AdminStudioOverviewPage = lazy(() => import('../pages/admin/AdminStudioPages').then(m => ({ default: m.AdminStudioOverviewPage })))
const AdminCertificatesPage = lazy(() => import('../pages/admin/AdminPhase8BPage').then(m => ({ default: m.AdminCertificatesPage })))
const AdminLearnerInspectorPage = lazy(() => import('../pages/admin/AdminPhase8BPage').then(m => ({ default: m.AdminLearnerInspectorPage })))

const Site = {
  FaqPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.FaqPage }))),
  TermsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.TermsPage }))),
  PrivacyPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.PrivacyPage }))),
}

const Portal = {
  PortalPage: lazy(() => import('../pages/PortalPages').then(m => ({ default: m.PortalPage }))),
}

/** Old institutional URLs keep working as silent redirects; no university UI is rendered. */
const LEGACY_MARKETING_ROUTES = [
  ['/about', '/'],
  ['/about/accreditation', '/faq'],
  ['/about/leadership', '/faq'],
  ['/about/governance', '/faq'],
  ['/about/doctorate-professorial-policy', '/faq'],
  ['/official-notice', '/faq'],
  ['/handbook', '/faq'],
  ['/academics', '/courses'],
  ['/fees', '/courses'],
  ['/programmes', '/courses'],
  ['/programmes/certificate-diploma', '/courses?credential=Diploma'],
  ['/programmes/bachelor', '/courses'],
  ['/programmes/graduate', '/courses?credential=Diploma'],
  ['/programmes/professional', '/courses?credential=Certificate'],
  ['/programmes/:slug', '/courses'],
  ['/departments', '/courses'],
  ['/departments/:slug', '/courses'],
  ['/admissions', '/signup'],
  ['/admissions/apply', '/signup'],
  ['/admissions/requirements', '/faq'],
  ['/admissions/entrance-exam', '/faq'],
  ['/admissions/status', '/portal'],
  ['/research', '/courses'],
  ['/publications', '/courses'],
  ['/chaplain-corps', '/courses'],
  ['/partners', '/courses'],
  ['/news', '/'],
  ['/news/:slug', '/'],
  ['/contact', '/faq'],
] as const

/** Old admin modules map to the closest studio view. Aliases are staff-gated;
 *  the target route re-applies its own role/module gate. */
const LEGACY_ADMIN_ROUTES = [
  ['/admin/applications', '/admin/learners'],
  ['/admin/students', '/admin/learners'],
  ['/admin/academics', '/admin/learners'],
  ['/admin/grades', '/admin/learners'],
  ['/admin/attendance', '/admin/learners'],
  ['/admin/requests', '/admin/learners'],
  ['/admin/finance', '/admin'],
  ['/admin/orders', '/admin'],
  ['/admin/ledger', '/admin'],
  ['/admin/content', '/admin/courses'],
  ['/admin/inbox', '/admin'],
  ['/admin/settings', '/admin'],
  ['/admin/staff', '/admin'],
  ['/admin/ai', '/admin'],
  ['/admin/audit', '/admin'],
] as const

function Fallback() { return <div className="min-h-[40vh] flex items-center justify-center text-slate-500">Loading…</div> }

export function App() {
  return (
    <Suspense fallback={<Fallback />}>
    <Routes>
      <Route element={<MarketingLayout />}>
        {LEGACY_MARKETING_ROUTES.map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}
        <Route index element={<HomePage />} />
        <Route path="/courses" element={<CatalogPage />} />
        <Route path="/study-pathways" element={<StudyPathwaysPage />} />
        <Route path="/community" element={<CommunityPage kind="webinars" />} />
        <Route path="/community/webinars" element={<CommunityPage kind="webinars" />} />
        <Route path="/community/blog" element={<CommunityPage kind="blog" />} />
        <Route path="/community/stories" element={<CommunityPage kind="stories" />} />
        <Route path="/courses/:slug/certificate" element={<CertificateRequirementsPage />} />
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/certificates/:code" element={<CertificateViewPage />} />
        <Route path="/faq" element={<Site.FaqPage />} />
        <Route path="/terms" element={<Site.TermsPage />} />
        <Route path="/privacy" element={<Site.PrivacyPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<GuestOnlyRoute><LoginPage /></GuestOnlyRoute>} />
        <Route path="/signup" element={<GuestOnlyRoute><SignupPage /></GuestOnlyRoute>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {LEGACY_ADMIN_ROUTES.map(([from, to]) => (
        <Route key={from} path={from} element={<AdminRoute><Navigate to={to} replace /></AdminRoute>} />
      ))}
      <Route path="/app" element={<Navigate to="/portal" replace />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/portal" element={<Portal.PortalPage />} />
        <Route path="/portal/dashboard" element={<Navigate to="/portal" replace />} />
        <Route path="/dashboard" element={<Navigate to="/portal" replace />} />
        <Route path="/my-courses" element={<MyCoursesPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:id" element={<OrderReceiptPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/certificates/:courseId" element={<CertificatePage />} />
      </Route>

      <Route element={<ReaderLayout />}>
        <Route path="/learn/:courseSlug/:lessonId" element={<ReaderPage />} />
      </Route>

      <Route element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route path="/admin" element={<AdminStudioOverviewPage />} />
        <Route path="/admin/courses" element={<AdminCoursesPage />} />
        <Route path="/admin/learners" element={<AdminLearnerInspectorPage />} />
        <Route path="/admin/certificates" element={<AdminCertificatesPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  )
}
