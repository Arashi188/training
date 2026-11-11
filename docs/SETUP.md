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
5. Apply storage policies (SQL Editor) as needed for your project (examples included as comments in `setup.sql`):
   - Allow anon upload only under `pending/<uuid>/...`
   - No anon read/update/delete
   - Admin (authenticated + `is_admin()`) can read/manage via signed URLs

## 5) Configure Auth
1. Dashboard → **Authentication** → **Providers**: ensure Email is enabled.
2. **Authentication → URL Configuration**:
   - Site URL: your local/dev URL (e.g. `http://localhost:5173`) and production URL when deployed.
   - Redirect URLs: include `http://localhost:5173/**` and your production domain(s).
3. **Disable email confirmation for instant sign-in:** Authentication → **Providers** → **Email** → turn **off** "Confirm email" (and save). The app signs users in immediately after sign-up; if confirmation remains enabled, sign-up will show: "Account created. Please contact admissions to activate it." (no automatic sign-in).
4. **Before launch:** configure custom SMTP (Project Settings → Auth/SMTP) because built-in email is rate-limited.

## 6) Promote the first real admin
After the admin user signs up (or you create them), run in SQL Editor:
```sql
update public.profiles set role='admin' where email='admin@example.com';
```
Replace with the real admin email. Roles must not be changed from the UI.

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
