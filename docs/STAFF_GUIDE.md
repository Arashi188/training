# Staff Guide — CCTSRC

One-page operational guide for staff roles.

## Sign in
- Sign up/sign in with your email and password. If you cannot access a module, contact a super admin to assign the correct role.
- After sign-in, admins go to `/admin`; students go to portal.

## Reviewing applications (Admissions)
1. Open **Admin > Applications**.
2. Review applicant details, checklist, and documents.
3. Update status and add notes. Use admit flow only when decision is final.
4. If applicant needs help, use official contact channels; do not share internal notes externally.

## Entering grades (Lecturer/Registrar)
1. Lecturer: open **Admin > Grades**, select assigned unit/session, enter draft grades.
2. Registrar: review drafts, publish when verified. Publishing makes grades visible to students.
3. Check GPA/CGPA/probation/graduation flags; flags inform staff decisions.

## Posting announcements/news (Content editor)
1. Open **Admin > Content**.
2. Create/edit announcement or news item, set audience/publish state.
3. Confirm it appears on the intended public/portal pages.

## Recording payments (Finance)
1. Open **Admin > Finance**.
2. Record manual payment with reference, date, amount, receipt number.
3. Confirm balance/hold updates and issue receipt.
4. Grant/revoke short-course access only with reason.

## Requests
1. Open **Admin > Requests**.
2. Assign handler, review details, make decision within policy timelines, add decision notes.

## Good practice
- Never request or share passwords/API keys.
- Do not touch H6-flagged records unless owner has explicitly cleared them.
- Record clear notes; sensitive actions should be auditable.
- For uncertain cases, escalate to super admin/registrar.

## Phase 8B: certificates and admin upgrades
- **Registrar / super admin:** Admin → Certificates lists issued credentials. Revoke requires a reason; reissue requires a corrected learner display name. Both are written to the audit log. Learner inspector is restricted to registrar/super admin and shows reflection-note text only for notes the learner chose to share (counts are always shown).
- **Finance / super admin:** Admin → Ledger unifies orders, payments, invoices and donations, with status/type/date filters and a capped CSV export. Money KPIs appear only for these roles.
- **Course editors:** the certificate toggle and pass mark are in the course metadata editor; the live student preview renders a selected lesson with the learner renderer and does not save progress or quiz answers.
- **Learners:** "My certificates" in the portal lets them view/print a certificate and choose whether the verification page shows their score. Verification never shows email or IDs.
