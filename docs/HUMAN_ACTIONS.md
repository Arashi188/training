# Human Actions Required

Tasks that require a dashboard click, owner decision, external access, or action that cannot be completed safely via CLI/API from this environment. Keep this list updated.

## Blocking / required for requested automation
| # | Action | Why CLI/API/automation cannot complete it now | Exact steps | Status |
|---|---|---|---|---|
| H1 | **Resolved by owner (test/staging designation):** current Supabase project `qhadntzjzzgnfwktcbpq` treated as **staging/test** (QA/demo data only). No new project created. | Owner confirmed this project is test-only and not production. | N/A. If a real production launch is needed later, use `docs/LAUNCH_NEW_PROJECT.md` and `scripts/bootstrap-production.ts` (owner approval required). | Resolved |
| H2 | Provide/confirm E2E role credentials and run staging seed (after safety review) | Requires staging DB/auth; credentials must not be invented/printed/committed. `.env.e2e` not fully populated with required role credentials. | 1. Populate `.env.e2e` (gitignored) with staging-only credentials for: linked student, unlinked student, lecturer, registrar, admissions, finance, content_editor, super_admin. 2. Run `node scripts/seed-staging.ts` (or `npm run seed:e2e:staging`) with `ALLOW_STAGING_SEED=true` against staging. 3. Verify roles and linked/unlinked states. **Do not run destructive reset/delete until H-SAFETY is cleared.** | Open |
| H3 | Playwright browser launch failed/timed out in this environment (fallback to API-level journeys applied) | Attempted `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npx playwright test e2e/smoke.spec.ts --project=desktop-1440 --reporter=list` (local webServer on 4173, channel msedge/chrome). Command/process hung for >3 minutes with no stdout/stderr captured to redirected logs and no Playwright report generated; related node/browser processes were terminated. Exact runtime error text unavailable due to hang/no output. | 1. On a machine with a working interactive browser/runtime, run `set PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` and `npx playwright test` (or `npm run test:e2e`) against staging. 2. If launch fails, capture and share the first error lines. 3. Ensure Chrome/Edge channel is launchable and dev server can start on the configured port. | Open (fallback in progress) |
| H-QA-RESUME | J1/J2 inconclusive — resume steps (NOTE FOR LATER; do not work now) | Browser smoke passed, but J1/J2 Playwright runs were inconclusive/time-limited. Hypothesis: the app on port 4173 may have been a preview/build baked with demo/local env, not staging. | When QA resumes: 1) Run the app with staging env (`npm run dev:staging`) and confirm with a Playwright network assertion that sign-in requests go to the staging Supabase host. 2) Rerun J1 and J2 with a 60-second per-test timeout (hang-proof wrapper). 3) Rerun RLS matrix one role at a time. **All remaining QA items stay marked NOT DONE.** | Open |
| H-P3-ANDROID | **Phase 3 owner test on a real Android phone (read-aloud)** | Speech synthesis voices, `voiceschanged` timing, MediaSession/lock-screen controls, Wake Lock, tap-to-start requirements, screen-lock interruption, highlighting/auto-scroll behavior, and pronunciation quality cannot be reliably verified by automation in this environment. | 1. Run the app against staging (`npm run dev:staging` / deployed staging build) on a real Android phone (Chrome). 2. Open a lesson with voice enabled: confirm "Voice uses more data than reading" note, tap Play, pick a voice, adjust speed (0.75x–1.5x), and verify sentence highlighting + auto-scroll. 3. Test pause/resume, previous/next, "listen from here" (tap a paragraph), seek, and that playback starts only from a user tap. 4. Verify quizzes are read (question/options) without revealing answers and pause with "Continue listening". 5. Check lock-screen/background behavior (MediaSession/WakeLock where supported) and that playback may stop when screen locks as documented. 6. Confirm per-course voice toggle off hides/disables player for that course and unsupported/missing-voice cases degrade to text with a clear message. 7. Optionally add a pronunciation override in Admin → Settings and confirm it affects read-aloud. Report any issues. | Open |
| H4 | Approve production launch/bootstrap actions | No real production project exists yet; launch bootstrap must not run without explicit approval. | Review `docs/LAUNCH_NEW_PROJECT.md` and `scripts/bootstrap-production.ts`. Proceed only when you reply with: `APPROVE PRODUCTION RELEASE`. | Open |
| H5 | Revoke/rotate Supabase access tokens used (old and new) and manage secrets | Security/account action outside repo; tokens were shared in chat and must be treated as exposed. | Revoke/rotate the old and new Supabase PATs in Supabase account settings/tokens; rotate any other exposed credentials. Delete `.env.agent` and `.env.e2e` after work is complete. | Open |
| H6 | Review suspected non-test records before any destructive reset/delete on staging | Pre-destructive safety check found records not clearly matching test/demo patterns; policy requires stopping deletes/resets and continuing non-destructive work only. | Review masked suspects in `docs/qa/safety-check.json` and confirm whether all records in project `qhadntzjzzgnfwktcbpq` are QA/demo/test-only. If any are real, do **not** authorize reset/delete and keep work non-destructive. If all are test-only, explicitly confirm in chat so destructive reset/cleanup can proceed. | Open (SAFETY HOLD) |
| H7 | Resolve prospectus contradictions / policy rulings | Product/legal/content decisions cannot be inferred safely. | Review `docs/PROSPECTUS_ISSUES.md` and provide rulings; agent can then adjust configurable rules and re-verify. | Open |

