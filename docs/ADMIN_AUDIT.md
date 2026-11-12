# Admin Dashboard Audit (Step 0)

Audit of everything that exists before building the real role-based `/admin` dashboard
(roles, 13 modules, RLS, portal wiring). Source of truth for college rules:
`docs/source/prospectus.txt` (CCTSRC Prospectus 2025–2030, 134 pages, extracted text).

---

## 1. What exists and works (reuse)

### 1.1 Database schema (`supabase/migrations/001_init.sql` = `supabase/setup.sql`, 32,174 bytes)

| Area | Tables / objects | State |
|---|---|---|
| Identity | `profiles` (id, full_name, avatar_color, `role user_role`, faith flags) | ✅ exists; role enum too narrow (§2) |
| Academics | `programmes`, `sessions`, `units`, `enrollments`, `grades`, `attendance`, `timetable` | ✅ exists; missing lecturer assignment, registration/credit-load tables |
| Admissions | `applications`, `application_events`, `documents`, storage bucket + signed-URL RPCs (`submit_application`, `application_status`) | ✅ exists; `application_status` enum lacks Interview/Offer/Waitlisted/Denied |
| Content | `announcements`, `news`, `courses`, `chapters`, `lessons`, `site_settings` | ✅ exists |
| Commerce | `coupons`, `orders`, `order_items`, `course_access`, `progress`, `quiz_attempts`, `study_days` | ✅ exists (payments manual only) |
| Ops | `messages` (contact/partner/newsletter), `audit_log` | ✅ exists |
| Views | `student_gpa` | ⚠️ documented 5.0-scale default — must be 4.0 (§3.12) |

### 1.2 RLS in `001_init.sql`

- RLS enabled on every table (good baseline).
- Policies are almost all `is_admin()`-based: staff = binary admin/student split.
- Public RPCs `submit_application` / `application_status` keep the honeypot (reuse as-is).
- Trigger `prevent_profile_privilege_escalation` guards `role = 'admin'` — needs rewrite for 6 roles + "roles cannot be self-assigned".

### 1.3 Frontend / admin code (all working, reuse)

- Admin shell: `src/app/admin/AdminLayout.tsx` (sidebar, top bar), `src/app/RouteGuards.tsx` (`AdminRoute`), routes in `src/app/App.tsx`.
- 10 module pages under `src/pages/admin/` (barrel `AdminPages.tsx`): Overview, Applications, Students, Academics, Grades, Attendance, Announcements, Courses CMS, Inbox, Settings (+ `adminUi.tsx` shared widgets).
- Dual backend: `src/lib/api/admin.ts` branches Supabase-vs-local; local store `src/lib/admin/store.ts` (`cct:admin:v1`); hooks in `src/lib/admin/hooks.ts`.
- Auth: `src/lib/auth/AuthService.ts` (local + Supabase), `seedDemo.ts` (seeds `admin@cctsrc.test`), `redirect.ts` (`postAuthHome` — admins land on `/admin`).
- Content data: `src/data/{academics,admissions,fees,programmes,handbook}.ts` — curriculum, fee schedule, checklist copy.
- Tests: 36 passing (`logic`, `errors`, `admin store`, `seedDemo`, `redirect`).

### 1.4 Docs

- `docs/SETUP.md` (project + SQL setup, demo credentials), `docs/RLS_TESTS.sql` (manual checks), `docs/QA_CHECKLIST.md`.

---

## 2. Gaps (must be built)

### 2.1 Roles & authorization

- `user_role` enum is `('student','admin')` only. Need `super_admin`, `admissions`, `registrar`, `lecturer`, `finance`, `content_editor`.
  - `ALTER TYPE … ADD VALUE` runs in the same transaction in Supabase SQL Editor → unsafe. **Decision: convert `role` to `text` + `CHECK (role IN (…))`** and remap existing `'admin'` → `'super_admin'`.
