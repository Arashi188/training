# Admin Runbook — CCTSRC

Operational guide for super admins. All sensitive actions are audited where implemented; use least-privilege roles.

## Access & roles
- Roles: `super_admin`, `admissions`, `registrar`, `lecturer`, `finance`, `content_editor`.
- Staff sign up normally; super admin assigns roles by email in **Admin > Staff & roles**. Roles cannot be self-assigned.
- First super admin bootstrap is documented in `docs/SETUP.md`.

## Daily checks
- Review **Overview** counts: new applications, pending requests, unread messages, balances/holds.
- Check **Audit log** for unexpected grade/status/role/payment/access changes.
- Confirm announcements/news are correct and published only when intended.

## Applications & admissions
- **Admin > Applications**: review details/documents/checklist, set status, record notes.
- Admit flow creates/links student and generates student ID (format configurable in settings where implemented).
- Use claim-code/link flows carefully; never modify H6-flagged records.

## Students & academics
- **Students**: maintain profile/status (Active, Interrupted, Inactive, Withdrawn, Graduated, Dismissed) with history.
- **Academics**: programmes/units/sessions/lecturer assignments/registration windows.
- **Grades**: lecturers draft for assigned units; registrar publishes. Verify GPA/CGPA and flags before publishing.
- **Attendance**: record present/absent/excused/late; policy consequences are warnings for staff action.

## Requests & finance
- **Requests**: assign handler, track deadlines, record decision notes.
- **Finance**: fee schedule, invoices, manual payments (reference/date/amount/receipt), receipts, holds, scholarships, manual course access grants/revokes with reason.

## Content & AI
- **Content**: announcements, news, inbox, site settings.
- **Short Courses CMS**: draft/publish/archive; verify preview and learner visibility.
- **AI providers (super admin only)**: configure provider rows/secrets names, test connection, run evals, set `approved_at` only after human review. Keep `ai_allow_training_providers=false` for launch unless explicitly approved. Never expose keys or conversation text.

## Incident response
- If bad data/config: stop, capture audit evidence, restore from backup if needed (`docs/BACKUP_AND_RECOVERY.md`).
- If secrets exposed: rotate in Supabase/Vercel immediately, scan repo/build, document incident.
- If RLS suspicion: run `docs/RLS_TESTS.sql` / `scripts/rls-matrix.mjs` against staging/prod as appropriate.
