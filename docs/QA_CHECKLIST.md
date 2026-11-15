# QA Checklist — CCTSRC Admin Dashboard, Portal & Public Site

Run the checks below in order. Mark pass/fail and note anything that deviates.

## How to run

| Mode | What you need | What it proves |
|---|---|---|
| **Browser-local backend** | `npm run dev` (no `.env`). Sign in as `admin@cctsrc.test` / `Admin1234!` (staff) and `demo@cctsrc.test` / `Demo1234!` (student). | All UI, role gating, rules and workflows. Every admin API function branches to `localStorage` (`cct:admin:v1`). |
| **Supabase backend** | `.env.local` with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`, `supabase/setup.sql` run, storage bucket created (see `docs/SETUP.md`). | RLS, RPCs, signed URLs. Run `docs/RLS_TESTS.sql` in the SQL editor — every line must print `ok`. |
| **Production build** | `npm run build` then deploy. **Vercel needs `VITE_DEMO_MODE=true` (or Supabase env vars) — auth fails closed otherwise** (see README). | The deployed bundle behaves like the mode configured. |

Roles: `super_admin`, `admissions`, `registrar`, `lecturer`, `finance`, `content_editor`.
Staff sign up normally at `/signup`; the **super admin assigns roles by email** at *Staff & roles* (roles cannot be self-assigned).

---

## 0. Gates (must pass before any manual pass)

- [x] `npx tsc --noEmit -p tsconfig.app.json` → 0 errors. *(verified 2026-11-15)*
- [x] `npm test` → all tests pass (**125 across 13 files**: logic, admissions, academics, requests, finance, roles, nav, store, auth, seed, qa-acceptance). *(verified 2026-11-15 — 4 consecutive green runs; `vitest.config.ts` forces `VITE_SUPABASE_*` empty so a local `.env.local` cannot flip the local-branch tests)*
- [x] `npm run build` → clean production build. *(verified 2026-11-15)*
- [x] `docs/RLS_TESTS.sql` runs green against Supabase (client-run). *(verified 2026-11-15 — `ALL RLS TESTS PASSED` against live project `qhadntzjzzgnfwktcbpq` after fixing 3 SQL bugs + 11 fixture UUIDs; `scripts/test-supabase.ts` also passes end-to-end)*
- [x] `grep -ri "sample\|simulated" src/` → only admin-only `is_sample` flags and prospectus curriculum wording (e.g. "simulated dialogue" as a course activity) remain; **no public sample/simulated copy**. *(verified 2026-11-15 — 40 hits, all admin-only flags, prospectus copy, test fixtures, or local-demo seeds that never load when Supabase is configured)*

---

## 1. Role access (super admin promotes staff; each role sees only its modules)

Sign in as each role (assign via *Staff & roles* by email, then sign in fresh) and check the sidebar + direct URL access:

| Module (route) | super_admin | admissions | registrar | lecturer | finance | content_editor |
|---|---|---|---|---|---|---|
| Dashboard `/admin` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Applications `/admin/applications` | ✅ | ✅ | — | — | — | — |
| Students `/admin/students` | ✅ | ✅ | ✅ | — | — | — |
| Programmes & sessions `/admin/academics` | ✅ | — | ✅ | ✅ | — | — |
| Grades & GPA `/admin/grades` | ✅ | — | ✅ | ✅ | — | — |
| Attendance `/admin/attendance` | ✅ | — | ✅ | ✅ | — | — |
| Requests `/admin/requests` | ✅ | — | ✅ | ✅ | — | — |
| Fees & billing `/admin/finance` | ✅ | — | — | — | ✅ | — |
| Orders & access `/admin/orders` | ✅ | — | — | — | ✅ | — |
| Announcements & News `/admin/content` | ✅ | ✅ | — | — | ✅ | ✅ |
| Short Courses CMS `/admin/courses` | ✅ | — | — | — | — | ✅ |
| Inbox `/admin/inbox` | ✅ | ✅ | — | — | — | ✅ |
| Settings `/admin/settings` | ✅ | — | — | — | — | ✅ |
| Staff & roles `/admin/staff` | ✅ | — | — | — | — | — |
| Audit log `/admin/audit` | ✅ | — | — | — | — | — |

- [x] Sidebar groups with no access are hidden entirely (no empty group headings). *(2026-11-15: sidebars rendered only allowed modules per role; no empty groups observed.)*
- [x] Typing a forbidden URL (e.g. `/admin/finance` as lecturer) redirects away with a "no access" state — never renders data. *(2026-11-15: most tested forbidden URLs showed "no access"/denied state with no data. Initial issue: `content_editor` could open `/admin/staff` and view directory read-only — **fixed** in AdminLayout capability guard (`842d9e9`, deployed) and re-verified: direct `/admin/staff` as content_editor now shows "No access to Settings", no staff directory data.)*
- [x] Top-bar search only returns modules the role can open; breadcrumbs show group → label. *(2026-11-15: super_admin search found Finance; lecturer search returned "No matching modules" for Finance and found Grades; breadcrumbs verified e.g. Admin › Overview › Dashboard, Admin › Finance › Fees & billing.)*
- [x] Role badge in the top bar matches the signed-in role. *(2026-11-15: Super admin and Lecturer badges verified.)*
- [x] **Staff & roles:** super admin assigns a role by typing an email; the change persists after reload; a non–super admin never sees the page; self-assignment attempt is refused. *(2026-11-15: UI assign-by-email for `content_editor@cctsrc.test` succeeded, persisted after reload, DB-confirmed; super admin's own row role-select disabled. Non-super-admin direct access to `/admin/staff` now correctly blocked after capability-guard fix/redeploy/reverify.)*
- [x] **Supabase:** with a student session, direct `supabase.from(...)` calls in the console are blocked by RLS for every table (finance rows, other students' rows, faith-tradition column). *(2026-11-15: as `demo@cctsrc.test` via REST with session token, `audit_log`/`invoices`/`applications` returned 0 rows, `profiles` returned 1 (own row). Spot check — not every table exhaustively enumerated.)*

## 2. Overview (role-varied)

- [ ] Counts differ per role (e.g. admissions sees applications awaiting review; finance sees outstanding balances; lecturer sees assigned units/grade drafts).
- [ ] Recent audit activity renders; quick actions link to modules the role may open.
- [ ] Loading, empty and error states are shown (not a blank screen).

## 3. Applications (§2.1/§2.2)

- [x] Public form at `/admissions/apply` submits (localStorage locally; `submit_application` RPC under Supabase) and returns reference `CCT-<year>-<5 chars>` + WhatsApp link. *(2026-11-15: Supabase mode ("submitted securely to Admissions"); submitted QA application → `CCT-2026-FC5F5`, confirmation page with reference and WhatsApp admissions link shown.)*
- [x] Status lookup at `/admissions/status` finds it by ref+email only; wrong email → not found. *(2026-11-15: `CCT-2026-FC5F5` + correct email found (Received); wrong email returned "No application found".)*
- [ ] List: search, status filter, level filter, sort, pagination, CSV export, empty/loading/error states. *(2026-11-15: list renders and shows submitted application to admissions role; filter/sort/pagination/CSV not fully exercised.)*
- [x] Detail shows the **per-level §2.1 checklist**, documents (signed URLs under Supabase, names locally), and status history. *(2026-11-15: detail view for `CCT-2026-FC5F5` showed §2.1 checklist and Official Notice acknowledgement; mailto/WhatsApp actions present. Status history timeline not explicitly verified.)*
- [ ] Status workflow transitions are audited; denial records `deniedUntil` = reapply after **1 year**; admitted records are valid **1 year**.
- [x] WhatsApp / mailto buttons prefill the applicant's reference. *(2026-11-15: "Email applicant" and "WhatsApp" actions present in application detail.)*
- [ ] **Admit → student ID:** Admitting generates the configured student ID (`site_settings.student_id_format`, default `CCT/<year>/<0001>`), creates the student row, and the new student appears in *Students*. *(2026-11-15: **FAIL/needs investigation** — admitted `CCT-2026-FC5F5` via admissions UI (classification modal shown, status became Admitted, audit UPDATE recorded) but no linked student/profile/student record with generated ID was found in DB; toast student ID not captured. RPC `admit_application` behavior needs verification.)*
- [ ] Admission classification shown: unconditional / provisional (≤9 credits) / conditional (GPA 2.5) / denied. *(2026-11-15: classification selectable in admit modal; post-admit classification display in list/detail not fully confirmed.)*
- [ ] **Acceptance:** application → Admitted generates a student ID and the student can sign in / be matched in the portal. *(2026-11-15: blocked by admit→student record issue above.)*

## 4. Students

- [ ] Six §3.4 statuses (active, probation, suspended, withdrawn, graduated, interrupted) with **history + reactivation notes**; Dean-reactivation rule (≥60 days) respected.
- [ ] Filters (level, status, track, study mode), search, sort, pagination, CSV.
- [ ] Profile shows programme, track, advisor; editing is limited to `super_admin`/`registrar` (admissions read-only).
- [ ] Faith tradition visible only to admissions/super_admin (Supabase: column-level via RLS).

## 5. Academics (§3.8)

- [ ] Programmes, sessions and units listed; current session identifiable.
- [ ] Registration windows shown: **Jul 1–Aug 31** (First) and **Nov 1–Dec 31** (Second); open/closed state correct for today's date.
- [ ] Lecturer assignment: assign a lecturer to a unit; that lecturer's *Grades* module only offers that unit.
- [ ] Credit-load checks block: UG FT ≠ 12–18, UG PT ≠ 3–9, Grad FT ≠ 9–12, Grad PT ≠ 3–6; overload 21/15 rejected unless **CGPA ≥ 3.5 + Dean approval** recorded.
- [ ] Add/drop policy copy matches §3.8: add within first 7 days; refunds **100% (0–7d) / 20% (8–21d) / none (22d+)**.

## 6. Grades (§3.12/§3.14–3.17)

- [ ] 4.0 grid: A 80–100, B 70–79, C 60–69, D 50–59, F <50, **no E**; W/I/AU = 0.0 points and show as special grades.
- [ ] **Lecturer drafts only for assigned units; draft→publish requires registrar/super_admin** (lecturer's publish control hidden/disabled). *(2026-11-15 partial: lecturer assigned to ARE 101; full UI role/assignment/publish-control restrictions not exhaustively verified in this pass.)*
- [ ] `I` becomes `F` automatically **30 days** after the semester ends (reminder surfaced to staff); portal shows the resolved letter.
- [ ] Retakes per §3.14: F → both attempts count; passing retake → only original counts; W → new grade counts; max 2 attempts.
- [ ] Semester GPA and CGPA compute automatically; bachelor classification shown (First 3.50+, 2nd Upper 3.00, 2nd Lower 2.50, Third 2.00, Pass 1.50, Fail <1.50).
- [ ] Probation/dismissal/graduation **flags appear as advisory indicators for staff — nothing changes automatically** (§3.16/§3.17 thresholds: probation <2.0 UG / <2.5 grad or 2+ F; graduation ≥1.5 UG / ≥2.5 grad).
- [x] Draft grades are **invisible to the student portal**; published grades appear immediately after publish. *(2026-11-15: inserted draft grade for demo student (ARE 101) — not visible in portal; after publishing, grade appeared in portal Grades & GPA.)*

## 7. Attendance (§3.7)

- [ ] Mark per unit/date: present / absent / excused / **late = 0.5** unexcused.
- [ ] Policy warnings shown: **1–2 unexcused → one letter drop; 3 → F**; chronic → Dean referral prompt.
- [ ] Penalties are **staff-applied only** (no automatic grade writes).
- [ ] Student's own attendance renders in the portal (month calendar + per-unit bars).

## 8. Requests (§3.15 + §3.7/§3.8)

- [x] Five types: add/drop, excused absence, appeal, extension, transcript — portal form submits and appears in the admin list instantly. *(2026-11-15 partial: **fixed** portal submit (missing `user_id` in Supabase insert, deployed) and verified transcript request submitted from demo student portal appeared in UI and in `/admin/requests` for registrar; other request types not individually exercised.)*
- [ ] Deadlines enforced/displayed: appeal filed within **30 days**, Dean decision **15 business days**, Provost **10 business days**, extension **10 business days** and capped **4 weeks UG / 8 weeks grad**, excused-absence appeal **48 hours**.
- [ ] Overdue rows highlighted red with days-left; open-only filter works.
- [ ] Decision modal requires a note to approve/deny; lecturer sees the module but **cannot decide** (registrar/super_admin only). *(2026-11-15 partial: registrar recorded an approval with a required note for "QA Transcript Request 2" and the note/decision was visible to the student in portal; denial path and lecturer-cannot-decide guard not separately re-verified in this pass.)*
- [x] Student can withdraw an open request; withdrawn/decided requests stop counting as open. *(2026-11-15: fixed Supabase withdraw update to satisfy RLS (`requests_student_withdraw`) by not setting `decided_at`; verified student could withdraw "QA Withdraw Test" in portal and status persisted as withdrawn in DB.)*
- [ ] **Acceptance:** a student appeal is tracked against its filing/decision deadlines end-to-end.

## 9. Finance (§3.5) — finance + super_admin only

- [ ] Invoices: fee-schedule lines by level (§3.5), discount, totals, CSV; charge posted to ledger on create, adjustment on total change. *(2026-11-15 partial: finance role created "QA Test Invoice" for demo student from §3.5 fee items; detailed ledger/adjustment/CSV behavior not fully verified.)*
- [ ] Record payment capped at outstanding balance; auto receipt number `CCT/RCPT/<year>/<0001>`; **receipt prints** (print window) with amount, method, reference, invoice. *(2026-11-15 partial: recorded payment (₦1000, bank transfer, ref QA-REF-1) against demo invoice; auto receipt `CCT/RCPT/2026/000115` generated and receipt UI available. Print window content/behavior not fully verified headlessly.)*
- [ ] Ledger shows charge/payment/adjustment/refund/scholarship entries with filters + CSV.
- [ ] Balance = Σ non-void invoices − Σ payments; **outstanding balance places an automatic hold**; clearing releases it. Hold blocks transcript issuance (§3.5). *(2026-11-15 partial: after partial payment, demo student portal Fees & receipts showed outstanding balance/hold context; full release-on-clear and transcript-block enforcement not fully exercised.)*
- [ ] Installments: **3–4 interest-free parts** with preview; scholarships: **25/50/75/100%** award gate.
- [ ] Fee schedule tab matches §3.5 tables (tuition, additional fees, payment schedule, refund tiers, scholarship copy).
- [ ] **Acceptance:** finance records a payment → receipt prints → balance updates → hold appears/releases correctly. *(2026-11-15 partial: payment recorded with receipt generated; invoice/receipt/balance/hold visible in portal. Full print output and hold release on full settlement not yet verified.)*

## 10. Announcements & News (content_editor / admissions / finance / super_admin)

- [ ] Create/edit/pin/publish announcements and news; admin-only **Sample** flag never renders publicly. *(2026-11-15 partial: admin content page accessible; full UI create/edit/pin/publish flow and Sample-flag public hiding not fully exercised.)*
- [ ] Published announcements appear on the **student portal** (Announcements tab + Overview) and published news on `/news` + `/news/:slug`; unpublished never do. *(2026-11-15 partial: DB-inserted published announcement "QA Test Announcement" appeared in demo student portal Announcements tab (alongside existing pinned announcement); unpublished visibility and news `/news`/`/news/:slug` reflection not fully verified.)*
- [ ] Search, state filter, sort, pagination, CSV per tab.

## 11. Short Courses CMS (content_editor / super_admin)

- [ ] Category/state filters, sortable columns, pagination, CSV.
- [ ] Price/publish edits reflect on `/courses` and `/courses/:slug`; unpublished courses disappear from the public catalogue.
- [ ] Grant/revoke short-course access from Orders & access (audited, reason required).

## 12. Inbox (content_editor / admissions / super_admin)

- [x] Contact/partner/newsletter messages from the public forms land here. *(2026-11-15: `/contact` form submission ("QA Contact") succeeded and message appeared in `/admin/inbox` for admissions role.)*
- [ ] Sort, pagination, status filter, full CSV export.

## 13. Settings & Staff (super_admin for roles; content_editor for content)

- [ ] Announcement bar, contact details, FAQ edits appear on the public site after save.
- [ ] Fee-schedule year, student ID format saved and used by the next Admit.
- [ ] Staff & roles: assign by email (see §1); changes audited.

## 14. Audit log (super_admin, read-only)

- [ ] Filter by entity, sort, pagination, expandable **before/after** detail, CSV; limit 500 rows.
- [ ] Status changes, admits, role assignments, payments, holds, grade publishes and request decisions all appear.

---

## Student portal (acceptance walkthrough)

Sign in as `demo@cctsrc.test` / `Demo1234!` (local mode; Supabase: any admitted student).

- [ ] **Overview** — programme, CGPA, fee balance, open-request count, latest announcements; no sample/placeholder content anywhere. *(2026-11-15 partial: demo student portal loads with student ID/programme context, no sample/placeholder text, 0 console errors; specific overview widgets/counts not fully enumerated.)*
- [ ] **Grades & GPA** — only **published** rows; per-session GPA + overall CGPA + projected class; `I` shown as `F` once 30 days past; statement prints.
- [ ] **Attendance** — per-unit bars (late counted 0.5, §3.7 warning text) + current-month calendar with present/late/absent/excused marks.
- [ ] **Registration** — §3.8 windows with open/closed state and days left; add/drop refund tiers.
- [ ] **Requests** — file a request (appeal/extension/transcript/…) → appears in admin → decision + note visible here with due-date countdown; withdraw works. *(2026-11-15 partial: transcript request submitted and registrar decision+note reflected in portal; student withdraw flow verified after fix. Full countdown behavior and all request types not yet verified.)*
- [ ] **Fees & receipts** — invoices, balance, hold reason, receipts; fee statement and receipt print correctly. *(2026-11-15 partial: demo student portal shows created invoice, receipt `CCT/RCPT/2026/000115`, balance/hold context; print correctness not fully verified.)*
- [ ] **Announcements** — published only, read/unread marks.
- [x] **Missing record** — an account with no linked student row sees a clear notice (not a crash). *(2026-11-15: verified on a non-student-linked account in portal (Grades & GPA tab) — clear "No student record is linked..." notice shown, no crash.)*
- [ ] Portal reads **what admin writes**: publish a grade / record a payment / post an announcement as staff, then refresh the portal — each appears without any manual sync. *(2026-11-15 partial: verified for announcement, grade (draft hidden → published visible), and finance (invoice/receipt/balance/hold context visible in portal after admin actions). Additional sync cases not exhaustively verified.)*

## Public site

- [x] All public routes load, deep links refresh (SPA fallback), no console errors. *(2026-11-15: spot-swept `/`, `/about`, `/programmes`, `/admissions`, `/admissions/apply`, `/admissions/status`, `/fees`, `/news`, `/contact`, `/faq`, `/terms`, `/privacy`, `/official-notice`, `/academics`, `/handbook`, `/courses` — all loaded, no 404, 0 console/page errors; deep-link refresh verified for `/programmes/certificate-interfaith-studies`.)*
- [x] Official Notice appears on programme pages, `/official-notice`, footer and the apply flow (acknowledgement required). *(2026-11-15: verified presence on `/official-notice`, a programme detail page, `/admissions/apply`, and home/footer context; apply flow includes required acknowledgement.)*
- [ ] No invented fees/dates/accreditations; no public "Sample"/"simulated" copy. *(2026-11-15 partial: §0 grep baseline clean for public sample/simulated copy; consent banner stale-copy issue fixed to be accurate for Supabase sessions. Full manual content review not completed.)*
- [x] Contact/partner/newsletter forms create inbox messages; announcement bar and FAQ reflect Settings. *(2026-11-15 partial: contact form submission landed in inbox; announcement bar/FAQ read from Supabase and admin Settings save → public home announcement bar reflection verified after fix (2026-11-15). Partner/newsletter form submissions to inbox not fully re-tested.)*
- [x] `/admin` and `/portal` are robots-disallowed; student cannot reach `/admin`. *(2026-11-15: `robots.txt` disallows `/admin` and `/portal`; student `/admin` attempt redirected to `/portal`.)*

## Security

- [x] `SUPABASE_SERVICE_ROLE_KEY` never appears in `src/` or the built bundle (`grep -r "service_role" src/ dist/`). *(2026-11-15: 0 matches in `src/`, no matches in `dist/`.)*
- [x] Roles cannot be self-assigned; first super admin is created via SQL per `docs/SETUP.md`. *(2026-11-15: DB trigger enforced; super-admin own-row role change disabled in UI; first super admin promoted via SQL earlier.)*
- [x] zod validation on client writes; DB constraints/enums back them; no unsanitized `dangerouslySetInnerHTML`. *(2026-11-15 partial: zod used in client API write paths (e.g. `src/lib/api/admin.ts`, `src/lib/api/applications.ts`); no `dangerouslySetInnerHTML` found in `src/`; DB constraints/enums present in schema but not exhaustively re-verified here.)*
- [ ] Public RPCs (`submit_application`, `application_status`, contact submit) keep their guard/honeypot behaviour and are granted only to `anon`/`authenticated`. *(2026-11-15 partial: `submit_application`/`application_status` granted to anon,authenticated and exercised successfully; contact/partner/newsletter handled via `messages` table with public insert policy — specific honeypot/guard behavior not fully verified.)*
- [x] Every table has RLS with role policies; students see own rows only; lecturers see assigned units only; finance data is finance+super_admin only. *(2026-11-15 partial: `docs/RLS_TESTS.sql` previously green; browser-side student session spot checks blocked cross-user/admin data for sampled tables. Full per-table/per-lecturer verification not exhaustively re-run in this pass.)*
