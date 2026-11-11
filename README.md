# CCTSRC Website, Student Portal & Short-Course Store

Vite + React + TypeScript + Tailwind + zustand + react-router project for **Covenant Christian Theological Seminary & Research Centre (CCTSRC)**.

- **Phase 1–3:** UI, routes, reader/quizzes/cart, branding, programmes/admissions/portal pages, and browser-local demo data (`lumen:v2`).
- **Phase 4 (in progress):** Supabase backend scaffolding (schema/RLS/RPCs/storage policies draft), typed client, API repository layer with Supabase-or-local branching, React Query hooks, **functional admin dashboard** (all 10 modules), Vitest logic + admin-store tests, offline queue utility, seed script scaffolds, and setup/QA/RLS docs. **Supabase end-to-end integration is not complete** (see “Intentionally left out / still to wire”) — without `.env` credentials the app runs fully on the browser-local backend.

> **Payments:** out of scope. Checkout remains a **Demo** flow behind the existing mock/payment interface. Orders are intended to be stored with `payment_status='demo'`. No Paystack or payment gateway is integrated.

## What changed (Phase 4 so far)

- **Dependencies:** added `@supabase/supabase-js`, `@tanstack/react-query`, `zod`, and `vitest`.
- **Environment & safety:** `.gitignore` updated to ignore `.env`, `.env.*` (keeps `.env.example`). `.env.example` added. **Service-role key must never appear in `src/` or any built bundle** (scripts use server env only).
- **Supabase foundations:** `src/lib/supabase/client.ts` (`supabase` client + `supabaseConfigured`), `src/types/db.ts` (hand-written DB types), `src/lib/api/*` repository stubs (`applications`, `content`, `portal`, `admin`, `index`) so components should not call Supabase directly.
- **Auth:** `src/lib/auth/SupabaseAuthService.ts` added (behind existing `AuthService` interface patterns). Existing local/demo auth/store flows remain in place for current UI; full swap/removal of `LocalAuthService` and end-to-end Supabase session/profile wiring is pending.
- **Data fetching:** React Query provider wired in `src/main.tsx` (`src/lib/queryClient.ts`).
- **Admin panel (functional):** `/admin` routes, role-gated guard (`AdminRoute`), sidebar layout with mobile nav (`src/app/admin/AdminLayout.tsx`), and 10 working modules — Dashboard (live counts + recent audit + quick actions), Applications (search/filter/status workflow/admit/CSV), Students (search/edit/grades/CSV), Academics (grade entry with live 4.0-scale preview, draft→publish, bulk publish), Announcements & News (CRUD, publish/pin, admin-only sample flag), Short Courses CMS (title/copy/category/level/price/publish overlay), Orders & Access (orders, audited grant/revoke, coupon activate/deactivate), Inbox (filters/reply/archive/CSV), Settings (announcement bar, contact email, FAQ editor), Audit log (searchable). Modules use React Query hooks (`src/lib/admin/hooks.ts`) over `src/lib/api/admin.ts`, which branches Supabase ↔ the browser-local store (`src/lib/admin/store.ts`, key `cct:admin:v1`).
- **Offline sync scaffold:** `src/lib/offlineQueue.ts` provides local queue + retry helpers for lesson/quiz/study writes; integration into learning flows and DB upserts is pending.
- **Pure logic + tests:** `src/lib/logic.ts` and `src/lib/logic.test.ts` (Vitest) covering GPA/letter-points/total, application ref and student ID generation, course access checks, coupon calculation, streak helper. Scripts: `npm test`.
- **Database & docs:** `supabase/setup.sql` (combined, idempotent-oriented draft) and `supabase/migrations/001_init.sql` (copy) with schema, enums, triggers (profile auto-create, privilege-escalation prevention, audit hooks), `is_admin()` security-definer helper, RLS policies (baseline), app RPCs `submit_application`/`application_status`, GPA view, and storage policy notes. `docs/SETUP.md`, `docs/RLS_TESTS.sql`, `docs/QA_CHECKLIST.md`.
- **Seed scaffolds:** `scripts/seed-content.ts`, `scripts/seed-demo-users.ts` (env-gated, no hardcoded secrets).
- **SEO/safety:** `public/robots.txt` disallows `/admin`, `/portal`, `/learn`. (Add `noindex` meta per admin/portal pages as part of final wiring if not already present.)

## Tech stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4, `clsx`, Inter + Fraunces
- `react-router-dom` (BrowserRouter), SPA fallbacks: `public/_redirects`, `vercel.json`
- `zustand` (persist) — UI/local-only state (guest cart, reader prefs, drafts/scroll) per Phase 4 intent
- `@tanstack/react-query` for server fetching/caching
- `@supabase/supabase-js` (Auth, Postgres, Storage)
- `zod` for validation
- `vitest` for pure logic tests

