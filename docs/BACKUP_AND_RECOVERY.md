# Backup and Recovery — CCTSRC

## What Supabase provides
- Supabase manages database infrastructure backups according to your plan. Verify current backup/PITR settings in the Supabase dashboard for the production project.
- **Free projects can pause when inactive.** Monitor project status and upgrade plan before launch if uptime/backup guarantees are required.

## What to back up
- **Database:** Postgres schema + data (profiles, applications, students, academic records, grades, attendance, requests, finance, content, course CMS, AI metadata/tables, audit logs).
- **Storage:** uploaded documents/media buckets.
- **Auth:** user accounts are managed by Supabase Auth; export user metadata carefully and follow Supabase guidance.
- **Config/secrets:** keep an offline secure inventory of env var names, Supabase project refs, SMTP config, DNS records, and secret names (never store secret values in repo).
- **Code/docs:** Git repository + backup bundle (e.g., `git bundle create ... --all`).

## Export procedures
1. **Database export:** use Supabase dashboard backups or `pg_dump` with a secure connection string (service role/DB password handled outside repo). Store encrypted.
2. **Storage export:** use Supabase Storage export/S3-compatible tooling or scripted download with service role key in a secure environment.
3. **Audit/evidence:** export `audit_log` and key finance/grade records periodically for compliance.

## Restore procedure (high level)
1. Create/identify clean target Supabase project (never overwrite production blindly).
2. Apply `supabase/setup.sql` or restore dump to matching Postgres version.
3. Restore storage objects and verify bucket policies.
4. Reconfigure Auth URLs, SMTP, secrets, and edge functions.
5. Run smoke tests: login, RLS matrix, application submit, portal read, admin role checks.
6. Document restore time, data loss window, and verification results.

## Operational notes
- Test restore at least once before launch.
- Restrict service-role key access to minimal trusted operators.
- Do not run destructive scripts (`scripts/clear-demo-data.ts`, cleanup/reset SQL) without dry-run output and explicit owner approval.
- Keep `docs/HUMAN_ACTIONS.md` updated with backup/restore owner actions.
