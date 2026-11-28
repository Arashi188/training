# CCTSRC Preview Deployment (staging data)

## URL and status (2026-11-27)
- **Preview URL:** https://training-git-feature-interfaith-alison-arashi188s-projects.vercel.app
- **Deployment-specific URL:** changes on every push (Vercel Git integration). The branch alias above is the stable URL and always points at the latest branch deployment.
- **Status:** **Ready** and in sync with GitHub. The latest READY preview deployment checked on 2026-11-27 for code commit `aa48f8f` on `feature/interfaith-alison` (`dpl_E767mai1kR38LowfhF25mYDzt1xT`) includes the interfaith platform, the responsive fixes, the 44px tap targets, and the session-bootstrap auth fix (HTTP 200 with `X-Robots-Tag: noindex, nofollow` via the automation bypass). Preview-only env vars were set via the Vercel REST API using `VERCEL_TOKEN` (`scripts/set-vercel-preview-env.mjs`); Production/Development variables and the Production deployment were not changed.
- **Environment:** staging Supabase project `qhadntzjzzgnfwktcbpq` (eu-west-1). `VITE_BACKEND_MODE=supabase`, `VITE_DEMO_MODE=false`, `VITE_ENV_LABEL=staging`, `VITE_THEME=modern`. No service-role or AI keys in Vercel frontend variables.
- **Safety:** test deployment. Amber banner "Test version. Do not enter real personal information." is visible on every page; `X-Robots-Tag: noindex` is present. Do not enter real personal data. H6-flagged records must not be touched.

## Deployment Protection
- The project uses **SSO / Vercel Authentication** protection (`ssoProtection.deploymentType = all_except_custom_domains`). An unauthenticated request to the preview URL redirects to `https://vercel.com/login` — **the preview asks for a Vercel login**. Protection was **not disabled**.
- For automation, a **Protection Bypass for Automation** secret was generated through the Vercel API (`PATCH /v1/projects/{id}/protection-bypass`) and stored only in the gitignored `docs/qa/logs/vercel-bypass-secret.txt`. It was passed as the `x-vercel-protection-bypass` header to the console check and Playwright runs. The secret value is never printed or committed.
- **Shareable link (created 2026-11-27):** a Vercel "anyone with the link" bypass was minted on the branch alias via `PATCH /v1/aliases/{id}/protection-bypass` (no TTL, no protection setting change). The full URL is a bearer credential, so it is stored **only** in the gitignored `docs/qa/logs/vercel-shareable-link.txt` — it is never printed in committed docs. Verified: an unauthenticated request without the token gets 302 → `vercel.com/login`; with `?_vercel_share=…` it sets `_vercel_jwt` and loads the app (HTTP 200). To revoke/regenerate, use the same PATCH with `{ "revoke": { "secret": "…", "regenerate": false } }` or the Vercel dashboard Share dialog.
- **Options for the owner** (details in `docs/HUMAN_ACTIONS.md`):
  1. Log in to Vercel on your phone/browser and open the preview URL (no settings change).
  2. Send the shareable link above to the client. It works on any device with no Vercel login.

## Test accounts (emails only — passwords intentionally not documented here)
Passwords are in the gitignored `.env.e2e`. Use the matching `E2E_*_PASSWORD` value for the role.

| Role | Email |
|---|---|
| Linked student | `e2e.student_linked@cctsrc.test` |
| Unlinked student | `e2e.student_unlinked@cctsrc.test` |
| Lecturer | `e2e.lecturer@cctsrc.test` |
| Lecturer (assigned) | `e2e.lecturer_assigned@cctsrc.test` |
| Registrar | `e2e.registrar@cctsrc.test` |
| Admissions | `e2e.admissions@cctsrc.test` |
| Finance | `e2e.finance@cctsrc.test` |
| Content editor | `e2e.content_editor@cctsrc.test` |
| Super admin | `e2e.super_admin@cctsrc.test` |

## What to test
1. **Banner & noindex:** home, programmes, a programme detail, courses, a free preview lesson (`/learn/introduction-to-chaplaincy/ch-l1`), login, signup, apply, fees, privacy, and a bogus URL (404). Confirm no console/CSP errors (`docs/qa/preview-console-check.md` — **live branch-preview sweep on 2026-11-27: 0 issues on all 11 pages**, including deployed Vercel headers/CSP and the staging banner).
2. **Public journeys:** sign-up confirmation (on/off), check-email + resend, application form (optional faith question), status lookup, catalog/detail, free preview lesson, cart + demo checkout.
3. **Student portal:** linked student sign-in, Grades & GPA, My learning, Requests, Fees & receipts.
4. **Staff roles:** registrar publishes a draft grade; lecturer enters draft grades; admissions reviews applications; finance records a payment; content editor publishes news; super admin checks Staff & roles and AI settings (mock only).
5. **Permissions:** unlinked/other-student refusals; assigned vs unassigned lecturer visibility.

## Phone voice steps (HTTPS available — no tunnel needed)
Use a real Android phone with Chrome on the HTTPS preview URL (or your Shareable Link):
1. Sign in as the linked student, open a lesson with voice enabled.
2. Confirm "Voice uses more data than reading", then tap Play (starts only from a user tap).
3. Pick a voice, adjust speed 0.75x–1.5x, verify sentence highlighting + auto-scroll.
4. Test pause/resume, previous/next, "listen from here".
5. Open a quiz: question/options read without revealing the answer, then "Continue listening".
6. Check lock-screen/background behavior (MediaSession/WakeLock best effort).
7. Use the AI tutor microphone: permission explanation, live transcript, edit before send, barge-in, spoken answer, captions, delete conversation.
8. Confirm `/privacy` matches behavior. Report issues per `docs/VOICE_QA.md`.
