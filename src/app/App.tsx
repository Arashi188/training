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
const AdminCertificatesPage = lazy(() => import('../pages/admin/AdminPhase8BPage').then(m => ({ default: m.AdminCertificatesPage })))
const AdminLearnerInspectorPage = lazy(() => import('../pages/admin/AdminPhase8BPage').then(m => ({ default: m.AdminLearnerInspectorPage })))
const AdminLedgerPage = lazy(() => import('../pages/admin/AdminPhase8BPage').then(m => ({ default: m.AdminLedgerPage })))

const Site = {
  AboutPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.AboutPage }))),
  AccreditationPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.AccreditationPage }))),
  LeadershipPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.LeadershipPage }))),
  OfficialNoticePage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.OfficialNoticePage }))),
  SimpleInfoPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.SimpleInfoPage }))),
  DepartmentsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.DepartmentsPage }))),
  DepartmentDetailPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.DepartmentDetailPage }))),
  ResearchPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.ResearchPage }))),
  PublicationsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.PublicationsPage }))),
  ChaplainCorpsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.ChaplainCorpsPage }))),
  PartnersPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.PartnersPage }))),
  NewsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.NewsPage }))),
  NewsDetailPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.NewsDetailPage }))),
  ContactPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.ContactPage }))),
  FaqPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.FaqPage }))),
  TermsPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.TermsPage }))),
  PrivacyPage: lazy(() => import('../pages/SitePages').then(m => ({ default: m.PrivacyPage }))),
}
const Prog = {
  ProgrammesPage: lazy(() => import('../pages/ProgrammePages').then(m => ({ default: m.ProgrammesPage }))),
  ProgrammeLevelPage: lazy(() => import('../pages/ProgrammePages').then(m => ({ default: m.ProgrammeLevelPage }))),
  ProgrammeDetailPage: lazy(() => import('../pages/ProgrammePages').then(m => ({ default: m.ProgrammeDetailPage }))),
}
const Adm = {
  AdmissionsPage: lazy(() => import('../pages/AdmissionsPages').then(m => ({ default: m.AdmissionsPage }))),
  ApplyPage: lazy(() => import('../pages/AdmissionsPages').then(m => ({ default: m.ApplyPage }))),
  StatusPage: lazy(() => import('../pages/AdmissionsPages').then(m => ({ default: m.StatusPage }))),
}
const Prospectus = {
  GovernancePage: lazy(() => import('../pages/ProspectusPages').then(m => ({ default: m.GovernancePage }))),
  HandbookPage: lazy(() => import('../pages/ProspectusPages').then(m => ({ default: m.HandbookPage }))),
  AcademicsPage: lazy(() => import('../pages/ProspectusPages').then(m => ({ default: m.AcademicsPage }))),
  FeesPage: lazy(() => import('../pages/ProspectusPages').then(m => ({ default: m.FeesPage }))),
  AdmissionsRequirementsPage: lazy(() => import('../pages/ProspectusPages').then(m => ({ default: m.AdmissionsRequirementsPage }))),
}
const Portal = {
  PortalPage: lazy(() => import('../pages/PortalPages').then(m => ({ default: m.PortalPage }))),
}
const Admin = {
  AdminDashboardPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminDashboardPage }))),
  AdminApplicationsPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminApplicationsPage }))),
  AdminStudentsPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminStudentsPage }))),
  AdminAcademicsPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminAcademicsPage }))),
  AdminGradesPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminGradesPage }))),
  AdminAttendancePage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminAttendancePage }))),
  AdminRequestsPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminRequestsPage }))),
  AdminFinancePage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminFinancePage }))),
  AdminContentPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminContentPage }))),
  AdminCoursesPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminCoursesPage }))),
  AdminOrdersPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminOrdersPage }))),
  AdminInboxPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminInboxPage }))),
  AdminSettingsPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminSettingsPage }))),
  AdminStaffPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminStaffPage }))),
  AdminAiPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminAiPage }))),
  AdminAuditPage: lazy(() => import('../pages/admin/AdminPages').then(m => ({ default: m.AdminAuditPage }))),
}

function Fallback() { return <div className="min-h-[40vh] flex items-center justify-center text-slate-500">Loading…</div> }

