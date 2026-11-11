import { officialNotice } from '../../config/brand'

function Card({ title, children }: { title: string; children: any }) {
  return <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm"><h2 className="font-semibold mb-2">{title}</h2><div className="text-sm text-slate-700 space-y-2">{children}</div></section>
}

export function AdminDashboardPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-sm text-slate-600">Phase 4 foundation: connect the admin modules to `src/lib/api/admin.ts` for live counts, recent audit activity, and quick actions. When backend access is configured and you are an admin, protected queries will populate these modules.</p>
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {['New applications','Students','Published courses','Unread messages'].map((t)=>(<Card key={t} title={t}><p>Count placeholder — wire to `fetchDashboardCounts()`.</p></Card>))}
      </div>
      <Card title="Recent activity (audit log)"><p>Read-only feed placeholder — wire to `audit_log`.</p></Card>
      <Card title="Quick actions"><ul className="list-disc pl-5"><li>Review applications</li><li>Publish grades</li><li>Grant course access</li><li>Create announcement/news</li></ul></Card>
    </div>
  )
}

function Stub({ title, notes }: { title: string; notes: string[] }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <Card title="Implementation status">
        <p>This admin module UI shell is in place for Phase 4. Connect repository calls in <code>src/lib/api/admin.ts</code> (and module-specific APIs), React Query hooks, tables/forms, and secure backend operations.</p>
        <ul className="list-disc pl-5">{notes.map(n=><li key={n}>{n}</li>)}</ul>
        <p className="text-xs text-slate-500">Payments remain demo (`payment_status='demo'`), manual grant/revoke only. {officialNotice}</p>
      </Card>
    </div>
  )
}

export function AdminApplicationsPage() { return <Stub title="Applications" notes={['List/detail, signed-URL doc previews, status changes + application_events, WhatsApp/mailto, CSV export','Admit creates/links student profile and generates student ID (configurable format)','Applicant auto-linked when email later signs up']} /> }
export function AdminStudentsPage() { return <Stub title="Students" notes={['List/profile with enrollments, grades, attendance, course access','Edit programme/level, CSV export']} /> }
export function AdminAcademicsPage() { return <Stub title="Academics" notes={['Programmes, sessions (one current), units, bulk enrollment','Grade entry grid per unit/session: CA+exam, auto total/letter/points, draft then publish','Attendance sheet per unit/date (bulk mark), timetable slots']} /> }
export function AdminContentPage() { return <Stub title="Announcements & News" notes={['Create/edit/schedule/pin/publish; announcements targeted to all/programme/level','News posts for public site; read/unread tracking for announcements']} /> }
export function AdminCoursesPage() { return <Stub title="Short Courses CMS" notes={['Courses/chapters/lessons CRUD in existing blocks format','Markdown + structured builder for takeaways/notes/code/quizzes with explanations','Reorder, preview lessons, pricing/category/level, publish/unpublish, preview as student']} /> }
export function AdminOrdersPage() { return <Stub title="Orders & Access" notes={['Orders list (all demo), coupon management','Grant/revoke course access with reason (audited)']} /> }
export function AdminInboxPage() { return <Stub title="Inbox" notes={['Contact/partner/newsletter messages with status and filters','CSV export of newsletter signups']} /> }
export function AdminSettingsPage() { return <Stub title="Settings" notes={['Announcement bar text, contact details, FAQ entries (site_settings)']} /> }
export function AdminAuditPage() { return <Stub title="Audit log" notes={['Read-only, filterable log of grade/application/access/role changes']} /> }