- No `has_role()` helper; no per-role RLS policies; no "cannot self-assign role" enforcement beyond the old admin-only trigger.
- No staff/role management UI (assign by email, super admin only).
- `src/lib/auth/roles.ts` (permission map per module) does not exist.

### 2.2 Schema gaps → new migration `supabase/migrations/002_admin_roles.sql`

| Missing | Needed for |
|---|---|
| `application_checklist`, `application_classification` (unconditional / provisional ≤9cr / conditional GPA 2.5 / denied, reapply +1y) | Module 2 (§2.1–2.2) |
| `student_status_history` + reactivation notes | Module 3 (§3.4 six statuses) |
| `unit_lecturers` (lecturer ↔ unit assignment) | Module 4/5/6 — lecturer scoping |
| `registrations` + credit-load validation (UG FT 12–18 / PT 3–9; Grad FT 9–12 / PT 6–9; overload 21/15 only CGPA ≥3.5 + Dean approval), add/drop windows, refund tiers | Module 4 (§3.8) |
| `student_requests` (add/drop, excused absence, appeal, extension, transcript) with handler, decision notes, deadlines (appeal 30 days, Dean 15 bd, extension 10 bd, max 4/8 weeks) | Module 7 (§3.15 + Appendix forms) |
| `fee_schedule`, `invoices`, `ledger_entries`, `payments` (manual, reference/date/amount/receipt no.), `installment_plans`, `scholarships`, `holds` | Module 8 (§3.5) |
| `grade_flags` or computed view: probation / dismissal / graduation eligibility (flags inform only, never act) | Module 5 (§3.16, §6.1) |
| Attendance `late` status (0.5) + warning computation (1–2 → letter drop, 3 → F, staff-applied only) | Module 6 (§3.7/§3.9) |
| `application_status` enum: + `interview`, `offer_accepted`, `waitlisted`, `denied` | Module 2 workflow |
| `attendance_status` enum: + `late` | Module 6 |
| `student_gpa` view: rework to 4.0 scale, semester GPA + CGPA + degree class (§3.12) | Modules 5 + portal |

### 2.3 RLS rewrite

- Replace blanket `is_admin()` with `has_role(…)` per table:
  - students: own rows only (grades/attendance/requests/invoices visible when published/owned),
  - lecturers: rows for units in `unit_lecturers`,
  - finance: `finance` + `super_admin` only for money tables,
  - `faith_tradition`: selectable only by `admissions` + `super_admin` (column-level via view or restricted select policy on `applications`),
  - role writes on `profiles`: only `super_admin`, never self.
- `docs/RLS_TESTS.sql` must cover each of the 6 roles + anon + student.

### 2.4 Modules 1–13 vs existing pages

| Module | Existing | Gap |
|---|---|---|
| 1 Overview | counts (generic) | role-varied counts, audit feed, quick actions |
| 2 Applications | list/detail, events, docs | checklist per level, classification, Admit → student ID generator, WhatsApp/mailto, CSV |
| 3 Students | list, status | status history, advisor, track, reactivation notes, CSV |
| 4 Academics | programmes/units/sessions | registration windows, lecturer assignment, credit-load checks, add/drop + refunds |
| 5 Grades | grid CA/exam, publish | W/I/AU, 4.0 points, I→F 30-day reminder, retakes (§3.14), GPA/CGPA, classification, flags |
| 6 Attendance | present/absent/excused | `late`=0.5, policy warnings |
| 7 Requests | ❌ none | full module + student portal forms |
| 8 Finance | course access grant/revoke only | fee schedule, invoices, ledger, manual payments, receipts, installments, scholarships, balances, hold |
| 9 Announcements & News | basic CRUD | audience targeting, scheduling, pinning |
| 10 Short Courses CMS | ✅ mostly complete | quiz builder depth, preview-as-student (verify) |
| 11 Inbox | list/status | — verify |
| 12 Settings & Staff | site settings | fee-schedule year, FAQ, staff role assignment (super admin only) |
| 13 Audit log | read filters | before/after payloads for grade/status/role/payment/access/admission |

### 2.5 Portal wiring

