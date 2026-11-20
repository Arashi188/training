# QA Run Log

## 2026-11-16T23:14:41 - Preflight started
- Node: v26.13.1
- npm: 11.20.0
- Git status: dirty (pre-existing scaffolding/untracked files present)
- .env.agent: created with SUPABASE_ACCESS_TOKEN and PROD_SUPABASE_REF=qhadntzjzzgnfwktcbpq (gitignored, not committed)
- .env.e2e: present/created (gitignored)
- Git history check: no commits found for .env.agent/.env.dbpass/.env.e2e
- Browsers: Chrome found (C:\Program Files\Google\Chrome\Application\chrome.exe), Edge not found
- Docker: unavailable (docker info failed)
- Production Supabase ref (from .env.local): qhadntzjzzgnfwktcbpq

## 2026-11-16T23:16:05 - Token verified (Management API)
- Organizations: 200 count=1 (id=gccxvnjypzeaudzexgjm)
- Projects: 200 count=7
- Projects summary: dvvqgeqqgzezydewixkj:second-com:INACTIVE:eu-west-1; lbmcgoqdwdovszndkubf:shop:INACTIVE:eu-west-1; fxrvhjqlbpaqigsucvxc:commerce:INACTIVE:eu-west-1; negqfvyhxtpkunucszjd:luxe:INACTIVE:eu-north-1; vrsrpxnpvktocvuwdhhs:paulo-work:INACTIVE:eu-west-1; eihatiikmvsinnfnwkaw:weatwise:ACTIVE_HEALTHY:eu-west-1; qhadntzjzzgnfwktcbpq:cctsrc:ACTIVE_HEALTHY:eu-west-1
- PROD_SUPABASE_REF confirmed present (qhadntzjzzgnfwktcbpq, ACTIVE_HEALTHY, eu-west-1) - read-only per rules.

## 2026-11-16T23:16:57 - Staging project creation (section 2)
- Attempted POST /v1/projects for cctsrc-staging (org gccxvnjypzeaudzexgjm, eu-west-1, plan free).
- Result: HTTP 400 The following organization members have reached their maximum limits for the number of active free projects within organizations where they are an administrator or owner: Arashi188 (2 project limit). To continue, these users will need to either delete, pause or upgrade one or more of these projects.
- Action: did not delete/pause existing projects. Docker unavailable, so local Supabase fallback impossible. Recorded H1 in docs/HUMAN_ACTIONS.md and continuing in no-database mode where possible.

## 2026-11-16T23:17:39 - Section 4 (test infra, partial)
- Updated playwright.config.ts: default baseURL http://localhost:4173, webServer starts dev server, uses installed browser channel (chrome; msedge fallback if present), loads .env.agent/.env.e2e. PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD recommended for installs; browser binaries not downloaded in-session (CDN blocked earlier).

## 2026-11-16T23:20:18 - Section 5 (admit blocker) - SQL migration created
- Added supabase/migrations/004_students_claim_flow.sql: students table (independent of auth), verified-profile helper, claim code issue/claim/regenerate/admin link-unlink RPCs, rewritten admit_application to always create student+claim (idempotent) and link only verified emails, basic RLS for students.
- setup.sql and app/API/UI integration still pending; no staging DB to apply/verify due to H1.