## Safety-check suspects (masked) — 2026-11-17
> Destructive resets/deletes are **paused** until owner confirms all staging data is test-only.

| table | id/ref | masked email | masked name | role/status |
|---|---|---|---|---|
| profiles | 096d65d1-cbfd-44c2-8bcc-36051d6bcd94 | c***@cctsrc.test | C*** E*** | content_editor |
| profiles | db62fa59-198d-4fa0-865e-0fad720a3d9e | a***@gmail.com | A*** S*** O*** | student |
| profiles | ce1294b9-7138-4449-9c14-52ebd9de8fd1 | a***@cctsrc.test | C*** A*** | super_admin |
| profiles | 6096e5c6-a9b3-4e3f-af0e-5be0d9d02b28 | a***@cctsrc.test | A*** O*** | admissions |
| profiles | 84c29cb2-9b4c-4c6e-b307-159d16b5ebb3 | r***@cctsrc.test | R*** | registrar |
| profiles | 2c84003f-c406-4a46-8554-1f267f162377 | l***@cctsrc.test | L*** | lecturer |
| profiles | 2f54f083-89fb-4ccc-b084-87ddd4a1823f | f***@cctsrc.test | F*** O*** | finance |

Source: `docs/qa/safety-check.json` (generated 2026-11-17T19:23:28.384Z).

## May require manual/visual confirmation
| # | Action | Reason | Exact steps | Status |
|---|---|---|---|---|
| M1 | Visually confirm printed/exported document correctness | Automated PDF text assertions can verify key content but not full layout/branding fidelity. | Open generated PDFs in `docs/qa/pdfs/` (receipts, fee/grade statements, transcripts) and confirm formatting/content. | Open |
| M2 | Full subjective public-content review | Automated checks can catch obvious "Sample/simulated" markers, but nuanced/invented claims may need human review. | Review public pages against approved prospectus/content for invented fees/dates/accreditations/claims. | Open |

## May require manual/visual confirmation
| # | Action | Reason | Exact steps | Status |
|---|---|---|---|---|
| M1 | Visually confirm printed/exported document correctness | Automated PDF text assertions can verify key content but not full layout/branding fidelity. | Open generated PDFs in `docs/qa/pdfs/` (receipts, fee/grade statements, transcripts) and confirm formatting/content. | Open |
| M2 | Full subjective public-content review | Automated checks can catch obvious "Sample/simulated" markers, but nuanced/invented claims may need human review. | Review public pages against approved prospectus/content for invented fees/dates/accreditations/claims. | Open |