`src/pages/PortalPages.tsx` still renders sample data for Grades/GPA, Attendance, Requests, Finance. Must read admin-written published data (grades + GPA/CGPA, attendance, registration, requests with status, fee statement/ledger/receipts, announcements).

### 2.6 Security

- `SUPABASE_SERVICE_ROLE_KEY` must stay out of `src/` (currently clean — keep it that way).
- zod validation on admin writes + DB CHECK constraints.
- Honeypot on public RPCs: already present, keep.

---

## 3. Known prospectus contradictions (recorded, not silently resolved)

1. **Minimum CGPA for graduation:** §3.17 UG ≥1.5 vs §3.16 probation <2.0 vs §2.2 conditional admission GPA 2.5. → UI shows all three contexts with their citations; no single global constant.
2. **Credit minimums:** §6.1 table (e.g. Master ≥60) vs programme totals in the body (e.g. MCE 48). → Graduation flag reports both.
3. **Refund tiers:** §3.5 (100% / 50% / none) vs §3.8 (100% / 20% / none). → Finance module defaults to §3.8 (registration section) and exposes §3.5 tiers in the fee-schedule note; both cited.
4. **TOEFL requirement:** 70 vs 80 in different sections.

## 4. Prospectus citations used by the build

| Rule | Section |
|---|---|
| Application document checklist | §2.1 |
| Admission classifications (unconditional / provisional ≤9 cr / conditional 2.5 GPA / denial, reapply after 1 year; validity 1 year) | §2.2 |
| Six academic statuses | §3.4 |
| Fee schedule, installments, scholarships (25/50/75/100%) | §3.5 |
| Attendance policy (1–2 unexcused → letter drop; 3 → F) | §3.7 |
| Session Jan–Dec; registration Jul 1–Aug 31, Nov 1–Dec 31; credit loads; overload 21/15 (CGPA ≥3.5 + Dean) | §3.2, §3.8 |
| Late arrival = 0.5 | §3.9 |
| Grading 4.0 (A 80–100=4.0, B 70–79=3.0, C 60–69=2.0, D 50–59=1.0, F<50=0; W/I/AU=0 pts; I→F after 30 days) | §3.12 |
| Degree classification (First 3.50–4.00, 2:1 3.00–3.49, 2:2 2.50–2.99, Third 2.00–2.49, Pass 1.50–1.99) | §3.12 |
| Retakes/repeats → CGPA | §3.14 |
| Appeals (30 days; Dean 15 business days; extension 10 business days; max 4wk UG / 8wk grad) | §3.15 |
| Probation (<2.0 UG / <2.5 grad, or 2+ F) & dismissal | §3.16 |
| Graduation requirements narrative + §6.1 table (Cert 30/1.5, Dip 60/1.5, Bach 74–140/1.5, Master 60/2.5, PhD 48+diss/3.0) | §3.17, §6.1 |
| Drop refunds (0–7d 100%, 8–21d 20%, 22d+ none) | §3.8 |

---

## 5. Build plan (per task order)

1. **Step 1** — `002_admin_roles.sql` (roles, `has_role()`, new tables, per-role RLS, 4.0 views), regenerate `supabase/setup.sql` = idempotent 001+002, `docs/SETUP.md` first-super-admin SQL, `docs/RLS_TESTS.sql` per-role, `src/lib/auth/roles.ts` + tests.
2. **Step 2** — admin shell: role-aware sidebar/topbar/breadcrumbs/role badge, Overview (role-varied), Staff, Settings.
3. **Step 3** — Applications (checklist, workflow, classification, Admit→ID) + Students (status history).
4. **Step 4** — Academics (registration/credit-load), Grades (4.0 GPA logic + tests), Attendance.
5. **Step 5** — Requests, Finance, Announcements/News, Inbox, Courses CMS, Audit log.
6. **Step 6** — Portal wiring (replace sample data), QA checklist, README.

Payments remain **manual only** (no Paystack/gateway). `supabase/setup.sql` remains the single combined idempotent script.
