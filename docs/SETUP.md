# CCTSRC Phase 4 — Supabase Setup (Step-by-step)

This project cannot run SQL against your Supabase project automatically. Follow these steps.

## 1) Create Supabase project
1. Go to https://supabase.com and create/sign in to your account.
2. **New project** → choose organization, project name, database password (save it), region.
3. Wait for project provisioning to complete.

## 2) Get API keys (Project Settings → API)
1. Copy **Project URL** → `VITE_SUPABASE_URL` (and `SUPABASE_URL` for scripts).
2. Copy **anon public** key → `VITE_SUPABASE_ANON_KEY`.
3. Copy **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (scripts only, **never** in `src/` or client env).
4. Create `.env.local` in project root:
   ```env
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   VITE_DEMO_MODE=true
   ```
5. Create `.env` (or script env) for server scripts:
   ```env
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ALLOW_DEMO_SEED=false
   ```

## 3) Run database setup
1. In Supabase Dashboard: **SQL Editor** → **New query**.
2. Paste the entire contents of `supabase/setup.sql` from this repo.
3. Click **Run**. Review results for errors (script is written to be mostly idempotent).
4. (Optional) You can also run individual migrations in `supabase/migrations/` in order if preferred.

## 4) Create Storage bucket for application documents
1. Dashboard → **Storage** → **New bucket**.
2. Name: `application-documents`, **Public bucket: OFF** (private).
3. Save.
4. Configure allowed MIME types (PDF, JPG/JPEG, PNG) and file size limit **5 MB** in bucket settings if available.
5. Storage policies are created by `setup.sql` (section 20 of migration 002): anon may only upload under `pending/<uuid>/...`; only `super_admin`/`admissions` can read/manage documents (signed URLs). Re-running setup.sql is safe.

## 5) Configure Auth
1. Dashboard -> **Authentication** -> **Providers**: ensure Email is enabled.
2. **Authentication -> URL Configuration**:
   - Site URL: local/dev URL (e.g. `http://localhost:5173`) and production URL (`https://chosencollege.com.ng`).
   - Redirect URLs: include `http://localhost:5173/**`, `https://chosencollege.com.ng/**`, and `https://www.chosencollege.com.ng/**` as needed.
3. **Email confirmation (support both modes):**
   - **Confirmation OFF (instant sign-in):** Authentication -> Providers -> Email -> turn off "Confirm email". Users sign in immediately after sign-up.
   - **Confirmation ON (recommended for launch):** turn on "Confirm email". The app shows a "Check your email" screen with a resend button and friendly errors. After confirming, the user signs in normally.
4. **Custom SMTP (before launch):** configure Project Settings -> Auth/SMTP (Brevo, Resend, or other). Test sign-up confirmation, resend, and password reset emails. Built-in Supabase email is rate-limited and not suitable for production launch.
5. **Optional captcha hook:** if you enable Cloudflare Turnstile or hCaptcha, set env vars (e.g. `VITE_CAPTCHA_PROVIDER`, `VITE_CAPTCHA_SITE_KEY`) and configure matching Supabase/Auth captcha settings. Keep keys server-side where required; only site keys belong in frontend env.

## 6) Promote the first super admin
Roles: `super_admin`, `admissions`, `registrar`, `lecturer`, `finance`, `content_editor` (plus `student`).
After the first staff account signs up, run in SQL Editor:
```sql
update public.profiles set role='super_admin' where lower(email)='you@example.com';
```
Replace with the real email. This SQL run is the **only** way to create the first super admin
(the role-change trigger allows it because the SQL Editor has no `auth.uid()`).

From then on:
- The super admin assigns roles to staff **by email in Admin → Settings → Staff**.
- Roles **cannot be self-assigned** — a DB trigger rejects any role change that isn't
  performed by a super admin, and rejects a super admin changing their own row.
- Enforcement is by **RLS + `has_role()`**, not just the UI: each module's data is
  scoped per role in `supabase/migrations/002_admin_dashboard.sql`.

| Role | Sees in `/admin` |
|---|---|
| `super_admin` | All 13 modules + Staff + Audit log |
| `admissions` | Overview, Applications, Students (read), Announcements |
| `registrar` | Overview, Students, Academics, Grades, Attendance, Requests |
| `lecturer` | Overview, Academics (own units), Grades (drafts, own units), Attendance, Requests (own units) |
| `finance` | Overview, Finance, Announcements (read) |
| `content_editor` | Overview, Announcements & News, Short Courses CMS, Inbox, Settings |

## 7) Seed content and demo users (optional)
- Content seed (programmes, units, short courses, coupons, news, settings):
  ```bash
  npx tsx scripts/seed-content.ts
  ```
- Demo users seed (**only** when `ALLOW_DEMO_SEED=true` and service role key configured):
  ```bash
  npx tsx scripts/seed-demo-users.ts
  ```
  Demo/admin credentials come from env vars (see `.env.example`). **Delete demo users before launch.**

## 8) Run the app
```bash
npm install
npm run dev
```
- With valid Supabase env: app uses Supabase auth/data where implemented.
- With `VITE_DEMO_MODE=true` and/or missing keys: demo/local fallback behavior remains available for development (documented in README).

## 8b) Admin dashboard without Supabase (browser-local backend)
When `VITE_SUPABASE_URL` is not set, the full admin dashboard runs against a browser-local store — no database needed:
- **Sign in:** `admin@cctsrc.test` / `Admin1234!` (auto-seeded on first load; role granted by email match). Student demo: `demo@cctsrc.test` / `Demo1234!`.
- **Storage:** everything lives in `localStorage` under `cct:admin:v1` (students, grades, announcements, news, messages, access grants, settings, audit) plus the shared public keys `cct:applications` (apply form ↔ admin status changes) and `lumen:v2:user:*` (orders aggregated from these).
- **Scope:** all 10 `/admin` modules are functional; public pages (announcement bar, /news, /faq, contact/partner/newsletter inbox, short-course catalogue edits) read the same store, so admin changes appear immediately after navigation/reload.
- **Switching to Supabase:** add the env vars above — `src/lib/api/admin.ts` branches to Supabase automatically; the local store stops being the source of truth. Promote a real admin with SQL (see “Promote the first admin” above); delete the seeded demo users before launch.
- Data is per-browser: clear site data (or the keys above) to reset the local backend.

## 9) Verify security (manual)
Run checks in `docs/RLS_TESTS.sql` and follow `docs/QA_CHECKLIST.md`.

## Notes
- Service-role key must never appear in `src/` or any built bundle.
- Client-side route guards are UX only; RLS is the real enforcement.
- Free Supabase projects can pause when inactive; wake/resume from dashboard if needed.
