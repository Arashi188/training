# Decisions (autonomous defaults)

> Items marked **defaulted, owner may override** were decided automatically per run rules to avoid blocking.

- **2026-11-16 (defaulted, owner may override):** Demo accounts and known passwords will exist only on staging. Production will keep `VITE_DEMO_MODE=false` and have no demo users.
- **2026-11-16 (defaulted, owner may override):** Prospectus contradictions (CGPA, refunds, TOEFL, and others found) will be implemented using the more student-protective reading as configurable rules, cited with section numbers/quotes in `docs/PROSPECTUS_ISSUES.md`, and listed for client ruling.
- **2026-11-16 (defaulted, owner may override):** Visual/print-quality checks that automation cannot judge will be recorded in `docs/HUMAN_ACTIONS.md` as "owner to confirm" with exact steps and not ticked in the checklist.
- **2026-11-17 (owner update):** Current Supabase project `qhadntzjzzgnfwktcbpq` is designated as **staging/test** (QA/demo data only, no real users). `STAGING_SUPABASE_REF` set accordingly; `PROD_SUPABASE_REF` left empty until a real production project exists. No new project created.
- **2026-11-17 (safety):** Pre-destructive safety check flagged 7 suspect records (masked) in staging; per rules, all destructive resets/deletes are **paused** and non-destructive work continues until owner confirms all data is test-only. See `docs/HUMAN_ACTIONS.md` and `docs/qa/safety-check.json`.

## CSP / Zod JIT (2026-11-21)
- **Decision:** do **not** keep `'unsafe-eval'` in the CSP. Zod 4's JIT compiler uses `new Function()`; Zod documents `z.config({ jitless: true })` as the CSP-safe global setting (`https://zod.dev/compile#content-security-policy`). Applied in `src/lib/zod-config.ts`, imported before any schema-defining module in `src/main.tsx`. `vercel.json` and `public/_headers` use `script-src 'self'` only. Console checks (local + real preview) show zero CSP violations. No other library needed eval, so no last-resort exception was granted.

## Phase 8A design decisions (2026-11-25)
- **Interfaith adaptation:** the reference spec is explicitly Christian-only. CCTSRC remains interfaith and non-confessional (prospectus §§1.1–1.5). There is **no Statement of Faith**; an accessible **Our Approach** modal carries purpose, a short Interfaith Ethics Pledge, and the accreditation disclosure. Examples are balanced across Christianity, Islam, and African Traditional Religion, with no exclusive or sectarian claims.
- **Theme default and override:** default preset is `scholar`; `VITE_THEME` selects one of `scholar`/`modern`/`warm` at build time. `?theme=` override is accepted **only** when `VITE_ENV_LABEL=staging` or `VITE_DEMO_MODE=true`, never in production. All colours, radii, shadows, fonts and spacing live in `src/styles/themes.css`; `src/lib/theme.ts` applies `data-theme` to `<html>` before render. Lesson reading text always uses Inter.
- **Course metadata:** `objectives`, `prerequisites`, `estimated_hours` and `certificate_enabled` are additive course fields (migration + `setup.sql` + mapping + editor). Sensible values are seeded for existing courses. Certificates themselves remain Phase 8B; the reader shows a disabled "Coming next" certificate link only on staging/demo.
- **Diagram block:** a built-in structured-data template (timeline, comparison table, concept map, cycle) is the default; an uploaded image (png/jpg/webp/svg, SVG sanitised, size-limited) is an alternative. Rendered from tokens (no rainbow gradients), spoken via caption + alt text in `speakable.ts`.
- **Reflection notes:** private by default with strict RLS (`user_id = auth.uid()` for learner CRUD). Instructors read **counts only** unless the learner explicitly toggles `shared = true` on a note; then assigned lecturers/registrar/super_admin may read that note. Offline writes use the existing queue pattern with a visible pending indicator.
- **Scope:** no changes to auth, claim codes, entitlements, tutor, or voice; no admin/certificate feature work beyond what this phase names. Staging only, no production push.

## Phase 8B decisions (2026-11-26)
- **Certificates are institutional short-course credentials**, never academic degrees; every certificate and verification result carries the disclosure line and a link to the accreditation page.
- **Verification is public but minimal**: valid|revoked|not_found, display name, course title, dates, and score only when the learner opts in. No email or IDs are returned. A generic not-found response is used. No DB-level rate limiter was feasible; document edge/WAF protection before production.
- **Score visibility is learner-controlled**, default off; staff revoke/reissue are RPC-only, reason-required and audit-logged.
- **Ledger export** is currently client-side and capped; an audited RPC is needed before compliance use. Recorded in `docs/HUMAN_ACTIONS.md`.