## 2026-11-16T23:20:38 - Section 5 progress
- Appended 004 migration content to supabase/setup.sql. Extended StudentRow with linked/linkage fields. API/UI/portal/claim flows and tests still require implementation and staging verification.
## 2026-11-16T23:26:36 - Work completed (autonomous run, no-database/staging-unavailable mode)
- Preflight recorded (Node/npm/git, token verified via Management API orgs/projects, browsers Docker status). .env.agent created (gitignored, no secrets committed). RUNLOG/DECISIONS/PROSPECTUS_ISSUES created.
- Section 2: attempted staging project creation via POST /v1/projects -> 400 entitlement_required/free_project_limit (org gccxvnjypzeaudzexgjm, member Arashi188 2-project limit). No projects deleted/paused. Docker unavailable -> local fallback impossible. H1 recorded with exact choices.
- Section 4: Playwright config updated for local webServer (localhost:4173), installed browser channel (chrome; msedge fallback), env loading. Playwright deps installed earlier; browser binary download previously blocked.
- Section 5 (partial): added students/claim migration 004 and appended to setup.sql (students table, verified-email helper, claim issue/claim/regenerate/admin link-unlink RPCs, rewritten admit_application idempotent with claim code, RLS). Updated types/API (AdmitResult, listStudents prefers students table, claim APIs), AdminApplications claim-code modal, AdminStudents linked/unlinked column, Portal claim-link form. Full RLS/UI/tests/integration pending staging verification.
- Section 6: added scripts/rls-matrix.mjs scaffold (staging-guarded). Section 8: added scripts/cleanup-qa-data.mjs scaffold.
- Section 3 seed: added scripts/seed-staging.ts (guarded). Docs: HUMAN_ACTIONS/PROD_RELEASE updated, docs/qa structure maintained.
- Gates: tsc --noEmit and vitest passing after changes. No staging e2e runs executed; checklist not ticked without staging evidence.

## 2026-11-17T00:08:03 - Continuation (local browser verification)
- Started local dev server on 127.0.0.1:4173 in demo/local mode and used in-app browser tools (tab_9786503d-293e-4425-b640-34cbea2f8942).
- Home page loaded (title/content visible, no console errors observed). Demo login reached /portal; admin login reached /admin shell but page content showed loading/stalled states in SPA navigation during this session.
- Unable to capture screenshots (requires visible focused desktop window) or complete full UI flow verification; staging/e2e still blocked by H1/H2.

## 2026-11-17T00:08:19 - Local UI verification evidence
- /admin/students rendered in browser (local demo): table includes LINK column and shows 'Linked' for listed students (Demo Student, ADELUGBA Sunday Olumide) with no console errors observed. Confirms AdminStudents linkage indicator change renders.
- /admin/applications page loaded (admissions workflow UI present). Claim-code modal implemented in code for admit success with claimCode but not exercisable end-to-end without staging/applicant flow in this environment.
- Remaining blockers unchanged (H1 staging, H2 seed/creds, UI e2e/Playwright runs, RLS matrix execution, full section 5 verification).

## 2026-11-17T20:24:50 - Staging designation update (owner: test project, no real users)
- Updated .env.agent: STAGING_SUPABASE_REF=qhadntzjzzgnfwktcbpq, PROD_SUPABASE_REF cleared (kept token). Fetched staging API keys via Management API into .env.agent (not printed/committed).
- Safety check (profiles/applications/students/requests, test-pattern heuristic): 8 profiles, 1 application, 2 student_requests; students/requests tables missing in schema cache. Suspect count 7 (masked). Recorded docs/qa/safety-check.json and H6 safety hold in docs/HUMAN_ACTIONS.md.
- Per policy: STOP all deletes/resets; continue non-destructive work only. Created docs/PROGRESS.md and updated docs/DECISIONS.md.

## 2026-11-17T20:26:32 - Non-destructive staging schema update
- Applied supabase/migrations/004_students_claim_flow.sql to STAGING_SUPABASE_REF (qhadntzjzzgnfwktcbpq) via Management API database/query (idempotent, non-destructive). Verified public.students exists and claim/admit RPCs present.
- Did not reset/delete/seed destructively due to H6 safety hold (suspect records pending owner confirmation).

## 2026-11-17T20:28:15 - Launch bootstrap/docs and progress update
- Added scripts/bootstrap-production.ts and docs/LAUNCH_NEW_PROJECT.md (approval-gated, no execution). Kept scripts/cleanup-qa-data.mjs for test project only.
- Updated docs/PROGRESS.md, docs/DECISIONS.md, docs/HUMAN_ACTIONS.md to reflect staging designation, safety hold, and launch bootstrap flow.
- No destructive reset/delete performed; continued non-destructive actions only.
## 2026-11-17T20:43:08 - Section 5 API verification (staging qhadntzjzzgnfwktcbpq, additive E2E data)
- Fixed 004/005 SQL issues (pgcrypto schema qualification, audit_log.actor uuid, profile trigger allowance for self-service claim of own student_id from null) and reapplied migrations to staging.
- Seeded additive E2E role users e2e.*@cctsrc.test with random passwords in .env.e2e (no flagged records modified). Issued/reset claim for E2E unlinked student (CCT/E2E/UNLINKED) as needed.
- API evidence (scripts/verify-section5-claim.mjs, docs/qa/section5-api-report.json; targeted recheck): wrong claim code rejected; correct claim links; reused claim handled (linked/idempotent); regenerate claim works; admin unlink/manual link work; audit actions logged (student.claim_link/student.claim_regenerated/student.admin_link/student.admin_unlink); admit creates student+claim and is idempotent (one student per application). QA application refs created additively during test (not deleted; H6 blocks deletes).

