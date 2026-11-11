# QA Checklist (Visitor / Student / Admin)

Run with a configured Supabase project (or demo mode where applicable). Mark pass/fail and notes.

**Without Supabase (browser-local backend):** everything below runs against `localStorage` — sign in as `admin@cctsrc.test` / `Admin1234!` for the admin modules and `demo@cctsrc.test` / `Demo1234!` as a student. Admin-side checks in scope: 10 modules at `/admin` (dashboard counts, applications workflow/admit, students, grade entry + publish, announcements/news, courses CMS, orders/access/coupons, inbox, settings, audit), public surfaces reflecting admin edits (announcement bar, `/news`, `/faq`, contact/partner/newsletter inbox, catalogue price/publish state), and admin changes visible after reload. DB-only checks (signed-URL documents, RLS, RPCs) require Supabase.

## Visitor (public)
- [ ] Home and all public routes load without console errors; deep-link refresh works (BrowserRouter + SPA fallback).
- [ ] Official Notice appears on all programme pages, `/official-notice`, footer, and in apply flow with required acknowledgement.
- [ ] No invented fees/dates/accreditations; "in progress" labels intact.
- [ ] Published news, programmes, site settings, and published short courses load from DB (or seeded content).
- [ ] Contact/partner/newsletter forms submit and create `messages` records (DB) with success feedback; honeypot present.
- [ ] `/admin` and `/portal` have noindex/robots disallow (if implemented) and are not publicly exposed.

## Application flow
- [ ] Submit application with document upload (PDF/JPG/PNG <=5MB, names/paths stored; contents in private bucket under `pending/`).
- [ ] Receive reference `CCT-<year>-<5 chars>` and success page with next steps + prefilled WhatsApp/mailto.
- [ ] Status lookup returns status only for matching reference+email; no direct table access leak.
- [ ] Admin sees application in list/detail, can preview documents via signed URL, change status with note (event history), export CSV, and contact applicant.

## Student (authenticated)
- [ ] Sign up/in/out, password reset flows work (Supabase Auth + custom SMTP noted for production).
- [ ] Profile auto-created; cannot change own `role`, `student_id`, `programme_id` (UI and RLS/trigger enforced).
- [ ] Portal shows DB-backed overview, grades/GPA (published only), attendance, timetable, announcements with read/unread, results/printable statement.
- [ ] Short-course catalog/access from DB; free enrollment creates `course_access`; guest cart merges on login.
- [ ] Lesson progress, quiz answers, study time sync to DB with debounce; offline writes queued and retried without losing completed lessons.
- [ ] Orders saved with `payment_status='demo'`; checkout clearly labeled Demo (no gateway).
- [ ] Student cannot access `/admin` (redirect/guard) and direct API calls are blocked by RLS.

## Admin (role-gated)
- [ ] Admin login and `/admin` access (sidebar/top bar/breadcrumbs, distinct layout).
- [ ] Dashboard: counts, recent audit activity, quick actions.
- [ ] Applications: search/filter/sort/paginate, detail, status changes + events, WhatsApp/mailto, CSV export, admit creates/links student profile and generates student ID; auto-link on later signup.
- [ ] Students: list/profile, edit programme/level, CSV export.
- [ ] Academics: programmes, sessions (current), units, bulk enrollment, grade entry grid (CA+exam, auto total/letter/points, draft then publish), attendance sheet bulk mark, timetable slots.
- [ ] Announcements/News: create/edit/schedule/pin/publish, audience targeting, public news visibility.
- [ ] Short Courses CMS: courses/chapters/lessons CRUD, Markdown+block/quiz builder (stored in existing blocks format), reorder, preview flags, price/category/level, publish/unpublish, preview as student.
- [ ] Orders & Access: demo orders list, coupon management, grant/revoke course access with reason (audited).
- [ ] Inbox: contact/partner/newsletter messages with status/filters, newsletter CSV export.
- [ ] Settings: announcement bar, contact details, FAQ entries reflected on public site.
- [ ] Audit log: read-only, filterable (grades/app status/access/role changes recorded).

## Security & data
- [ ] No service-role key in `src/` or built bundle.
- [ ] RLS blocks cross-user reads/writes and privilege escalation (see `docs/RLS_TESTS.sql`).
- [ ] Faith-tradition data admin-only and not exposed to other students/logs/exports unless explicitly included.
- [ ] Validation via zod (client) and DB constraints/enums; sanitized rendering (no unsanitized `dangerouslySetInnerHTML`).

## Build & tests
- [ ] `npm run build` passes with zero TypeScript errors.
- [ ] Vitest passes for pure logic (GPA, reference/student ID, access checks, coupon, streak).
- [ ] Demo mode (`VITE_DEMO_MODE=true`) behavior and "Use demo account" visibility as specified.
