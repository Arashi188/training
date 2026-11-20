# Audit

## Phase 3 audit (2026-11-19)

### Pre-existing (reused, not rebuilt)
- Lesson reader route/UI existed at `src/features/reader/ReaderPage.tsx` with block rendering in `src/features/reader/blocks.tsx`, course/lesson navigation, progress/scroll/study-time tracking, inline quizzes, and static course content from `src/data/courses.ts`.
- Admin CMS overlay for short courses existed via `src/lib/admin/courseCms.ts` (`applyCourseEdit` / `catalogCourses`) and course editing in `src/pages/admin/AdminCoursesPage.tsx`.
- Supabase profile preferences storage existed (`profiles.preferences` jsonb) and was already used for consent/other portal state.

### Added for Phase 3 (read-aloud player with voice picker)
- **Speech library** (`src/lib/speech/`): `speakable.ts` + `speakable.test.ts` (markdown/HTML/code-block handling, scripture refs, unit codes, naira amounts, abbreviation expansion, pronunciation dictionary merge/overrides, sentence segmentation via `Intl.Segmenter` with fallback), `pronunciationDictionary.ts` (base Hebrew/Greek/Arabic/Yoruba terms + CCTSRC), `tts.ts` (`TextToSpeech` interface + `BrowserTTS` Web Speech API implementation, `voiceschanged`, one utterance per sentence, cancel/pause/resume), `voicePrefs.ts` (rate clamp 0.75–1.5, preferred voice ordering `en-NG/en-GB/en-ZA/en-US`, local persistence, profile-preference merge), `lessonSpeech.ts` (lesson block -> speakable items, quiz readout without revealing answers).
- **Reader integration**: `src/features/reader/ReadAloudPlayer.tsx` (play/pause/prev/next/restart, speed, grouped voice picker with preview, progress, compact sticky mini-player, quiz "Continue listening" gate, MediaSession/WakeLock best-effort, resume position per lesson in localStorage, graceful unsupported/no-voice states, "voice uses more data than reading" note) and rewired `ReaderPage.tsx` to build lesson speech plan, render player, persist voice prefs to local/profile preferences, handle `P`/`T` shortcuts (disabled while typing), "listen from here" click, sentence/block highlighting with auto-scroll (respecting recent manual scroll), and cancel speech on route/lesson change.
- **Block rendering** (`src/features/reader/blocks.tsx`): sentence span support for highlight/listen-from-here with fallback to block-level highlight when display segmentation does not match speakable segmentation (preserves original rendered text).
- **Per-course voice toggle**: `Course.voice_enabled` (types), admin course edit supports voice on/off (`AdminCoursesPage.tsx`), reader respects `course.voice_enabled` (via catalog overlay).
- **Pronunciation overrides (DB + admin)**: additive migration `supabase/migrations/006_voice_read_aloud.sql` adds `public.courses.voice_enabled` and `public.pronunciations` (term/phonetic/language/notes, unique lower(term), RLS public read + `super_admin`/`content_editor` write, updated_at/audit triggers). Admin API/hooks/store/local fallback + Settings UI editor added for CRUD of pronunciation overrides; reader fetches overrides and applies them in speakable normaliser.

### Staging verification (additive only)
- Migration `006_voice_read_aloud.sql` applied to staging `qhadntzjzzgnfwktcbpq` (Management API `database/query`) — `docs/qa/logs/apply-006.log` (`APPLY_OK`, exit 0).
- Verification query confirmed: `courses.voice_enabled` column present, `pronunciations` table present, 2 RLS policies, 2 non-internal triggers — `docs/qa/logs/verify-006-detail.log`.

### Automated gates (2026-11-19, hang-proof)
- `npx tsc --noEmit -p tsconfig.app.json` exit 0 — `docs/qa/logs/tsc-phase3.log`.
- `npm test` (vitest) **134/134 passed across 14 files** including `src/lib/speech/speakable.test.ts` — `docs/qa/logs/test-phase3.log`.
- `npm run build` exit 0 — `docs/qa/logs/build-phase3.log` (existing chunk-size/dynamic-import warnings only).

### Limitations / not verified by automation
- Real device/browser behavior not verified here: actual speech synthesis voices/output quality, `voiceschanged` timing across browsers, MediaSession lock-screen controls, Wake Lock, iOS/Android tap-to-start and screen-lock interruption, sentence highlight/auto-scroll feel, and "spoken correctly" quality for all scripture/unit/naira/pronunciation cases.
- Reader uses admin catalog overlay in browser; DB `courses.voice_enabled` column is added for schema parity/future server-backed use but static short-course catalog remains code-driven in this app path.
- No destructive operations performed; H6 safety hold remains.


## Admin short-courses content editor audit (2026-11-19)
- **Added:** `src/pages/admin/CourseContentEditor.tsx` (full-screen curriculum editor) integrated into `src/pages/admin/AdminCoursesPage.tsx` ("Content" action). Supports add/remove/reorder for chapters, lessons (`title`, `isPreview`), and blocks of all reader-supported types: `heading` (2/3), `paragraph`, `list` (bullet/numbered + items), `takeaway`, `note` (info/warning/tip, optional title), `code` (language/filename/code), `quiz` (single/multi/true-false, question/options/correctIds/explanation), `divider`. Includes normalization/validation before save.
- **Persistence/merge updates:** `src/lib/admin/courseCms.ts` now persists full authoritative course saves to `customCourses` and clears stale `courseEdits` for that id; `mergedBaseCourses`/`catalogCourses` prefer custom overrides over base static entries by id (enabling content edits to base courses without DB). `src/lib/admin/store.ts` already held `customCourses`.
- **Gates (hang-proof):** `tsc --noEmit -p tsconfig.app.json` exit 0 (`docs/qa/logs/tsc-course-editor.log`), `npm test` 134/134 passed (`docs/qa/logs/test-course-editor.log`), `npm run build` exit 0 (`docs/qa/logs/build-course-editor.log`; existing chunk/dynamic-import warnings only).
- **Notes/limitations:** Curriculum/content edits are stored client-side in the admin store overlay (not Supabase `courses/chapters/lessons` tables). Editing a static base course creates a stored full override copy (id/slug preserved). No automated UI QA/e2e performed; H6 safety hold unchanged; no Phase 4.
