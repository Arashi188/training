# CCTSRC Preview Deployment (staging data)

## URL
- **Status:** pending owner action. The branch `feature/course-cms` was pushed and Vercel auto-created preview deployment `dpl_H6YJfDu8jdzs4zWnKkHqJVnaQgSF`, but it failed because preview env vars are not set on Vercel (no `VERCEL_TOKEN` in `.env.agent`).
- **Deployment page:** https://vercel.com/arashi188s-projects/training/H6YJfDu8jdzs4zWnKkHqJVnaQgSF
- **Expected preview URL pattern:** `https://training-git-feature-course-cms-<team>.vercel.app` (exact URL shown on the deployment page once it is **Ready**).
- **Deployment Protection:** unknown until the deployment succeeds. If the URL asks for a Vercel login, see the click-by-click steps in `docs/HUMAN_ACTIONS.md` → "Vercel PREVIEW deployment" to disable Vercel Authentication for Preview only.
- **Environment:** staging Supabase project `qhadntzjzzgnfwktcbpq` (eu-west-1). `VITE_BACKEND_MODE=supabase`, `VITE_DEMO_MODE=false`, `VITE_ENV_LABEL=staging`. No service-role or AI keys in Vercel frontend variables.
- **Safety:** this is a **test** deployment. The amber banner "Test version. Do not enter real personal information." must be visible on every page. Do not enter real personal data. H6-flagged records must not be touched.

## Test accounts (emails only — passwords are intentionally not documented here)
Passwords are in the gitignored `.env.e2e`. Use the matching `E2E_*_PASSWORD` value for the role.

| Role | Email |
|---|---|
| Linked student | `e2e.student_linked@cctsrc.test` |
| Unlinked student | `e2e.student_unlinked@cctsrc.test` |
| Lecturer | `e2e.lecturer@cctsrc.test` |
| Lecturer (assigned) | `e2e.lecturer_assigned@cctsrc.test` |
| Lecturer (unassigned) | `e2e.lecturer_unassigned@cctsrc.test` |
| Registrar | `e2e.registrar@cctsrc.test` |
| Admissions | `e2e.admissions@cctsrc.test` |
| Finance | `e2e.finance@cctsrc.test` |
| Content editor | `e2e.content_editor@cctsrc.test` |
| Super admin | `e2e.super_admin@cctsrc.test` |

## What to test
1. **Banner & noindex:** open home, programmes, a programme detail, courses, a free preview lesson (`/learn/introduction-to-chaplaincy/ch-l1`), login, signup, apply, fees, privacy, and a bogus URL (404). Confirm the amber test banner on every page and no console/CSP errors (see `docs/qa/preview-console-check.md`).
2. **Public journeys:** sign up (confirmation on/off), check-email + resend, apply form (incl. optional faith question), application status lookup, course catalog/detail, free preview lesson, cart + demo checkout (no real payment).
3. **Student portal:** sign in as linked student, open Grades & GPA, verify only published grades are shown; My learning, Requests, Fees & receipts.
4. **Staff roles:** registrar publishes a draft grade; lecturer enters draft grades; admissions reviews an application; finance records a manual payment; content editor publishes news/announcement; super admin checks Staff & roles and AI settings (no keys, mock only).
5. **Permissions:** unlinked student and other-student access refusals; lecturer assigned vs unassigned unit visibility.

## Phone voice steps (HTTPS is available on the preview — the tunnel is NOT needed)
Use a real Android phone with Chrome on the **HTTPS preview URL**:
1. Sign in as the linked student, open a lesson with voice enabled.
2. Confirm the "Voice uses more data than reading" note, then tap Play (playback must start only from a user tap).
3. Pick a voice, adjust speed 0.75x–1.5x, verify sentence highlighting + auto-scroll.
4. Test pause/resume, previous/next, and "listen from here" by tapping a paragraph.
5. Open a quiz: confirm question/options are read without revealing the answer, then "Continue listening".
6. Check lock-screen/background behavior (MediaSession/WakeLock best effort; playback may stop when the screen locks).
7. Use the AI tutor microphone: grant mic permission after the explanation, check live transcript, edit before send, barge-in, spoken answer, captions, and delete the conversation.
8. Confirm privacy disclosure in `/privacy` matches behavior. Report issues per `docs/VOICE_QA.md`.