## Interfaith Alison platform decisions (2026-11-26/27, feature/interfaith-alison)
- **Credential type:** additive `courses.credential_type` (`certificate|diploma`, default `certificate`) applied via 018; existing table names kept. No normalized quiz/enrollment table rename.
- **80% pass mark:** existing `certificate_pass_mark` values were not overwritten. 018 sets default 80 for **new rows only**; Admin Course Builder defaults to 80 when enabling certificate track. Existing courses retain current pass marks unless edited. Certificate RPCs enforce eligibility server-side.
- **Saved courses:** additive `saved_courses` table with strict learner-only RLS (own select/insert/delete; no update; no staff read), unique(user_id,course_id), indexes on user and course. Canonical server-backed; UI visible in portal.
- **Study Pathways:** implemented as curated `/study-pathways` route over server-backed catalog courses (minimal safe wiring). No new study-pathways DB model added yet; a future additive 019 can be considered if CMS-managed pathways are needed.
- **Gemini bridge:** local `opencode.json` (untracked) configured for `gemini-3-flash-preview` primary / `gemini-3.1-flash-lite-preview` fallback via node+tsx CLI bridge. Gemini SQL/RLS review was obtained before 018 apply; bridge availability depends on local MCP/config and key quota.

## Responsiveness decisions (2026-11-27)
- **Header layout:** keep all primary-nav items but split them into a second `xl+` row instead of shrinking/hiding labels or switching to a horizontally scrolling marketing navbar. The header must never be the source of a page scrollbar.
- **Overflow guard:** `html { overflow-x: clip }` is a safety net only — element-level overflow was still measured and fixed; `clip` (not `hidden`) keeps sticky positioning working.
- **Stats copy, not font shrink:** big-number typography was preserved; `'5 + Professional'` became `'5+'` with the meaning moved into the label. Verified no overlap at 360px and 1366px.
- **Admin table full-bleed retained:** `-mx-4 px-4` is intentional (table scrolls flush with the card's padding) and was classified benign rather than changed.
- **E2E env:** `.env.e2e.example` is a template with an invalid placeholder base URL; it is now loaded only when no real `.env.e2e` exists. No `.env*` file content was edited.
- **Small inline links:** use `inline-flex items-center min-h-11` (with negative horizontal margin to preserve text spacing) rather than hiding links or shrinking copy; the visual remains inline while the hit area meets 44px.

## Auth flakiness decision (2026-11-27)
- The staging auth service was **not** the cause: management logs showed all password grants HTTP 200 in 77-323 ms with no error codes. The intermittent `/login` bounce was a client race where a bootstrap `initSession()` resolved after a successful sign-in and overwrote the fresh user. Fixed with a `sessionEpoch` guard in `useLmsStore`; no auth/RLS/RPC changes. Evidence: `docs/qa/auth-flakiness-investigation.txt`.

## Alison-style platform IA decisions (2026-11-27)
- **UI/routing-only pivot:** the university/institutional presentation layer is replaced with an Alison-style interfaith learning platform, but the Supabase substrate is unchanged. Auth, claim codes, entitlements, progress/quiz persistence, notes, certificates, tutor, voice, RLS, RPCs, and the staging project stay as-is. No migration, schema, policy, key, or production change is part of this decision.
- **Legacy links:** removed institutional marketing screens from navigation; old public URLs silently redirect to the closest safe equivalent (`/`, `/courses`, `/signup`, `/faq`, `/portal`). Old admin URLs silently redirect to the nearest of five studio views, are staff-gated at the alias, and re-run the target route's role/module gate. This avoids link rot without granting access or reviving university UI.
- **Verification privacy override:** public `/verify` shows credential status only and intentionally omits display name, course title, issue dates, score, and all other identifiable data. This overrides the earlier Phase 8B limited-directory design and Gemini's later suggestion to show name/course/date: for this platform, maximum PII protection is the accepted owner requirement. `verifyCertificate` remains the server-side source of truth and no PII is retained in client state.
- **Learner consolidation:** the 13-tab university portal becomes a four-section Learner Hub. All existing server-backed behaviors remain reachable: claim-code linking, saved courses, entitlements, resume links, score visibility, orders, account links, and study preferences. The distraction-free `/learn/:courseSlug/:lessonId` reader remains a separate preserved flow.
- **Admin consolidation:** 19 university admin modules become five studio views (overview, course CMS, learners, certificates, orders + ledger). Permission ids/capabilities are not removed or broadened; only the UI surface and legacy aliases change. RPC audit reasons, revoke/reissue, CSV caps, score visibility, and archive/delete restrictions remain unchanged.
- **Default theme:** `VITE_THEME=modern` remains the platform default and `src/styles/themes.css` remains the single source of visual tokens. Static/demo helpers continue to sit behind `dataGuard`; canonical catalog data is server-backed.

## Alison alignment decisions (2026-11-30)
- **No-commercial public/admin surfaces:** cart, checkout, price filters/sorts, buy-now CTAs, fee/scholarship marketing copy, and admin orders/ledger studio views are removed from the UI. The platform presents free learning only; underlying order/payment tables and non-promotional user order history remain intact for data integrity but are not sales surfaces.
- **Status-only verification hardened at RPC layer:** additive `verify_certificate_status` returns only `is_active` and `issued_at`; anon execute is revoked from legacy `verify_certificate`. Public `/verify` and `/certificates/:code` use the status-only RPC. No learner name, course, date, score, or PII is exposed.
- **Structured feedback over inbox reuse:** additive `course_reviews` and `content_reports` tables provide own-insert/public-or-staff-read RLS; reviews are only insertable by learners with a valid issued certificate for that course. Reports are staff-reviewed. This avoids overloading `messages`.
- **Leaderboard gating:** achievements/community comparison is hidden until `active_learner_count()` reaches `site_settings.leaderboard_min_active_users` (default 50). The count RPC returns only an integer from `course_access` with no PII.
- **Certificate reissue audit reason:** additive `reissue_certificate_with_reason` requires a reason, writes `certificate_audit_log`, and records the reason in `audit_log.after`. Admin UI requires reason for both revoke and reissue.
- **80% pass-mark UI enforcement:** credential-enabled courses require pass mark >= 80% in the admin UI; existing DB rows are not mutated by this change. Migration 019 sets `site_settings.default_pass_mark=80` as a config default.
- **Community content reuse:** webinars/blogs/graduate stories use existing `news_posts` and `site_settings` (`community_webinars`) rather than new CMS tables. No commercial/community-spam surfaces were added.

## Admin dashboard consolidation decisions (2026-11-30)
- **Single admin dashboard replaces all dashboards:** per product direction, Learner Hub (`/portal`), `/my-courses`, and legacy admin studio/dashboard views were removed. A single capability-gated Admin Dashboard at `/admin` is the only dashboard surface. Removed routes redirect safely to `/courses` or `/admin`; no broken dashboard links remain.
- **Capability-based rendering inside one dashboard:** section visibility uses existing role/capability checks (`canWriteContent`, `canInspectLearners`, `canManageCertificates`) while DB RLS/RPCs remain authoritative. This preserves least privilege without separate admin routes.
- **Post-auth default moved to `/courses`:** with learner dashboard removed, authenticated non-admin default becomes `/courses` rather than `/portal`; admin users still land on `/admin`.
- **No schema/RLS/RPC changes:** consolidation is route/UI only; existing tables, RLS policies, RPCs, and audit behavior remain unchanged.

## Alison-style publisher/admin workspace decisions (2026-11-30)
- **Four-route publisher workspace:** `/admin` now uses an Alison-style left-sidebar workspace with routes for Overview, Courses, Learners, and Certificates. This supersedes the temporary single-dashboard consolidation while preserving the same role/capability boundaries and DB authority.
- **KPI/reporting computed client-side:** dashboard KPIs and learner progress report are derived from existing Supabase tables/APIs via client queries; no new RPCs, no schema changes, and no RLS changes.
- **Staff-only reader preview:** admins/staff may preview course reader content through an app-layer role check (`isStaff`) to support the Course Preview Generator; Supabase RLS/RPC policies remain unchanged.
- **Privacy preserved:** learner report CSV exports exclude reflection note text; public verification remains status-only; audit feed remains role-visible and PII-minimal.

## Course Studio & AI Course Co-Author decisions (2026-12-05, feature/course-cms)
- **Zero-migration `In Review` & Study Pathway persistence:** `courses.status` in DB retains its existing `('draft','published','archived')` check constraint. Editorial `inReview` flags and `studyPathway` / `estimatedDuration` studio metadata are stored in `site_settings` (`course_studio_meta`, writable by `super_admin` and `content_editor` under existing RLS) and `AdminData.courseStudioMeta` in local/demo mode.
- **Server-side AI Co-Author with template fallback:** live AI authoring calls route exclusively through `supabase/functions/course-coauthor` (authenticated JWT + `profiles.role in ('super_admin','content_editor')`, optional server `GEMINI_API_KEY`), with zero AI keys in `VITE_*` or client bundles. When no server key is set or in local/offline mode, `src/lib/admin/coauthorTemplates.ts` provides a deterministic, non-confessional academic template fallback and never auto-publishes.
- **Content-editor moderation access:** `AdminLayout` permits `canWriteContent` (`content_editor`) on `/admin/certificates?tab=review` so the Overview "Review Content Flags" action reaches the existing `content_reports` / `course_reviews` moderation queue (matching existing 019 RLS), while Credential Registry remains restricted to `canManageCertificates`.

## 2026-12-05 - Credential track tiers (additive)
- Expanded `courses.credential_type` CHECK constraint to allow `certificate|diploma|bachelors_track|masters_track|phd_track` (migration 020 + setup.sql mirror). No existing rows modified.
- New tiers are product/UI labels for self-paced interfaith study credential tracks, explicitly **not** formal accredited university degrees; UI copy must state this.
- Normalization defaults unknown/legacy values to `certificate` for backward compatibility.

## 2026-12-05 - Fast admin course creation (additive, no secrets)
- Course creation for non-technical admins uses deterministic client-side parsing/generation by default (PDF text extraction client-side; no provider keys in client).
- Any optional AI structuring must go through server-side Supabase Edge Function gated to `super_admin`/`content_editor`; server key only (`GEMINI_API_KEY` env on server), never `VITE_*`. Client must fall back deterministically when unavailable.
- Imported/pasted/duplicated courses always start as editable Drafts with 80% pass mark for credential-enabled tracks.

## 2026-12-09 - Navigation, credential labels, and course amount
- Back navigation: a single `BackButton` control uses in-app history when the user arrived from another page in this app, and otherwise falls back to a stable route (`/courses` on the public site, `/admin` in the admin panel) instead of `history.back()`, which would leave the site or no-op on a fresh tab.
- Credential labels are always derived from `credentialTypeLabel()`/`normalizeCredentialType()`; binary `certificate`/`diploma` checks are treated as bugs so new tiers render and filter correctly everywhere.
- AI outline module count is capped at 10 (was 5); "Target module"/"Target lesson" dropdowns remain a live view of the draft and now explain how to add more.
- Course amount (`priceNGN`) is edited only in the admin Course Studio metadata step and persists through the existing course save path; no price/billing UI was added to public or learner pages.

## 2026-12-10 - Back navigation is scoped, never blind
- The `BackButton` no longer falls back to a hardcoded route. It renders only when the in-memory visit trail (`src/lib/navBack.ts`) holds a real previous page **inside the same scope**, so a freshly opened tab/direct URL shows no Back control instead of jumping somewhere arbitrary.
- Two scopes exist: `site` (public + learner account pages) and `admin` (`/admin/*`). Back never crosses the boundary — the admin panel can never eject the user onto the public homepage, and the site header can never navigate into the admin panel.
- The trail is keyed by React Router `location.key`: browser back/forward reuses keys and moves the cursor (no trail growth), while a Back click truncates the tail first so the control cannot bounce between the same two pages.
- Leaving the admin panel is always recoverable without a hard refresh: staff users get an explicit "Admin panel" link in the public site header/mobile menu and an "Admin" item in the account nav (gated by `isStaff(user.role)`).
- Rationale for not using `history.back()`: it can leave the site entirely or no-op on a fresh tab, and it has no notion of the admin/site boundary.


## 2026-12-10 - Signup email confirmation stays on, with a friendlier confirmation state
- Email confirmation remains **enabled and untouched** on `/signup`; no Supabase auth security settings, schema, RLS, or RPCs were changed. The confirmation-link flow itself is preserved.
- Domain-typo suggestions are advisory, never automatic: `suggestEmail()` proposes a fix (`gmial.com` -> `gmail.com`) and the user must either accept it or explicitly confirm the address with "Use this address anyway". Intentional custom domains are therefore never silently rewritten, and a likely typo blocks submit exactly once so the choice cannot be missed.
- Typo matching uses an exact common-typo table first, then a 1-2 edit-distance near-miss check restricted to known providers, so ordinary custom domains produce no false positives.
- The "Check your email" view is a dedicated component (`SignupConfirmation.tsx`) rather than inline JSX: it owns resend cooldown state (60s, matching the provider's own throttle, also engaged on rate-limit errors) and renders the provider cue â€” Gmail addresses get a tailored Promotions/Spam panel, everyone else gets a neutral inbox panel.
- Confirmation animations are plain CSS keyframes in `themes.css` and rely on the pre-existing global `prefers-reduced-motion: reduce` rules for accessibility, rather than adding per-component motion JS; a regression test asserts both the keyframes and the reduced-motion rule remain present.
- Live QA against staging confirmed the flow end to end (signup -> confirmation state -> server-side rate limit on rapid retry) and created two unconfirmed staging test signups as a disclosed side effect.


## 2026-12-10 - Keep the PWA service worker, but make it impossible to pin an old build
- The offline shell (PWA manifest + service worker) is kept: it is a deliberate feature for learners on flaky connections, and it costs nothing once the strategy is correct.
- The strategy is now **network-first for navigations**, cache-first only for content-hashed `/assets/*`, and stale-while-revalidate for everything else. Rationale: an SPA's freshness depends entirely on which `index.html` it gets; a cache-first navigation handler silently pins the whole UI (admin dashboard included) to the build that was current when the page was first cached, which is exactly the "Ctrl+F5 or see nothing new" failure users hit.
- The cache name (`cctsrc-shell-v2`) is treated as part of the contract: bump it whenever the strategy changes so `activate` purges shells written by earlier deployments. The original `cctsrc-shell-v1` never changed, which is why stale HTML survived indefinitely.
- Freshness is layered rather than trusted to one mechanism: the worker never caches `/sw.js`, registers with `updateViaCache: 'none'`, and Vercel serves `/sw.js` with `no-cache` â€” so a new deployment's worker is discovered and activated on an ordinary refresh, after which its network-first navigations serve the new build immediately.
- Regression protection executes the shipped `public/sw.js` source itself (read from disk, stubbed globals) instead of a re-implementation, so the test fails if the real worker ever drifts back to cache-first navigations.
- Corrected an earlier record: the previously documented "stale admin UI" incident was attributed to a browser-cached `index.html`; the persistent, deploy-after-deploy cause was this service worker, and the header note in `docs/PROGRESS.md` now says so.


## 2026-12-10 - Free/Paid course pricing (deliberate reversal of the no-commercial-surface policy)
- **Policy reversal (explicit product decision):** the earlier "no-commercial-surface" rule (cart/checkout/price filters/buy CTAs removed, recorded 2026-11-30 and repeated on 2026-12-09) is **deliberately reversed**. Price badges, a catalog Price filter (All/Free/Paid), a priced detail CTA, and a checkout handoff are now in-scope product surface. The old rule stands superseded for pricing; everything else in it (no cart spam, no upsell clutter) still applies.
- **Authoritative pricing model:** new columns `courses.is_paid boolean NOT NULL DEFAULT false`, `price_amount numeric(10,2) NOT NULL DEFAULT 0`, `currency text NOT NULL DEFAULT 'NGN'` (CHECK `NGN|USD`) plus `courses_pricing_check` (`free ⇒ 0`, `paid > 0`). `undefined`/missing fields mean **Free**, which is also the DB default for every pre-existing row - no data rewrite was needed and all legacy `price_ngn`-priced courses are now free until an admin marks them paid.
- **Legacy `price_ngn` demoted, not deleted:** it stays in sync on save only for NGN paid courses (`priceNGN = isPaid && currency==='NGN' ? amount : 0`) and is ignored for display and gating everywhere. USD paid courses deliberately write `price_ngn = 0`.
- **Enrollment RPCs read the new columns:** migration 021 swaps `enroll_free_course`'s `price_ngn <> 0` guard to `coalesce(is_paid,false)` and reprices `checkout_demo` from `price_amount`/`currency`. `checkout_demo` refuses USD courses because `orders`/`order_items` are NGN-denominated until server-side card checkout (Paystack/Stripe) is connected; NGN paid courses keep a working demo order that grants `source='purchase'`.
- **RLS unchanged and sufficient:** learners have no insert policy on `course_access` (`course_access_write` = `super_admin`/`finance` only), so the two SECURITY DEFINER RPCs remain the only learner-facing enrollment paths - a learner cannot self-grant a paid course. Verified against staging after 021: only `course_access_read` and `course_access_write` exist on `course_access`.
- **Checkout is a handoff, not a payment form:** new `/checkout/:slug` shows price + order summary and a "Paystack/Stripe - coming soon" seam with **no provider keys client-side** (secrets scan still passes); NGN demo orders work today, USD waits for Stripe. Free courses redirect to their detail page. Admins (`canManageMoney` = super_admin/finance) can grant/revoke individual learner access from the course list.
- **Single-course checkout only:** the dormant `CartDrawer`/`CheckoutModal` cart flow stays dead code and is not revived; enrollment is one course at a time.
