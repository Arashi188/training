# Production Release (Requires Owner Approval)

**Policy:** Work only against STAGING. Never run destructive commands on production. The commands below are prepared for production release and must be reviewed and explicitly approved by the owner before execution.

## Preconditions
- [ ] All staging QA evidence reviewed (`docs/qa/`, Playwright report, Lighthouse, screenshots/PDFs).
- [ ] `docs/QA_CHECKLIST.md` items ticked only with evidence.
- [ ] Prospectus contradictions resolved and reflected in content/config.
- [ ] QA/demo/test data cleanup plan approved and executed on staging as needed.
- [ ] Supabase PAT/temporary credentials rotated/revoked as appropriate.
- [ ] Final `main` commit SHA agreed: `________________`

## Environment (set locally, never commit)
```bash
# PowerShell example (values from your secure store; do not echo)
$env:VERCEL_TOKEN = "<owner-provided>"
$env:SUPABASE_ACCESS_TOKEN = "<owner-provided>"
$env:SUPABASE_DB_URL = "<owner-provided production/staging-appropriate target as approved>"
```

## 1. Deploy production (Vercel CLI)
> Run only after owner approval.
```bash
cd C:\Users\HOME\Desktop\training
# Inspect current project linkage
npx vercel whoami
npx vercel project ls
# Deploy approved commit to production
npx vercel --prod --yes
```

## 2. Supabase migrations / SQL (CLI or psql)
> Run only the approved, reviewed SQL/migrations. Never run destructive commands on production without explicit approval and backup/rollback plan.
```bash
# Example (adjust to approved migration path/process)
npx supabase db push --db-url "$env:SUPABASE_DB_URL"
# or
psql "$env:SUPABASE_DB_URL" -f supabase/setup.sql
```

## 3. Post-deploy verification (production, non-destructive)
- Smoke-test critical journeys (J1–J7 equivalents) via approved process.
- Verify RLS/auth settings and role access.
- Confirm no secrets in client bundle and no public sample/simulated content.
- Capture evidence and update checklist/report.

## Rollback
- Vercel: promote previous known-good deployment via `vercel rollback` / dashboard (document chosen method and deployment ID).
- Database: restore from approved backup/PITR plan before applying irreversible changes (owner/Supabase admin action).

## Owner approval record
- Approved by: __________________  Date/Time: __________________  Notes: __________________
