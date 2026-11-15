# CCTSRC Website, Student Portal & Short-Course Store

Vite + React + TypeScript + Tailwind + zustand + react-router project for **Covenant Christian Theological Seminary & Research Centre (CCTSRC)**.

- **Phases 1–4:** UI, routes, reader/quizzes/cart, branding, prospectus content, admissions, browser-local demo data (`lumen:v2`), Supabase scaffolding (schema/RLS/RPCs), React Query layer, and the original browser-local admin dashboard.
- **Role-based admin dashboard (current):** `/admin` rebuilt on Supabase RLS with **13 modules** — Overview, Applications, Students, Academics, Grades, Attendance, Requests, Finance, Announcements & News, Short Courses CMS, Inbox, Settings & Staff, Audit log — plus Orders & access. Six staff roles (`super_admin`, `admissions`, `registrar`, `lecturer`, `finance`, `content_editor`) enforced by RLS + `has_role()` and mirrored in the UI (`src/lib/auth/roles.ts`). The **student portal reads what admin writes** (published grades with GPA/CGPA, attendance, registration windows, requests, fee statement/receipts, announcements).

> **Payments:** out of scope. Checkout is a manual/confirm flow (`payment_status='demo'`); no Paystack or payment gateway is integrated. Fees are invoiced and paid manually in the Finance module with printable receipts.

## What was built (admin dashboard)

- **Roles & security:** role → module matrix (`MODULE_ROLES`), capability gates (publish grades, decide requests, manage money, assign roles…), `AdminRoute` guard, role-aware sidebar/top bar/breadcrumbs, and SQL-side `has_role()` policies on every table. Roles cannot be self-assigned; the first super admin is created via SQL (`docs/SETUP.md`).
- **Modules:** role-varied dashboard; Applications (§2.1 checklists, status workflow, admission classification, Admit → configurable student ID); Students (§3.4 statuses + history); Academics (programmes/sessions/units, §3.8 registration windows, lecturer assignment, credit-load checks); Grades (4.0 grid, W/I/AU, draft→publish, I→F after 30 days, retakes, GPA/CGPA, advisory probation/graduation flags); Attendance (§3.7 late=0.5 and penalty warnings); Requests (five §3.15 types with business-day deadlines and overdue highlighting); Finance (§3.5 fee schedule, invoices, manual payments + printable receipts, ledger, holds, 3–4 installments, scholarships); Announcements & News; Short Courses CMS; Inbox; Settings & Staff (role assignment by email, student ID format, fee year); Audit log (read-only, before/after detail). Every list has search/filters/sort/pagination/empty/loading/error states, toasts, confirm dialogs and CSV export.
- **Rule modules with tests:** `src/lib/academics.ts`, `src/lib/requests.ts`, `src/lib/finance.ts`, `src/lib/admissions.ts`, `src/lib/auth/roles.ts`, `src/app/admin/nav.ts` — 120+ Vitest cases.
- **Dual backend:** every function in `src/lib/api/admin.ts` branches Supabase ↔ browser-local store (`cct:admin:v1`), so the whole admin works with no `.env` at all.
- **Portal wiring:** `/portal` matches the signed-in user to a student record and renders only published grades (with semester GPA, CGPA and projected class), attendance, §3.8 registration windows, filed requests with due dates, invoices/receipts/hold, and published announcements; statement and receipt printing included.
- **Fail-closed auth:** a production build with neither Supabase credentials nor `VITE_DEMO_MODE=true` disables sign-in entirely (see Environment variables).
- **Migrations:** `supabase/migrations/001`–`004` (init, admin dashboard + RLS, status/audit RPCs, self-service hardening). `supabase/setup.sql` is the single combined idempotent script — regenerate it after adding a migration. Setup: `docs/SETUP.md`; role matrix + acceptance walkthrough: `docs/QA_CHECKLIST.md`; DB role tests: `docs/RLS_TESTS.sql`.
- **SEO/safety:** `public/robots.txt` disallows `/admin`, `/portal`, `/learn`.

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