## Prerequisites

- Node.js 18+ and npm
- A Supabase project (for backend features)

## Install & run

```bash
npm install
npm run dev
```

Build and tests:

```bash
npm run build   # tsc -b && vite build (0 TS errors expected)
npm test        # vitest run
```

## Environment variables

### Client (`.env.local`, exposed to Vite build — safe values only)

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_DEMO_MODE=true
```

- `VITE_DEMO_MODE=true`: keeps demo/local development experience available (e.g. demo account flows where implemented). With missing Supabase keys, app should remain buildable and demo-capable as currently implemented; full Supabase-backed behavior requires valid keys and DB setup.

### Server/scripts (`.env`, **never** in `src/` or client bundle)

```env
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
ALLOW_DEMO_SEED=false
DEMO_ADMIN_EMAIL=admin@cctsrc.test
DEMO_ADMIN_PASSWORD=ChangeMe123!
DEMO_STUDENT_EMAIL=demo@cctsrc.test
DEMO_STUDENT_PASSWORD=Demo1234!
```

See `.env.example` for the full template.

## Exact Supabase setup steps

1. **Create project:** Supabase Dashboard → New project (org, name, DB password, region).
2. **Copy keys:** Project Settings → API: Project URL and anon key → `.env.local`; service_role key → script `.env` only.
3. **Run database setup:** SQL Editor → New query → paste **all** of `supabase/setup.sql` → Run. Review output (includes tables, enums, RLS enable/policies, `is_admin()`, triggers, `submit_application`/`application_status` RPCs, GPA view, audit triggers, storage notes).
   - Optional: apply files in `supabase/migrations/` in order instead.
4. **Storage bucket:** Storage → New bucket `application-documents`, **private**. Set allowed MIME types to PDF/JPG/PNG and 5 MB limit. Apply storage policies (examples commented in `setup.sql`) so anon can upload only under `pending/<uuid>/`, no anon read/update/delete, admins access via signed URLs.
5. **Auth:** Authentication → Providers: Email enabled. URL Configuration: set Site URL and Redirect URLs for local (`http://localhost:5173/**`) and production. **Before launch:** configure custom SMTP (built-in email is rate-limited).
6. **Promote first real admin:** after the admin signs up, run in SQL Editor (see below).
7. **Seed (optional):** run seed scripts with service-role env configured (see below).
8. **Verify:** run manual checks in `docs/RLS_TESTS.sql` and follow `docs/QA_CHECKLIST.md`.

Detailed click-by-click instructions: **`docs/SETUP.md`**.

## Promote the first admin

Roles must never be changed from the UI. After the admin user creates an account and has a `profiles` row:

```sql
update public.profiles set role = 'admin' where email = 'admin@example.com';
```

(Replace with the real admin email. This requires appropriate SQL access in Supabase.)

## How to run the seed scripts

> Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in environment. Service-role key is **server-side only**.

- **Content seed (scaffold):** programmes/units/courses/coupons/news/settings — extend as needed for full chapters/lessons/blocks mapping.
  ```bash
  npx tsx scripts/seed-content.ts
  ```
- **Demo users seed:** only when explicitly allowed. Creates demo admin/student; credentials from env (no hardcoded secrets). **Delete demo users before launch.**
  ```bash
  # PowerShell example
  $env:ALLOW_DEMO_SEED='true'; npx tsx scripts/seed-demo-users.ts
  # bash
  ALLOW_DEMO_SEED=true npx tsx scripts/seed-demo-users.ts
  ```

## Deployment notes (documented, not automated)

