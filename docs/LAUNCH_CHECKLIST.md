# Launch Checklist — CCTSRC

Use this checklist before any production launch. **Do not launch from staging.** Production must be a separate Supabase project.

## 1. Governance / approvals
- [ ] Owner confirms `APPROVE PRODUCTION RELEASE` (required by `scripts/bootstrap-production.ts`).
- [ ] H6 safety hold cleared only if relevant data has been reviewed; never run destructive cleanup without explicit clearance.
- [ ] Legal counsel reviews Terms and Privacy (`/terms`, `/privacy`) for NDPA and institutional requirements.

## 2. Production environment (new Supabase project)
- [ ] Create a new Supabase production project (see `docs/LAUNCH_NEW_PROJECT.md`).
- [ ] Apply `supabase/setup.sql` in SQL Editor.
- [ ] Create storage buckets/policies per setup.
- [ ] Set production secrets (service role never in frontend): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` in host env; Supabase secrets for AI/providers as needed.
- [ ] `VITE_DEMO_MODE=false` in production. No demo users, no QA data.
- [ ] Run `docs/RLS_TESTS.sql` and record results.

## 3. Auth / email / domain
- [ ] Configure Supabase Auth Site URL to production domain `https://chosencollege.com.ng`.
- [ ] Add redirect URLs: `https://chosencollege.com.ng/**`, `https://www.chosencollege.com.ng/**` as needed.
- [ ] Configure custom SMTP (Brevo/Resend/etc.) in Supabase Auth; test sign-up confirmation, password reset, and resend flows.
- [ ] Decide email confirmation on/off; verify both UI paths are friendly ("check your email", resend, no raw provider errors).
- [ ] Optional: enable captcha (Cloudflare Turnstile/hCaptcha) on sign-up/public forms via env vars (if implemented).

## 4. Domain / DNS (chosencollege.com.ng)
- [ ] Add domain in Vercel project settings.
- [ ] DNS: set apex/root `chosencollege.com.ng` per Vercel instructions (A/ALIAS/ANAME as required by DNS provider) and `www` CNAME to Vercel target.
- [ ] Verify SSL certificate issued.
- [ ] Confirm redirects (www/apex) and canonical behavior.

## 5. App security / quality
- [ ] `node scripts/secrets-scan.mjs --dist` passes.
- [ ] `npm audit` reviewed; high/critical issues addressed or documented.
- [ ] `npm run build` and `npm test` pass.
- [ ] Headers/CSP verified (`public/_headers`, `vercel.json`).
- [ ] `/portal` and `/admin` have `noindex`.
- [ ] RLS matrix passes for all roles on production schema.

## 6. Content / data
- [ ] Clear demo/sample data only with approved guarded script (`scripts/clear-demo-data.ts`) and documented dry-run output. Never on staging without H6 clearance.
- [ ] Replace placeholder photos/logos/partner logos with approved assets (see `docs/ASSETS_NEEDED.md`).
- [ ] Verify prospectus-aligned content, fees, accreditation disclosures, and "Confirm with client" rulings.
- [ ] Confirm contact details, staff names/titles/phones policy.

## 7. AI / voice (if enabled)
- [ ] Provider keys in Supabase secrets only; no keys in frontend.
- [ ] `approved_at` set only after human eval review. `ai_allow_training_providers=false` by default for launch unless explicitly approved.
- [ ] Caps set (`ai_daily_message_cap`, `ai_daily_token_cap`, per-provider limits).
- [ ] Voice QA completed on real devices (`docs/VOICE_QA.md`).

## 8. Final QA / handover
- [ ] Run manual QA guide (`docs/MANUAL_QA_GUIDE.md`) and record evidence.
- [ ] Lighthouse recorded for homepage and a lesson/programme page.
- [ ] Staff trained with `docs/STAFF_GUIDE.md` and `docs/ADMIN_RUNBOOK.md`.
- [ ] Backup/recovery understood (`docs/BACKUP_AND_RECOVERY.md`).
- [ ] Owner receives env/secret inventory (names only), admin accounts process, and support contacts.