- **Auth fails closed:** in a production build, sign-in is only available when either Supabase credentials are set **or** `VITE_DEMO_MODE=true` (`src/lib/env.ts`). A build with neither refuses every login — this is intentional, so a misconfigured deployment can never expose the documented demo admin account. **Before deploying, set `VITE_DEMO_MODE=true` (demo/local backend) or the Supabase variables (real backend) on the host.**
- `VITE_DEMO_MODE=true`: enables the browser-local backend (admin store, applications, local accounts). Without it and without Supabase keys, the app builds fine but nobody can sign in.
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`: switch auth, admin data and the public application flow to Supabase (RLS enforced). Both must be present — partial configuration falls back to the fail-closed path.

**Current production (Vercel):** runs **Supabase-only** — Production env holds `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` and **no** `VITE_DEMO_MODE`. Local dev keeps the browser-local backend (`npm run dev` works without any env; add `.env.local` to develop against Supabase instead).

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

## Promote the first super admin

Staff sign up normally at `/signup` — roles are never chosen at sign-up and cannot be self-assigned (DB trigger + UI). After the first staff account exists, promote it in the SQL Editor (see `docs/SETUP.md`):

```sql
update public.profiles set role = 'super_admin' where lower(email) = 'you@example.com';
```

The super admin can then assign every other role (`admissions`, `registrar`, `lecturer`, `finance`, `content_editor`) **by email** at `/admin/staff`. Roles are enforced by `has_role()` RLS policies — a role that cannot open a module is also blocked at the database.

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
- Admin (role-gated): `/admin` (Dashboard), `/admin/applications`, `/admin/students`, `/admin/academics`, `/admin/grades`, `/admin/attendance`, `/admin/requests`, `/admin/finance`, `/admin/content`, `/admin/courses`, `/admin/orders`, `/admin/inbox`, `/admin/settings`, `/admin/staff`, `/admin/audit` — menu items are hidden per role and every route is guarded by `AdminRoute` + RLS. Local backend: sign in as `admin@cctsrc.test` / `Admin1234!` (auto-seeded super admin) and `demo@cctsrc.test` / `Demo1234!` (student). In Supabase mode, promote the first super admin via SQL instead (see above).

## Assumptions

- **Grading scale:** 4.0 per the client's CCTSRC Prospectus 2025–2030 §3.12 (A 80–100 = 4.0, B 70–79 = 3.0, C 60–69 = 2.0, D 50–59 = 1.0, F <50 = 0.0, no E) — implemented in `src/lib/logic.ts`, `brand.gradingScale`, portal UI and seed demo; kept configurable in logic/SQL view.
- **Content source of truth:** page copy for accreditation, fees, admissions, academics, governance and the handbook is transcribed from the client-supplied prospectus PDF into `src/data/*` (see file headers for section references). Where the prospectus contradicts itself (e.g. credit totals), the discrepancy is recorded in the relevant `notes` field rather than silently resolved.
- **Student ID format:** `CCT/<year>/<4-digit-seq>` (e.g. `CCT/2026/0001`), configurable at *Settings* (`site_settings.student_id_format`); the admin **Admit** action generates and assigns it (Supabase RPC + local branch).
- **Application reference:** `CCT-<year>-<5 chars>`, generated by the `submit_application` RPC (Supabase) or the client helper (local backend).
- **Demo mode:** `VITE_DEMO_MODE` enables the browser-local backend; production builds without it and without Supabase keys fail closed (no sign-in).
- **Cannot execute SQL/verify live:** schema, RLS, RPCs, storage policies, and acceptance criteria requiring a live Supabase project are provided as SQL/docs/checklists for you to run and validate.
- **hCaptcha/Turnstile:** documented as recommended next hardening step; not implemented. Honeypot fields should be included in public forms as specified.
- **Lesson rendering:** blocks/Markdown must be sanitized; avoid `dangerouslySetInnerHTML` with unsanitized content in all future wiring.

## Intentionally left out / still to wire

- **Payment gateway:** not integrated (by requirement). Finance is manual: invoices, payments, printable receipts, holds.
- **Document upload from the public form:** the apply form records document **names**; actual file upload into the private `application-documents/pending/<uuid>/` bucket (with MIME/size validation) and signed-URL preview are Supabase-side items still to wire (admin document display already resolves signed URLs when paths exist).
- **Short-course lesson block CMS:** the Courses CMS edits catalogue metadata (title/copy/price/publish), not the lesson block/quiz builder format.
- **Offline queue integration:** `src/lib/offlineQueue.ts` exists but is not yet debounced into lesson/quiz/study writes.
- **Seed completeness:** `scripts/seed-content.ts` / `scripts/seed-demo-users.ts` remain env-gated scaffolds for a live Supabase project.
- **RLS verification on a live project:** `docs/RLS_TESTS.sql` must be run client-side against the real database (cannot be executed from this environment).
- **Automated email/SMTP flows:** application/decision notifications are WhatsApp/mailto links only; SMTP is documented, not built.

## Quality checks

- `npx tsc --noEmit -p tsconfig.app.json` — zero TypeScript errors (strict: unused locals/params are errors).
- `npm run build` — clean production build (Vite chunk-size warning may appear).
- `npm test` — Vitest: **120+ tests across 12 files** (grading/GPA logic, admissions rules, academics §3.7/3.8/3.12/3.14–3.17, request deadlines, finance splits/numbering/balances, roles, nav, admin store, auth seed).

For manual end-to-end verification, use **`docs/QA_CHECKLIST.md`** (13 modules + portal + acceptance walkthrough) and **`docs/RLS_TESTS.sql`** once Supabase is configured.