- Deploy to Netlify or Vercel with SPA fallback (`public/_redirects`, `vercel.json` already present). Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEMO_MODE` in host env.
- Configure custom domain and update Supabase Auth Site URL/Redirect URLs.
- Free Supabase projects may pause when inactive (resume from dashboard).
- Application decisions: prefilled WhatsApp/mailto buttons for now; automated email is a later phase.

## Key routes

- Public: `/`, `/courses`, `/courses/:slug`, `/about/*`, `/about/governance`, `/official-notice`, `/handbook`, `/academics`, `/fees`, `/programmes/*`, `/programmes/:slug`, `/departments/*`, `/admissions`, `/admissions/apply`, `/admissions/requirements`, `/admissions/status`, `/research`, `/publications`, `/chaplain-corps`, `/partners`, `/news`, `/news/:slug`, `/contact`, `/faq`, `/terms`, `/privacy` (`/admissions/entrance-exam` redirects to `/admissions/requirements`)
- Auth: `/login`, `/signup`, `/forgot-password`, `/reset-password`
- Portal (protected): `/portal`, `/my-courses`, `/orders`, `/orders/:id`, `/account`, `/certificates/:courseId` (`/dashboard` redirects to `/portal`)
- Reader: `/learn/:courseSlug/:lessonId`
- Admin (role-gated): `/admin`, `/admin/applications`, `/admin/students`, `/admin/academics`, `/admin/content`, `/admin/courses`, `/admin/orders`, `/admin/inbox`, `/admin/settings`, `/admin/audit` — sign in as `admin@cctsrc.test` / `Admin1234!` (auto-seeded local account; `role='admin'` is granted by email match in `AuthService`). In Supabase mode, promote a real admin via SQL instead (see above).

## Assumptions

- **Grading scale:** 4.0 per the client's CCTSRC Prospectus 2025–2030 §3.12 (A 80–100 = 4.0, B 70–79 = 3.0, C 60–69 = 2.0, D 50–59 = 1.0, F <50 = 0.0, no E) — implemented in `src/lib/logic.ts`, `brand.gradingScale`, portal UI and seed demo; kept configurable in logic/SQL view.
- **Content source of truth:** page copy for accreditation, fees, admissions, academics, governance and the handbook is transcribed from the client-supplied prospectus PDF into `src/data/*` (see file headers for section references). Where the prospectus contradicts itself (e.g. credit totals), the discrepancy is recorded in the relevant `notes` field rather than silently resolved.
- **Student ID format:** `CCT/<year>/<4-digit-seq>` (e.g. `CCT/2026/0001`) implemented in logic helper; admin “Admit” DB workflow must generate/assign via auditable backend logic when fully wired.
- **Application reference:** `CCT-<year>-<5 chars>` (RPC and client helper aligned in spirit; ensure single source of truth in production).
- **Demo mode:** `VITE_DEMO_MODE` controls demo affordances; existing browser-local demo data flows may coexist until fully replaced by Supabase-backed flows.
- **Cannot execute SQL/verify live:** schema, RLS, RPCs, storage policies, and acceptance criteria requiring a live Supabase project are provided as SQL/docs/checklists for you to run and validate.
- **hCaptcha/Turnstile:** documented as recommended next hardening step; not implemented. Honeypot fields should be included in public forms as specified.
- **Lesson rendering:** blocks/Markdown must be sanitized; avoid `dangerouslySetInnerHTML` with unsanitized content in all future wiring.

## Intentionally left out / still to wire (Phase 4 scope)

- **Payment gateway:** not integrated (by requirement). Manual grant/revoke access only; orders demo.
- **Full Supabase data/auth swap:** complete `SupabaseAuthService` integration into app session/store lifecycle, removal of `LocalAuthService` from runtime paths, profile/role loading from DB, and consistent `supabaseConfigured`/demo fallbacks across all screens.
- **DB-backed replacement of all simulated flows:** public content (news/settings/FAQ/courses) reads from DB everywhere, contact/partner/newsletter writes to `messages`, applications submit via RPC + storage upload to `application-documents/pending/<uuid>/` with validation/limits, status lookup via RPC, portal (grades/GPA/attendance/timetable/announcements read/unread/orders/access) fully DB-backed.
- **Admin depth:** signed-URL document previews, full CMS block/quiz builder in the existing lesson-block format (the short-course CMS currently edits catalogue metadata, not lesson blocks), bulk attendance sheet, and programmatic pagination/toasts remain to be wired; the 10 modules' list/form/filter/export/audit flows are implemented against `src/lib/api/*` with local fallback.
- **Offline queue integration:** debounce and enqueue/retry wired into lesson progress, quiz attempts, and study time sync so **no completed lesson is lost** on unreliable connections.
- **Seed completeness:** `scripts/seed-content.ts` must fully migrate all 6 short courses (chapters/lessons/blocks/quizzes), programmes, units, coupons, news, and settings; `scripts/seed-demo-users.ts` should seed sample grades/attendance/enrollments/progress and be extended as needed.
- **RLS/storage hardening pass:** production-grade policy review/tightening, storage bucket MIME/size enforcement details, and comprehensive `docs/RLS_TESTS.sql` execution against a live project.
- **Automated email/SMTP flows beyond auth config notes:** not built (documented).

## Quality checks

- `npm run build` — passes with zero TypeScript errors (Vite chunk-size warning may appear).
- `npm test` — Vitest passes for pure logic (GPA, refs/IDs, access, coupons, streak).

For manual end-to-end verification, use **`docs/QA_CHECKLIST.md`** and **`docs/RLS_TESTS.sql`** once Supabase is configured.