export function App() {
  return (
    <Suspense fallback={<Fallback />}>
    <Routes>
      <Route element={<MarketingLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/courses" element={<CatalogPage />} />
        <Route path="/study-pathways" element={<StudyPathwaysPage />} />
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
        <Route path="/courses/:slug/certificate" element={<CertificateRequirementsPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/certificates/:code" element={<CertificateViewPage />} />
        <Route path="/about" element={<Site.AboutPage />} />
        <Route path="/about/accreditation" element={<Site.AccreditationPage />} />
        <Route path="/about/leadership" element={<Site.LeadershipPage />} />
        <Route path="/about/governance" element={<Prospectus.GovernancePage />} />
        <Route path="/official-notice" element={<Site.OfficialNoticePage />} />
        <Route path="/about/doctorate-professorial-policy" element={<Site.SimpleInfoPage title="Doctorate & Professorial Policy" />} />
        <Route path="/handbook" element={<Prospectus.HandbookPage />} />
        <Route path="/academics" element={<Prospectus.AcademicsPage />} />
        <Route path="/fees" element={<Prospectus.FeesPage />} />
        <Route path="/programmes" element={<Prog.ProgrammesPage />} />
        <Route path="/programmes/certificate-diploma" element={<Prog.ProgrammeLevelPage level="certificate-diploma" />} />
        <Route path="/programmes/bachelor" element={<Prog.ProgrammeLevelPage level="bachelor" />} />
        <Route path="/programmes/graduate" element={<Prog.ProgrammeLevelPage level="graduate" />} />
        <Route path="/programmes/professional" element={<Prog.ProgrammeLevelPage level="professional" />} />
        <Route path="/programmes/:slug" element={<Prog.ProgrammeDetailPage />} />
        <Route path="/departments" element={<Site.DepartmentsPage />} />
        <Route path="/departments/:slug" element={<Site.DepartmentDetailPage />} />
        <Route path="/admissions" element={<Adm.AdmissionsPage />} />
        <Route path="/admissions/apply" element={<Adm.ApplyPage />} />
        <Route path="/admissions/requirements" element={<Prospectus.AdmissionsRequirementsPage />} />
        <Route path="/admissions/entrance-exam" element={<Navigate to="/admissions/requirements" replace />} />
        <Route path="/admissions/status" element={<Adm.StatusPage />} />
        <Route path="/research" element={<Site.ResearchPage />} />
        <Route path="/publications" element={<Site.PublicationsPage />} />
        <Route path="/chaplain-corps" element={<Site.ChaplainCorpsPage />} />
        <Route path="/partners" element={<Site.PartnersPage />} />
        <Route path="/news" element={<Site.NewsPage />} />
        <Route path="/news/:slug" element={<Site.NewsDetailPage />} />
        <Route path="/contact" element={<Site.ContactPage />} />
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

      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/portal" element={<Portal.PortalPage />} />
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
        <Route path="/admin" element={<Admin.AdminDashboardPage />} />
        <Route path="/admin/applications" element={<Admin.AdminApplicationsPage />} />
        <Route path="/admin/students" element={<Admin.AdminStudentsPage />} />
        <Route path="/admin/academics" element={<Admin.AdminAcademicsPage />} />
        <Route path="/admin/grades" element={<Admin.AdminGradesPage />} />
        <Route path="/admin/attendance" element={<Admin.AdminAttendancePage />} />
        <Route path="/admin/requests" element={<Admin.AdminRequestsPage />} />
        <Route path="/admin/finance" element={<Admin.AdminFinancePage />} />
        <Route path="/admin/content" element={<Admin.AdminContentPage />} />
        <Route path="/admin/courses" element={<Admin.AdminCoursesPage />} />
        <Route path="/admin/orders" element={<Admin.AdminOrdersPage />} />
        <Route path="/admin/certificates" element={<AdminCertificatesPage />} />
        <Route path="/admin/learners" element={<AdminLearnerInspectorPage />} />
        <Route path="/admin/ledger" element={<AdminLedgerPage />} />
        <Route path="/admin/inbox" element={<Admin.AdminInboxPage />} />
        <Route path="/admin/settings" element={<Admin.AdminSettingsPage />} />
        <Route path="/admin/staff" element={<Admin.AdminStaffPage />} />
        <Route path="/admin/ai" element={<Admin.AdminAiPage />} />
        <Route path="/admin/audit" element={<Admin.AdminAuditPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  )
}
