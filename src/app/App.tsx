import { Navigate, Route, Routes } from 'react-router-dom'
import { MarketingLayout, AuthLayout, AppLayout, ReaderLayout } from './layouts'
import { AdminLayout } from './admin/AdminLayout'
import { ProtectedRoute, GuestOnlyRoute, AdminRoute } from './RouteGuards'
import HomePage from '../pages/HomePage'
import { CatalogPage } from '../features/catalog/CatalogPage'
import { CourseDetailPage } from '../features/catalog/CourseDetailPage'
import { ReaderPage } from '../features/reader/ReaderPage'
// dashboard route redirected to portal
import { LoginPage, SignupPage, ForgotPasswordPage, ResetPasswordPage } from '../features/auth/AuthPages'
import { OnboardingPage } from '../features/app/OnboardingPage'
import { MyCoursesPage } from '../features/app/MyCoursesPage'
import { OrdersPage, OrderReceiptPage } from '../features/app/OrdersPage'
import { AccountPage } from '../features/app/AccountPage'
import { CertificatePage } from '../features/app/CertificatePage'
import * as Site from '../pages/SitePages'
import * as Prog from '../pages/ProgrammePages'
import * as Adm from '../pages/AdmissionsPages'
import * as Prospectus from '../pages/ProspectusPages'
import * as Portal from '../pages/PortalPages'
import * as Admin from '../pages/admin/AdminPages'
import { NotFoundPage } from '../features/marketing/NotFoundPage'

export function App() {
  return (
    <Routes>
      <Route element={<MarketingLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/courses" element={<CatalogPage />} />
        <Route path="/courses/:slug" element={<CourseDetailPage />} />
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
        <Route path="/admin/inbox" element={<Admin.AdminInboxPage />} />
        <Route path="/admin/settings" element={<Admin.AdminSettingsPage />} />
        <Route path="/admin/staff" element={<Admin.AdminStaffPage />} />
        <Route path="/admin/ai" element={<Admin.AdminAiPage />} />
        <Route path="/admin/audit" element={<Admin.AdminAuditPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
