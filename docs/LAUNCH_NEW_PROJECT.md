# Launch New Production Project (Bootstrap)

This replaces the previous "production release gate" flow because the current project (`qhadntzjzzgnfwktcbpq`) is a **test/staging** project only. A real production environment must be a **fresh Supabase project** with real content only.

## Prerequisites
- Owner has a free Supabase project slot or billing capacity.
- `SUPABASE_ACCESS_TOKEN` available in `.env.agent` (gitignored). **Do not print/log/commit secrets.**
- `STAGING_SUPABASE_REF=qhadntzjzzgnfwktcbpq` remains staging/test. `PROD_SUPABASE_REF` must be empty until launch creates/sets the real prod ref.
- Optional (recommended): `VERCEL_TOKEN` for automated Vercel env updates; SMTP details for production auth email confirmation.

## Safety and rules
- **Do nothing until owner replies with the exact phrase:** `APPROVE PRODUCTION RELEASE`
- Scripts must abort if target equals `STAGING_SUPABASE_REF` or any unintended existing project.
- No demo users, no QA data, `VITE_DEMO_MODE=false` in production.
- Store DB password, service role key, and admin password only in gitignored env files; never print/log/commit them.
- Keep `scripts/cleanup-qa-data.mjs` for the **test project only**.

## Bootstrap flow (`scripts/bootstrap-production.ts`)
> Run only after approval. Current script initializes project creation; complete remaining steps after project is `ACTIVE_HEALTHY`.

1. **Create project**
   - Create `cctsrc-production` in owner's org via Management API, region near staging/target (default `eu-west-1`).
   - Generate strong random DB password; save only to gitignored `.env.production.launch`.
   - Record `PROD_SUPABASE_REF` and URL in gitignored env file.
2. **Wait for health**
   - Poll `GET /v1/projects/{ref}` until `ACTIVE_HEALTHY`.
3. **Fetch keys and configure env**
   - Fetch anon and service-role keys via Management API; save to gitignored env file.
   - Prepare production app env values (never commit): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DEMO_MODE=false`.
4. **Apply schema**
   - Apply `supabase/setup.sql` (idempotent) and any required migrations via Management API database query endpoint.
   - Verify tables, RLS, functions, and storage buckets exist.
5. **Configure auth**
   - Set site URL and redirect URLs for production domain.
   - **Email confirmation:** ON with SMTP if owner provides SMTP settings; otherwise set OFF temporarily and flag exact SMTP setup steps in `docs/HUMAN_ACTIONS.md`.
6. **Create first super admin**
   - Create from env variables (e.g. `PROD_SUPER_ADMIN_EMAIL`, `PROD_SUPER_ADMIN_PASSWORD` in gitignored env file); assign `super_admin` role.
   - Never print/log password.
7. **Load real content only**
   - Load programmes/units from curriculum, fee schedule, FAQs, and settings.
   - **No demo users, no QA data.** Confirm `VITE_DEMO_MODE=false`.
8. **Vercel environment and deploy**
   - Print required Vercel env var changes (prod URL/anon key, demo mode false, any server vars).
   - If `VERCEL_TOKEN` exists, apply via Vercel CLI/API; otherwise write exact click-by-click steps in `docs/HUMAN_ACTIONS.md`.
9. **Post-approval smoke tests (read-only)**
   - Run read-only smoke checks on production after deploy: homepage/public pages load, auth pages reachable, admin login (if seeded), key public data present, no demo/QA artifacts visible.
   - Report pass/fail with evidence paths.

## Approval gate
- Proceed **only** when owner replies with: `APPROVE PRODUCTION RELEASE`
- Stop at the first failure and report exact error (secrets masked).

## Post-launch owner actions
- Revoke/rotate Supabase PATs used (old/new).
- Secure/delete `.env.agent`, `.env.e2e`, `.env.production.launch` as appropriate after handoff.
- Confirm no secrets in git history or reports.
