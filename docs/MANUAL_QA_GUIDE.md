# Manual QA Guide (staging)

**Staging only:** `qhadntzjzzgnfwktcbpq` (eu-west-1). Do not run against production.  
**Date:** 2026-11-21  
**Status:** Browser E2E automation was partially blocked in this pass (Playwright auth setup timed out / selectors fragile; `.env.e2e` credentials were regenerated). Use this guide for owner click-through. API-level spot checks were run where possible (`docs/qa/logs/api-journeys.json`, `docs/qa/logs/env-proof.json`).

## Prereqs
- App running against staging: `npm run dev:staging` (local URL usually `http://127.0.0.1:4173/`).
- Confirm staging host in browser DevTools Network: requests should go to `qhadntzjzzgnfwktcbpq.supabase.co`; no other Supabase/demo host.
- Test accounts: E2E role accounts with `e2e.*@cctsrc.test` prefix exist in `.env.e2e` (gitignored). Do not use or modify the 7 H6-flagged records.
- Viewports: capture/check 390px and 1440px for key screens.

## Evidence to capture
- Screenshots at 390px and 1440px for each journey step.
- Axe scan results per key page.
- `page.pdf()` exports with text assertions for receipts, fee statements, and grade statements.
- Lighthouse for homepage and a lesson page.
- Save under `docs/qa/screenshots/`, `docs/qa/pdfs/`, `docs/qa/logs/`.

## J1 - Visitor applies and checks status
1. Open `/admissions/apply` (logged out).
2. Fill required fields (name, email, phone, programme/level, track as applicable), acknowledge official notice, submit.
3. Confirm application reference is shown (`CCT-...`/reference). Screenshot 390/1440.
4. Open `/admissions/status`, enter reference/email, check status. Screenshot 390/1440.
5. Expected: submission succeeds; status lookup returns submitted/pending record.
6. Evidence: screenshot, axe on apply+status, optional PDF of confirmation.

## J2 - Admit, claim-code link, portal shows student record
1. Sign in as admissions/registrar E2E role. Open `/admin/applications`.
2. Locate a test application, admit it. Confirm claim code/student link details are generated/shown.
3. Sign out; sign in as unlinked E2E student. Open `/portal`.
4. Use claim/link flow (student ID + claim code) as UI provides.
5. Expected: portal no longer shows “No student record is linked”; student record/profile visible.
6. Evidence: screenshots 390/1440, axe on admin applications + portal.

## J3 - Lecturer drafts grades, registrar publishes, student sees GPA
1. Sign in as lecturer E2E. Open `/admin/grades`, draft grade for a known assigned unit/student.
2. Sign in as registrar E2E. Publish drafted grade(s).
3. Sign in as linked student E2E. Open portal grades/GPA section.
4. Expected: published grade/GPA visible to student; draft not prematurely visible before publish.
5. Evidence: screenshots, PDF export of grade statement/GPA with text assertions (student ID, course/unit, grade/GPA).

## J4 - Student files 5 request types, staff decides
1. Sign in as linked student E2E. Open portal Requests.
2. File requests for: `add_drop`, `excused_absence`, `appeal`, `extension`, `transcript`. Use unique subjects/details.
3. Confirm each appears in student request list.
4. Sign in as registrar/staff E2E. Open `/admin/requests`.
5. Decide each request with required note/status update.
6. Expected: all 5 types submitted and decisions reflected to student.
7. Evidence: screenshots 390/1440, axe on requests pages.

## J5 - Finance payment, receipt, hold release
1. Sign in as finance E2E. Open `/admin/finance`.
2. Record payment that clears outstanding balance for a known test student/invoice.
3. Generate/view receipt. Export receipt/statement PDF.
4. Sign in as linked student E2E. Open portal Fees/Receipts.
5. Expected: receipt visible; hold released when balance cleared.
6. Evidence: `page.pdf()` receipt/fee statement saved to `docs/qa/pdfs/`; text assertions for receipt number, amounts, student ID, date; screenshots 390/1440.

## J6 - Content/news/inbox/settings propagation
1. Sign in as content editor E2E. Update announcement bar/FAQ/settings as applicable; publish news/announcement.
2. Check public home/news pages (logged out).
3. Sign in as linked student E2E; check portal announcements/inbox as applicable.
4. Expected: published content appears in public/portal; unpublished does not.
5. Evidence: screenshots 390/1440, axe on public and portal content pages.

## J7 - Role access denial
1. For each E2E role (student linked/unlinked, lecturer, lecturer_assigned, lecturer_unassigned, registrar, admissions, finance, content_editor, super_admin), attempt forbidden routes.
2. Expected: redirect to login/portal or clear not-authorized/forbidden UI; no sensitive data leaked.
3. Also spot-check representative API calls return 401/403 or empty RLS-filtered results as appropriate.
4. Evidence: screenshots/logs per role; API denial matrix log.

## Paid purchase + tutor + other-student refusal (extra)
1. Sign in as linked student E2E. Find a published paid course.
2. Buy through demo checkout. Confirm order/receipt/entitlement.
3. Open a non-preview lesson. Ask tutor a question; confirm mock tutor answer (no real provider keys approved).
4. Sign in as a different student without entitlement. Attempt same non-preview lesson/tutor.
5. Expected: purchase grants access; non-entitled student refused; tutor gives mock answer and does not leak other-student data.
6. Evidence: screenshots 390/1440, receipt PDF text assertions, axe on course/lesson/tutor UI.

## Known automation blockers (2026-11-21)
- Playwright auth setup timed out / UI selectors fragile; browser E2E not fully green.
- `.env.e2e` was empty; regenerated via `scripts/seed-staging.ts` with `ALLOW_STAGING_SEED=true` (e2e.* users only). Login verification via supabase-js passed for all 10 roles (`docs/qa/logs/verify-e2e-logins.log`).
- Staging env proof passed: only `qhadntzjzzgnfwktcbpq.supabase.co` seen (`docs/qa/logs/env-proof.json`).
- API journey spot checks: `docs/qa/logs/api-journeys.json` (partial/failures mostly due to schema assumptions/UI-required flows; not a substitute for manual/browser evidence).
- H6 safety hold remains: do not touch the 7 suspect records in `docs/qa/safety-check.json`.

## Phase 8B certificate scenarios (staging only)
Seeded by `scripts/seed-certificate-scenarios.ts` (guarded, additive, `qa-` marked). The QA course is `introduction-to-chaplaincy`, with pass mark 50 for reproducibility. Passwords are in the gitignored `.env.e2e` (`E2E_CERT_PASSWORD`); do not commit or share them.

| Scenario | Email key in `.env.e2e` | Expected result |
|---|---|---|
| Passing (100%) | `E2E_CERT_PASSING_EMAIL` | Requirements view shows eligible; claim issues a certificate. |
| Exactly at pass mark (50%) | `E2E_CERT_EXACT_EMAIL` | Eligible — "at or above" includes equality. |
| Below pass mark | `E2E_CERT_BELOW_EMAIL` | Not eligible; score still needed is shown. |
| Incomplete chapters | `E2E_CERT_INCOMPLETE_EMAIL` | Not eligible; missing chapters are linked. |

Manual checks: claim a certificate, print/save as PDF (A4 landscape), scan the QR to open `/verify?code=...`, verify a revoked code shows **revoked**, and confirm a learner cannot read another learner's certificate. Automated API checks: `docs/qa/logs/verify-certificates-staging.log` (19/19 pass).