## 2026-11-17T20:55:05 - Gates and fallback status
- Gates (local): npx tsc --noEmit -p tsconfig.app.json exit 0; npm test 125/125 pass; npm run build exit 0 (warnings only).
- RLS focused API check (staging, real E2E sessions): passed (docs/qa/rls-focused-report.json). Full scripts/rls-matrix.mjs run was slow/hung in this environment and terminated; targeted verification used instead.
- Playwright UI e2e/axe/PDF/Lighthouse: launch attempt hung with no captured stdout/stderr; recorded in docs/HUMAN_ACTIONS.md (H3) and switched to API-level journey verification where possible. J1-J7 full UI flows not completed; some behaviors covered by API/RPC checks (not equivalent evidence).
## 2026-11-19T17:23:35 - Hang-proofing + time-boxed Playwright/RLS (staging qhadntzjzzgnfwktcbpq)
- Hang-proofing: added scripts/run-with-timeout.mjs (hard timeout, process-tree kill on Windows, streamed output to docs/qa/logs/). Created docs/qa/logs/. Started dev server in background (127.0.0.1:4173) with polling.
- Playwright smoke (scripts/browser-smoke.mjs, DEBUG=pw:api,pw:browser, msedge headless, 20s hard timeout): PASS (about:blank + app loaded, title "Home · Lumen"). Log: docs/qa/logs/browser-smoke.log.
- playwright.config.ts updated: timeout 60000, webServer.reuseExistingServer true, webServer.timeout 120000.
- J1/J2: run under timeout wrapper (120s). Logs (docs/qa/logs/j1.log, docs/qa/logs/j2.log) captured start/end only with exit code 1 / limited output; runs did not produce conclusive pass evidence within time budget. Time-boxed per instructions; moving on.
- RLS matrix rewritten (scripts/rls-matrix.mjs): session reuse, per-request timeout (8s), incremental writes. Timed-out partial run produced docs/qa/rls-matrix-report.json (status running, 264 results, lastRole student_unlinked) and docs/qa/rls-matrix-report.md. Focused RLS API checks from prior step remain PASS (docs/qa/rls-focused-report.json).

## 2026-11-19 - Phase 3 Read-aloud (staging qhadntzjzzgnfwktcbpq, additive)
- Implemented Phase 3 speech/read-aloud stack and admin pronunciation editor + per-course voice toggle (see docs/AUDIT.md, docs/ASSUMPTIONS.md, docs/PROGRESS.md). No Phase 4 started; no QA runs; H6 hold respected (no destructive ops, no flagged records modified).
- Migration: applied supabase/migrations/006_voice_read_aloud.sql via `node scripts/run-with-timeout.mjs --timeout-ms 120000 --log docs/qa/logs/apply-006.log -- node scripts/apply-staging-sql.mjs supabase/migrations/006_voice_read_aloud.sql` -> APPLY_OK exit 0. Verification (`docs/qa/logs/verify-006-detail.log`): courses_voice_enabled_col=1, pronunciations_table=1, pronunciations_policies=2, pronunciations_triggers=2.
- Gates (hang-proof): tsc `--noEmit` exit 0 (`docs/qa/logs/tsc-phase3.log`); `npm test` 134/134 passed incl. `src/lib/speech/speakable.test.ts` (`docs/qa/logs/test-phase3.log`); `npm run build` exit 0 (`docs/qa/logs/build-phase3.log`, existing chunk warnings only).
- Owner/device validation required (H-P3-ANDROID): real Android phone read-aloud behavior (voices, tap-to-start, highlighting/seek/speed, quiz continue, lock-screen/MediaSession/WakeLock, pronunciation quality).
