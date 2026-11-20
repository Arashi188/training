# Manual QA Guide (CCTSRC)

> **Environment:** Staging/test Supabase project `qhadntzjzzgnfwktcbpq` (owner-confirmed QA/demo-only). **Never use production data here.** H6 safety hold: do **not** delete/reset data unless explicitly cleared.

## Start the app against staging
1. Ensure `.env.agent` exists locally with `STAGING_SUPABASE_URL` and `STAGING_SUPABASE_ANON_KEY` (gitignored; never commit/share). `.env.e2e` must exist locally with test account credentials (gitignored).
2. From the repo root run:
   - `npm run dev:staging`
3. The script starts Vite with `VITE_DEMO_MODE=false` against staging and prints the local URL (default: `http://127.0.0.1:4173/`).
4. Open the printed URL in your browser. Confirm sign-in requests go to the staging Supabase host (see `docs/HUMAN_ACTIONS.md` note) before testing journeys.

## Staging test accounts (emails by role)
**Passwords are not listed here.** They are stored in `.env.e2e` on the owner's computer.

| Role | Email |
|---|---|
| Student (linked) | `e2e.student_linked@cctsrc.test` |
| Student (unlinked) | `e2e.student_unlinked@cctsrc.test` |
| Lecturer | `e2e.lecturer@cctsrc.test` |
| Lecturer (assigned, RLS scenarios) | `e2e.lecturer_assigned@cctsrc.test` |
| Lecturer (unassigned, RLS scenarios) | `e2e.lecturer_unassigned@cctsrc.test` |
| Registrar | `e2e.registrar@cctsrc.test` |
| Admissions | `e2e.admissions@cctsrc.test` |
| Finance | `e2e.finance@cctsrc.test` |
| Content editor | `e2e.content_editor@cctsrc.test` |
| Super admin | `e2e.super_admin@cctsrc.test` |

> If an account cannot sign in, verify it exists/was seeded for staging and that `.env.e2e` matches current credentials.

## Journeys (click-by-click)

### J1 — Visitor applies and checks status
1. **Open site:** go to `/admissions` or `/apply` from the public site.  
   - **Expected:** application/admissions page loads with form/instructions.
2. **Fill and submit application:** enter required details and submit (use clearly test-only data).  
   - **Expected:** submission succeeds; a reference/confirmation or status-check instruction is shown (no crash/console-breaking error).
3. **Check application status:** go to the status/check page and enter the reference/email as required.  
   - **Expected:** status is displayed (e.g. received/pending) matching the submitted application.

### J2 — Admit and claim-code link
1. **Sign in as Admissions/Super admin:** `/login` → use admissions or super admin test account.  
   - **Expected:** redirected to admin/staff area with permitted modules.
2. **Open Applications:** navigate to admin applications, locate the test application, and **Admit** it (choose classification/notes as needed).  
   - **Expected:** application marked admitted; student record/ID created; if unlinked, a one-time **claim code** is shown once with share options.
3. **Sign in as the applicant/student (unlinked account):** log out admin, sign in with the relevant student test account (or applicant-linked account as applicable).  
   - **Expected:** portal loads; if no linked record, "Link my student record" prompt/form appears.
4. **Link record:** enter Student ID and claim code (from admit modal/admin), submit.  
   - **Expected:** record links successfully; portal shows student details/data for the linked record; wrong/expired/reused codes show clear errors.

### J3 — Lecturer drafts grades, registrar publishes, student sees GPA
1. **Sign in as Lecturer:** open Grades/assigned units, enter draft CA/exam scores for a student/unit/session.  
   - **Expected:** draft grades save; not visible as published results to student yet.
2. **Sign in as Registrar (or authorized staff):** open grade management and **Publish** the drafted grades.  
   - **Expected:** grades move to published state (audit/confirmation shown).
3. **Sign in as Student (linked):** open Grades/GPA in portal.  
   - **Expected:** published grades visible with correct totals/letters/GPA/CGPA calculations (per prospectus rules).

### J4 — Student files requests and staff decide them
1. **Sign in as Student (linked):** go to Requests, submit requests across available types (as applicable) with subject/details.  
   - **Expected:** requests created with submitted status and due/handling info where shown.
2. **Sign in as Staff (Registrar/Admin as permitted):** open Requests, review submitted items, set decisions (under review/approved/denied) with notes.  
   - **Expected:** status/decision updates saved; deadlines/overdue indicators behave correctly.
3. **Sign in as Student:** refresh Requests view.  
   - **Expected:** updated statuses/notes/decisions reflected in portal.

### J5 — Finance records a payment, receipt prints, hold clears
1. **Sign in as Finance/Admin:** open Finance, create/select invoice for a student with outstanding balance (hold may apply).  
   - **Expected:** invoice/balance visible; hold state reflects outstanding balance per rules.
2. **Record manual payment:** enter amount/method/reference/date and save; generate/print receipt.  
   - **Expected:** payment recorded, receipt number/content shown and printable/savable.
3. **Verify hold and student view:** confirm balance/hold updates; sign in as student and check Fees/receipts.  
   - **Expected:** payment/receipt reflected; hold clears when balance is settled per rules.

### J6 — News and inbox reach the site and portal
1. **Sign in as Content editor/Admin:** create/publish news item and/or announcement; send/review inbox/contact content as applicable.  
   - **Expected:** items saved/published with correct visibility settings.
2. **Public site:** open News/public pages as a visitor.  
   - **Expected:** published news appears; unpublished items do not.
3. **Student portal:** sign in as student and open announcements/inbox-related views.  
   - **Expected:** targeted/published announcements/messages appear for the intended audience.

## Notes
- All remaining QA checklist items are **NOT DONE** unless backed by dated evidence in `docs/QA_CHECKLIST.md` / `docs/qa/`.
- Do not run destructive resets/deletes or `cleanup-qa-data --confirm` while H6 safety hold is active. Use additive/test-only data.