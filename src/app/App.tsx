import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { MarketingLayout, AuthLayout, AppLayout, ReaderLayout } from './layouts'
import { AdminLayout } from './admin/AdminLayout'
import { ProtectedRoute, GuestOnlyRoute, AdminRoute } from './RouteGuards'

const HomePage = lazy(() => import('../pages/HomePage'))
const CatalogPage = lazy(() => import('../features/catalog/CatalogPage').then(m => ({ default: m.CatalogPage })))
const CourseDetailPage = lazy(() => import('../features/catalog/CourseDetailPage').then(m => ({ default: m.CourseDetailPage })))
const CheckoutPage = lazy(() => import('../features/checkout/CheckoutPage').then(m => ({ default: m.CheckoutPage })))
const ReaderPage = lazy(() => import('../features/reader/ReaderPage').then(m => ({ default: m.ReaderPage })))
const LoginPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.LoginPage })))
const SignupPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.SignupPage })))
const ForgotPasswordPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.ForgotPasswordPage })))
const ResetPasswordPage = lazy(() => import('../features/auth/AuthPages').then(m => ({ default: m.ResetPasswordPage })))
const OnboardingPage = lazy(() => import('../features/app/OnboardingPage').then(m => ({ default: m.OnboardingPage })))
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
const AdminOverviewPage = lazy(() => import('../pages/admin/AdminOverviewPage'))
const AdminCoursesWorkspace = lazy(() => import('../pages/admin/AdminCoursesWorkspace'))
const AdminLearnersReportPage = lazy(() => import('../pages/admin/AdminLearnersReportPage'))
const AdminCertificatesWorkspace = lazy(() => import('../pages/admin/AdminCertificatesWorkspace'))

const Site = {
  FaqPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.FaqPage }))),
  TermsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.TermsPage }))),
  PrivacyPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.PrivacyPage }))),
}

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
  ['/programmes/doctorate', '/courses?credential=Doctorate'],
  ['/programmes/short-courses', '/courses?credential=Short%20Course'],
  ['/programmes/:slug', '/courses'],
  ['/departments', '/courses'],
  ['/departments/:slug', '/courses'],
  ['/admissions', '/signup'],
  ['/admissions/apply', '/signup'],
  ['/admissions/requirements', '/faq'],
  ['/admissions/entrance-exam', '/faq'],
  ['/admissions/status', '/courses'],
  ['/research', '/courses'],
  ['/publications', '/courses'],
  ['/chaplain-corps', '/courses'],
  ['/partners', '/courses'],
  ['/news', '/'],
  ['/news/:slug', '/'],
  ['/contact', '/faq'],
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
        <Route path="/checkout/:slug" element={<CheckoutPage />} />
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

      <Route path="/app" element={<Navigate to="/courses" replace />} />
      <Route path="/portal" element={<Navigate to="/courses" replace />} />
      <Route path="/portal/dashboard" element={<Navigate to="/courses" replace />} />
      <Route path="/dashboard" element={<Navigate to="/courses" replace />} />
      <Route path="/my-courses" element={<Navigate to="/courses" replace />} />

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/orders/:id" element={<OrderReceiptPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/certificates/:courseId" element={<CertificatePage />} />
      </Route>

      <Route element={<ReaderLayout />}>
        <Route path="/learn/:courseSlug/:lessonId" element={<ReaderPage />} />
      </Route>

      <Route element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route path="/admin" element={<AdminOverviewPage />} />
        <Route path="/admin/courses" element={<AdminCoursesWorkspace />} />
        <Route path="/admin/learners" element={<AdminLearnersReportPage />} />
        <Route path="/admin/certificates" element={<AdminCertificatesWorkspace />} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  )
}