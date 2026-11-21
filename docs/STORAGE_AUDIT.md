# Storage Audit

**Date:** 2026-11-20 (updated 2026-11-21, Step 3 pass)  
**Scope:** Admin modules and public/learner-facing features across `src/`, `src/lib/api/*`, `src/lib/admin/*`, `src/store/*`, `src/lib/auth/*`, `supabase/setup.sql`, and migrations `002`–`009`.  
**Storage classes:** **Supabase** (Postgres/RPC/storage/auth) vs **browser-local** (`cct:admin:v1`, `cct:applications`, `cct:apply-draft`, `lumen:v2:*`, `lumen:sync:queue`, `cct:bar`, `cct:cookie`, `cctsrc:voice:*`, local staff-role/session/reset keys).  
**Rule:** Anything a learner or the public sees/depends on as canonical state is marked **must be server-backed**.

## Step 3 pass (2026-11-21)

- **`VITE_BACKEND_MODE`** added (`supabase` | `demo`). `vite.config.ts` fails production builds when `VITE_BACKEND_MODE=demo` or when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` are missing.
- **`src/lib/dataGuard.ts`** added as the single canonical-data fallback gate. In `supabase` mode, `canUseCanonicalLocalFallback()` returns false; `readAdmin`/`writeAdmin`/`readApplications`/`writeApplications` throw `CanonicalDataError` instead of reading/writing browser-local canonical stores.
- **Scan test** added: `src/lib/dataGuard.scan.test.ts` fails if direct `localStorage`/`sessionStorage` write patterns or `cct:admin` canonical keys appear outside allowed modules. Current result: passing.
- **Allowed local storage (supabase mode):** UI prefs/dismissals (`cct:bar`, `cct:cookie`), guest cart/UI LMS state in `lumen:v2:*` (with sync-queue caveat below), drafts (`cct:apply-draft`, `cct:admin:course-draft:*` - must be labeled "draft saved on this device"), voice prefs (`cctsrc:voice:*`, `lumen:v2:voice:*`), progress/quiz sync queue (`lumen:sync:queue` - must show "not yet synced" indicator + automatic retry; **not fully wired as end-to-end canonical sync**).
- **Not allowed in supabase mode:** silent browser fallback for canonical/shared learner/public/admin data. Failed canonical reads/writes must show clear error+retry; nothing saved to browser.

### Offenders / remaining status (Step 3 scan)

| Area | Current status | Offender / remaining | Priority |
|---|---|---|---|
| `src/pages/AdmissionsPages.tsx` | Fixed in this pass | Local `cct:applications` fallback is guarded by `canUseCanonicalLocalFallback()` (demo only). Draft `cct:apply-draft` remains allowed (device-local). Status lookup shows clear error in supabase mode when service unavailable. | P1 addressed |
| `src/lib/admin/store.ts` (`cct:admin:v1`) | Fixed in this pass | `readAdmin`/`writeAdmin`/`readApplications`/`writeApplications` throw `CanonicalDataError` in supabase mode. Demo mode still uses local store by design. | P1 addressed |
| `src/lib/api/admin.ts` settings fallbacks | Fixed in this pass | Removed `readAdmin()`/`settingsLocal()` fallbacks inside Supabase-configured settings branches; safe defaults used when keys missing. | P1 addressed |
| Grades (`api/admin.ts`, portal/admin UI) | Partially addressed | Supabase-first when configured; demo fallback throws in supabase mode via store guard. Needs explicit error+retry UI on query failure in all student/admin surfaces. | P1 remaining (UI) |
| Requests (`api/admin.ts`, portal/admin UI) | Partially addressed | Supabase-first when configured; demo fallback guarded. Needs explicit error+retry UI on failure surfaces. | P1 remaining (UI) |
| Announcements/News (`api/admin.ts`, public/admin UI) | Partially addressed | Supabase-first when configured; no silent local fallback in supabase mode. Public pages should show clear error+retry on fetch failure. | P1 remaining (UI) |
| Inbox/messages (`api/admin.ts`, admin UI) | Partially addressed | Supabase-first when configured; guarded. Needs clear error+retry on failure. | P1 remaining (UI) |
| Settings (`api/admin.ts`, admin/public UI) | Partially addressed | Supabase-first; safe defaults in supabase branch fixed. Needs clear error+retry on save/fetch failure surfaces. | P1 remaining (UI) |
| Student progress/quiz (`useLmsStore.ts`, `offlineQueue.ts`) | Not migrated | Local-primary in UI; `lumen:sync:queue` exists but not fully wired end-to-end. Allowed only as sync queue with visible "not yet synced" indicator + automatic retry - **indicator/retry not fully implemented**. | P1 remaining |
| Orders/enrollments/purchases/cart (`useLmsStore.ts`) | Not migrated | Guest cart allowed as local UX; durable orders/entitlements/purchases are canonical and must be server-backed before launch. | P1/P2 remaining |
| Auth demo/local (`AuthService.ts`, `seedDemo.ts`) | Guarded by env | Local backend enabled only in DEV or `VITE_DEMO_MODE=true`; production build requires Supabase env. | Acceptable by design |
| `AccountPage.tsx` local export/reset | Allowed local | Operates on local LMS blob; Supabase account deletion is separate. No canonical fallback. | P3 acceptable |
| Static catalog fallback (`src/data/courses.ts`, course pages) | Guarded | Production DB-read failures show error+retry; static fallback allowed only in DEV or `VITE_ALLOW_STATIC_FALLBACK=true`. | Addressed (quick-fix) |

**Scan allowlist (direct localStorage/sessionStorage writes):** `src/lib/storage.ts`, `src/lib/dataGuard.ts`, `src/lib/dataGuard.scan.test.ts`, `src/lib/offlineQueue.ts`, `src/lib/speech/voicePrefs.ts`, `src/lib/admin/courseDrafts.ts`, `src/store/useLmsStore.ts`, `src/features/reader/ReadAloudPlayer.tsx`, `src/app/layouts.tsx`, `src/lib/auth/AuthService.ts`, `src/lib/auth/seedDemo.ts`, `src/lib/auth/seedDemo.test.ts`, `src/features/app/AccountPage.tsx`, `src/pages/AdmissionsPages.tsx`. Any new direct browser-storage write outside these files fails `dataGuard.scan.test.ts`.


## Summary (one row per module)

| Module | Storage class | Learner or public visible |
|---|---|---|
| Applications / admissions (submit, status lookup, admin review/admit, checklist, documents) | Hybrid (browser fallback) | Yes |
| Students / admit record / claim-linkage / admin link-unlink-regenerate | Hybrid (browser fallback) | Yes |
| Auth / identity / staff role assignment / profile prefs (voice merge) | Hybrid (browser fallback) | Yes |
| Grades | Hybrid (browser fallback) | Yes |
| Attendance | Hybrid (browser fallback) | Yes |
| Requests (add/drop, excused absence, appeal, extension, transcript) | Hybrid (browser fallback) | Yes |
| Finance (ledger, invoices, payments/receipts, holds, installments, scholarships/awards) | Hybrid (browser fallback) | Yes |
| Announcements | Hybrid (browser fallback) | Yes |
| News | Hybrid (browser fallback) | Yes |
| Inbox messages (contact/partner/newsletter) | Hybrid (browser fallback) | Yes |
| Settings (announcement bar, contact details, FAQ, fee year, student ID format) | Hybrid (browser fallback) | Yes |
| Student progress (lesson progress, quiz answers/attempts, study days/streaks) | Hybrid (browser fallback) | Yes |
| Short-course catalog/curriculum & admin CMS (courses/chapters/lessons, archive/version history) | Hybrid (browser fallback) | Yes |
| Course access grants (short-course entitlements) | Hybrid (browser fallback) | Yes |
| Orders & coupons (LMS/cart/checkout, admin view/overrides) | Hybrid (browser fallback) | Yes |
| Academic structure (sessions, units, lecturer assignments, timetable context) | Hybrid (browser fallback) | Yes (derived/partial) |
| Pronunciations (read-aloud overrides) | Hybrid (browser fallback) | Yes |
| Audit log | Hybrid (browser fallback) | No |
| Cart / guest checkout / coupon application state (ephemeral UX) | Browser only | Yes (UX only) |
| Read-aloud voice prefs & per-lesson resume | Browser only | No |
| UI dismissals / local notices | Browser only | No |
| Offline sync queue (scaffold) | Browser only | No |
| Account export / local reset / demo behavior | Browser only | No |

_Notes:_ "Hybrid (browser fallback)" = Supabase-backed canonical path exists or is primary in configured environments, but browser-local/static fallback or local-primary UI paths remain in some modes/flows (see detailed audit). Short-course CMS is now server-backed in Supabase mode with archive/version history; static data is used only in dev or when `VITE_ALLOW_STATIC_FALLBACK=true`, and production DB-read failures surface an error+retry instead of stale content.

## Launch priority (from `docs/PROGRESS.md`, 2026-11-17→2026-11-19)

1. **P0 — Unblock safe staging verification of canonical, server-backed flows:** H6 safety hold remains (7 suspect records untouched, no destructive ops), QA paused; seeded role credentials/data and some checks blocked. Section 5 claim/admit/linkage is API-verified on staging (`004/005`) but admin UX hardening, targeted tests/RLS matrix, and Playwright J1–J7/evidence remain pending/not done.
2. **P1 — Public/learner-facing records must be server-backed & RLS-verified before launch:** applications/admissions, student linkage/profile identity, grades, attendance, requests, finance/holds/receipts, published announcements/news, inbox/contact submissions, and learner progress/orders/access as cross-device canonical state.
3. **P2 — Close hybrid/local-only admin & curriculum gaps:** many admin modules are dual-backend (Supabase when configured, else local stores). Short-course CMS/curriculum authoring is local/admin-store only (not Supabase course tables). Course access/orders admin views and coupon overrides have local-only or partial behavior.
4. **P3 — Browser-local UX/device state (acceptable if non-canonical):** read-aloud voice prefs/resume, UI dismissals, drafts, guest cart, and offline queue scaffolding; must not become system of record for public/learner outcomes.

## Audit table

| Priority | Module / feature | Facing | Storage backend(s) | Reads/writes (key files) | Learner/public sees? | Notes |
|---|---|---|---|---|---|---|
| P0/P1 | **Applications / admissions** (submit, status lookup, admin review/admit, checklist, documents) | Public form + status lookup; admin admissions | **Supabase:** `applications`, `application_events`, `application_checklist`, bucket `application-documents`, RPCs `submit_application`, `application_status`, `set_application_status`, `admit_application`. **Local:** `cct:applications`, `cct:apply-draft` | `src/pages/AdmissionsPages.tsx`, `src/lib/api/applications.ts`, `src/lib/api/admin.ts`, `src/pages/admin/AdminApplicationsPage.tsx`, `src/lib/admin/store.ts` | **Yes — must be server-backed** | Dual/hybrid: Supabase RPCs/DB+storage when configured; local form/store otherwise. Local form records doc names only (no upload). Local admit/checklist differs from staged DB flow. |
| P0/P1 | **Students / admit record / claim-linkage / admin link-unlink-regenerate** | Learner claim/link & profile; admin students/admissions/registrar | **Supabase:** `students`, `profiles`, `applications.linked_user_id`, `audit_log`, RPCs `claim_student_record`, `regenerate_student_claim_code`, `admin_link_student`, `admin_unlink_student`, `admit_application`. **Local:** `cct:admin:v1.students` | `src/lib/api/admin.ts`, `src/pages/PortalPages.tsx`, `src/pages/admin/AdminStudentsPage.tsx`, `src/lib/admin/hooks.ts`, `src/lib/admin/store.ts` | **Yes — must be server-backed** | API-verified on staging; admin UX hardening/RLS matrix/UI QA pending. `claimStudentRecord` requires Supabase. |
| P0/P1 | **Auth / identity / staff role assignment / profile prefs (voice merge)** | Public, learner, admin | **Supabase:** `auth.users`, `profiles`, `delete_own_account` RPC, session/profile APIs. **Local:** `lumen:v2:users/session/session:temp/resets/admin:pwcheck`, local staff-role map (`localRoles`) | `src/lib/auth/AuthService.ts`, `SupabaseAuthService.ts`, `useAuth.tsx`, `seedDemo.ts`, `localRoles.ts`, `src/lib/api/admin.ts`, `src/lib/api/portal.ts`, `src/features/reader/ReaderPage.tsx` | **Yes — must be server-backed** (real/staging/prod) | Fails closed if neither Supabase nor local backend enabled. Local auth stores hashed creds/reset tokens in browser (demo). Voice prefs: local-first with best-effort profile merge when available. |
| P1 | **Grades** | Learner portal (published) + admin | **Supabase:** `grades` (+ units/sessions/profiles refs), RLS own-published/admin. **Local:** `cct:admin:v1.grades` | `src/lib/api/admin.ts`, `src/lib/admin/hooks.ts`, `src/lib/admin/store.ts`, `src/pages/admin/AdminGradesPage.tsx`, `src/pages/PortalPages.tsx` | **Yes — must be server-backed** | Dual backend. Portal shows only published grades for student. |
| P1 | **Attendance** | Learner portal + admin | **Supabase:** `attendance_records`. **Local:** `cct:admin:v1.attendance` | `src/lib/api/admin.ts`, `src/lib/admin/store.ts`, `src/pages/admin/AdminAttendancePage.tsx`, `src/pages/PortalPages.tsx` | **Yes — must be server-backed** | Dual backend; keying/upsert semantics differ by path. |
| P1 | **Requests** (add/drop, excused absence, appeal, extension, transcript) | Learner submit/withdraw/view; admin decide | **Supabase:** `student_requests` (holds/constraints in schema). **Local:** `cct:admin:v1.requests` | `src/lib/api/admin.ts`, `src/lib/requests.ts`, `src/lib/admin/store.ts`, `src/pages/admin/AdminRequestsPage.tsx`, `src/pages/PortalPages.tsx` | **Yes — must be server-backed** | Dual backend; timelines/due/overdue derived in app. |
| P1 | **Finance** (ledger, invoices, payments/receipts, holds, installments, scholarships/awards) | Learner portal + admin finance | **Supabase:** `invoices`, `payments`, `ledger_entries`, `student_holds`, `installment_plans`, `scholarships`, `scholarship_awards`. **Local:** `cct:admin:v1.invoices/payments/ledger/holds/installments/scholarships/scholarshipAwards` | `src/lib/api/admin.ts`, `src/lib/finance.ts`, `src/lib/admin/store.ts`, `src/pages/admin/AdminFinancePage.tsx`, `src/pages/PortalPages.tsx` | **Yes — must be server-backed** | Dual backend; ledger/payment/balance consistency depends on backend path. Holds affect access outcomes. |
| P1 | **Announcements** | Public/portal (published) + admin | **Supabase:** `announcements` (`announcement_reads` in schema). **Local:** `cct:admin:v1.announcements` | `src/lib/api/admin.ts`, `src/pages/admin/AdminContentPage.tsx`, `src/pages/PortalPages.tsx`, `src/app/layouts.tsx` (bar is settings-driven) | **Yes — must be server-backed** | Dual backend CRUD/list. Read/unread tracking in portal not shown as persisted to `announcement_reads`. |
| P1 | **News** | Public site + admin | **Supabase:** `news_posts`. **Local:** `cct:admin:v1.news` (seed samples) | `src/lib/api/admin.ts`, `src/lib/api/content.ts`, `src/pages/admin/AdminContentPage.tsx`, `src/pages/HomePage.tsx`, `src/pages/SitePages.tsx` | **Yes (public) — must be server-backed** | Falls back to local published subset when Supabase not configured. |
| P1 | **Inbox messages** (contact/partner/newsletter) | Public submit; admin inbox | **Supabase:** `messages`. **Local:** `cct:admin:v1.messages` | `src/lib/api/content.ts`, `src/lib/api/admin.ts`, `src/pages/admin/AdminInboxPage.tsx`, `src/app/layouts.tsx`, `src/pages/SitePages.tsx` | **Yes — must be server-backed** | Dual backend; local demo lands submissions in store. |
| P1 | **Settings** (announcement bar, contact details, FAQ, fee year, student ID format) | Public + admin | **Supabase:** `site_settings`. **Local:** `cct:admin:v1.settings` | `src/lib/api/admin.ts`, `src/pages/admin/AdminSettingsPage.tsx`, `src/app/layouts.tsx`, `src/pages/HomePage.tsx` | **Yes (public-facing info) — must be server-backed** | Hybrid fallback to local/defaults when Supabase unavailable. |
| P1 | **Student progress** (lesson progress, quiz answers/attempts, study days/streaks) | Learner (cross-device canonical) | **Supabase (available):** `lesson_progress`, `quiz_attempts`, `study_days` (`src/lib/api/portal.ts` upserts). **Local (primary in UI):** `lumen:v2:user:<id>` / `lumen:v2:guest` (`progress`, `quizAnswers`, `lastVisited`, `activity`) | `src/store/useLmsStore.ts`, `src/features/reader/ReaderPage.tsx`, `src/pages/PortalPages.tsx`, `src/lib/api/portal.ts`, `src/lib/offlineQueue.ts` (`lumen:sync:queue`) | **Yes — must be server-backed** | **Hybrid/incomplete:** UI primarily reads/writes local LMS store; Supabase APIs/tables exist but end-to-end sync/consumption not evidenced as complete. |
| P2 | **Short-course catalog/curriculum & admin CMS** | Public/learner catalog, detail, reader; admin authoring | **Static:** `src/data/courses.ts`. **Local CMS overlay:** `cct:admin:v1.customCourses`, `cct:admin:v1.courseEdits` (metadata + full curriculum). **Supabase exists:** `courses/chapters/lessons` schema & `contentApi.fetchPublishedCourses`, but UI paths use static+overlay | `src/data/courses.ts`, `src/lib/admin/courseCms.ts`, `src/lib/admin/store.ts`, `src/lib/api/admin.ts`, `src/pages/admin/AdminCoursesPage.tsx`, `src/pages/admin/CourseContentEditor.tsx`, `src/features/catalog/*`, `src/features/reader/ReaderPage.tsx` | **Yes — must be server-backed** | **Local-only authoring/current resolution today.** Voice toggle enforced via catalog overlay. Step 4 targets this gap. |
| P2 | **Course access grants** (short-course entitlements) | Learner access + admin | **Supabase:** `course_access`. **Local:** `cct:admin:v1.access`; LMS entitlements also in `lumen:v2` `enrollments/purchases` | `src/lib/api/admin.ts`, `src/pages/admin/AdminOrdersPage.tsx`, `src/lib/admin/store.ts`, `src/store/useLmsStore.ts` | **Yes — must be server-backed** | Dual backend in admin API but not unified with LMS-store entitlements. Identity mapping in Supabase grant path needs verification. |
| P2 | **Orders & coupons** (LMS/cart/checkout, admin view/overrides) | Learner/public shopper + admin | **Local (LMS primary):** `lumen:v2:user/guest` (`cart`, `coupon`, `purchases`, `enrollments`, `orders`); static `src/data/coupons.ts` with `cct:admin:v1.couponOverrides`. **Supabase:** `orders`, `order_items`, `coupons`, `course_access`; `portal.ts` `fetchMyOrders` exists. **Admin:** Supabase orders or aggregate of local `lumen:v2:user:*` | `src/store/useLmsStore.ts`, `src/features/cart/*`, `src/lib/checkout.ts`, `src/data/coupons.ts`, `src/lib/api/admin.ts`, `src/pages/admin/AdminOrdersPage.tsx`, `src/pages/PortalPages.tsx`, `src/features/app/OrdersPage.tsx` | **Yes — must be server-backed** (durable orders/entitlements/receipts) | Hybrid/local-primary checkout/cart/orders in UI. Coupon override admin action is local-store only even when Supabase configured. |
| P2 | **Academic structure** (sessions, units, lecturer assignments, timetable context) | Admin; learner sees derived info | **Supabase:** `academic_sessions`, `units`, `unit_lecturers`, `timetable_slots`, registrations. **Local:** `cct:admin:v1.sessions`, `unitLecturers`, catalogue from static/programme data | `src/lib/api/admin.ts`, `src/lib/academics.ts`, `src/pages/admin/AdminAcademicsPage.tsx`, `src/pages/PortalPages.tsx` | **Learner-facing derived guidance — server-backed recommended** | Portal timetable/registration windows partly static/prospectus-derived, not fully DB-per-student. |
| P2 | **Pronunciations** (read-aloud overrides) | Learner reader benefit + admin editor | **Supabase:** `pronunciations`. **Local:** `cct:admin:v1.pronunciations`; base dictionary in code | `src/lib/api/admin.ts`, `src/pages/admin/AdminSettingsPage.tsx`, `src/features/reader/ReaderPage.tsx`, `src/lib/speech/*` | **Learner/public benefit — server-backed preferred** | Dual backend fallback; not PII/transactional. |
| P2 | **Audit log** | Admin only | **Supabase:** `audit_log` (+ triggers). **Local:** `cct:admin:v1.audit` | `src/lib/api/admin.ts`, `src/pages/admin/AdminAuditPage.tsx` | **No public/learner view — server-backed for trustworthy trail** | Dual backend; local is best-effort/demo. |
| P3 | **Cart / guest checkout / coupon application state** (ephemeral) | Public/learner shopper UX | **Local:** `lumen:v2:guest|user` cart/coupon | `src/store/useLmsStore.ts`, `src/features/cart/*`, `src/lib/checkout.ts` | **Public/learner UX only — not required as canonical server state** | Durable outcomes must be captured in orders/access. |
| P3 | **Read-aloud voice prefs & per-lesson resume** | Learner device UX | **Local:** `cctsrc:voice:prefs`, `cctsrc:voice:resume:*`. **Optional:** `profiles.preferences` sync | `src/lib/speech/voicePrefs.ts`, `src/features/reader/ReadAloudPlayer.tsx`, `src/features/reader/ReaderPage.tsx` | **No — not canonical** | Local-first convenience state. |
| P3 | **UI dismissals / local notices** | Public browser UX | **Local:** `cct:bar`, `cct:cookie` | `src/app/layouts.tsx` | **No — not canonical** | Client-only preference. |
| P3 | **Offline sync queue (scaffold)** | Latent/dev | **Local:** `lumen:sync:queue` | `src/lib/offlineQueue.ts` | **No — not canonical** | Not evidenced as wired into primary flows. |
| P3 | **Account export / local reset / demo behavior** | Learner (local/demo) | **Local reads/removes:** `lumen:v2:user:*`, `localStorage` reset | `src/features/app/AccountPage.tsx`, `src/store/useLmsStore.ts` | **No — not canonical** | Export/reset operate on browser-local LMS blob; Supabase account deletion is separate path. |

## Cross-cutting notes

- **Admin local source of truth (no Supabase):** `cct:admin:v1` stores students, grades, announcements, news, messages, access, sessions, unit lecturers, attendance, requests, invoices, payments, ledger, holds, installments, scholarships, awards, course edits, custom courses, coupon overrides, pronunciations, settings, audit (`src/lib/admin/store.ts`).
- **Dual-backend pattern:** many `src/lib/api/admin.ts` functions branch on Supabase configuration; public/content/auth also switch by environment/config.
- **Static + overlay content:** public short-course catalog/curriculum currently resolves from `src/data/courses.ts` merged with admin CMS overlay in local store, not from Supabase `courses/chapters/lessons` in reviewed UI paths.
- **Known launch risk:** learner progress/quiz/streaks and LMS cart/orders/entitlements are primarily browser-local in UI; Supabase tables/APIs exist but end-to-end sync/consumption is not evidenced as complete.
- **H6/QA context:** staging safety hold and paused QA unchanged; this audit is code/docs-based and does not constitute QA evidence.


## Step 3 error+retry / sync audit (2026-11-21, time-boxed)

### Sync queue replay
- `src/lib/offlineQueue.ts`: queue kinds `lesson_progress`, `quiz_attempt`, `study_day`; `flushQueue` + `startQueueAutoRetry` + online listener; failed items kept for retry. Test: `src/lib/offlineQueue.test.ts`.
- `src/components/SyncQueueIndicator.tsx`: visible "Not yet synced (n)" indicator with auto-retry wiring. Test: `src/components/SyncQueueIndicator.test.tsx`.
- `src/features/reader/ReaderPage.tsx`: wires handler for all three queued kinds via `upsertLessonProgress`, `upsertQuizAttempt`, `upsertStudyDay`.
- Gap: queue producers (where enqueue is called on failed writes) are not fully wired across all progress/quiz/study write paths; replay infrastructure is in place but end-to-end offline capture needs integration pass.

### Error + retry screen audit (student/admin)
| Screen | Area | Error+retry state | Notes |
|---|---|---|---|
| Admin Inbox | messages | **Added** | Load error banner + Retry calls `messages.refetch()` (`AdminInboxPage.tsx`). |
| Admin Content | announcements/news | **Added** | Load error banners + Retry for announcements and news queries (`AdminContentPage.tsx`). |
| Admin Settings | settings/pronunciations | **Partial** | Settings load error+retry added; pronunciation save/delete errors shown, load retry not separately added. |
| Admin Grades | grades | **Existing/partial** | Has retry/failed-load patterns; not fully re-audited in this pass. |
| Admin Requests | requests | **Existing/partial** | Has retry/failed-load patterns; not fully re-audited. |
| Admin Orders | orders/access | **Partial** | Needs explicit load error+retry audit. |
| Admin Students/Applications/Finance/Academics/Attendance/Staff/Audit/Courses/AI | various | **Not exhaustively audited** | Time-boxed pass; needs screen-by-screen verification. |
| Student/Portal grades | grades | **Not exhaustively audited** | PortalPages contains some retry patterns; section-level audit incomplete. |
| Student/Portal requests | requests | **Not exhaustively audited** | Same as above. |
| Student/Portal announcements/news | announcements/news | **Not exhaustively audited** | Same as above. |
| Student/Portal inbox/messages | inbox | **Not exhaustively audited** | Same as above. |
| Student/Portal settings | settings/profile | **Not exhaustively audited** | Same as above. |
| Reader/Tutor | tutor/voice | **Partial** | Tutor drawer shows error messages and user can resend; explicit Retry button not separate. Sync indicator visible. |

**Status:** Step 3 partially complete in this time-boxed pass. Exhaustive screen-by-screen audit and missing UI states remain.
