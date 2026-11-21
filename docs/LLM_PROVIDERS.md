# LLM Providers (Phase 4A – AI Lesson Tutor)

This document covers the lesson tutor's multi-provider failover backend (staging). Admin AI UI/pages are **not** part of Phase 4A.

## Architecture (implemented)
- **Edge Function:** `supabase/functions/lesson-tutor/index.ts` (Deno). Verifies JWT, loads lesson text from DB on the server (never trusts client lesson text), enforces access (`course_access`, free courses, preview lessons on published courses), caps input/history, streams SSE in a provider-neutral format, restricts CORS to configured site origin, returns friendly errors only.
- **Prompt:** `supabase/functions/_shared/prompt.ts` builds system prompt with lesson content in a delimited data block, interfaith/safety/voice rules, and personas (`calm_teacher`, `study_buddy`, `scholar`).
- **Adapters:** `supabase/functions/_shared/llm/` (`types.ts`, `factory.ts`, `mock.ts`, `openai-compatible.ts`, `gemini.ts`, `anthropic.ts`). Provider config (base URL/model/secret name) lives in DB; keys live only in Supabase secrets.
- **Router:** `supabase/functions/_shared/router.ts` selects enabled+approved providers allowed by training policy, skips cooldown/over-limit candidates, prefers by `priority_voice`/`priority_text`, fails over transparently before first token on capacity/quota/5xx/timeout/network errors, applies cooldowns, handles mid-stream failure without silent switch, normalizes voice output, logs usage/state.
- **Registry/state tables:** `llm_providers`, `llm_provider_state` (admin-only RLS). **AI tables:** `ai_conversations`, `ai_messages`, `ai_usage`, `ai_feedback`, `ai_answer_cache` (learners own rows only where applicable; admins cannot read conversation text). Helpers/RPCs: usage/cooldown/success/failure counters, retention purge, daily cap helper. Migration: `supabase/migrations/009_ai_lesson_tutor.sql` (applied to staging additively).

## Adding a provider (OpenAI-compatible)
No code change required for OpenAI-compatible providers:
1. Insert/update a row in `public.llm_providers` with `adapter='openai-compatible'`, correct `base_url`, `model`, `secret_name`, priorities/limits, `trains_on_data`, and `enabled=false`, `approved_at=null`.
2. Add the API key as a **Supabase secret** whose name matches `secret_name` (e.g. via Supabase CLI/Management API). Never store keys in DB, `src/`, or `dist/`.
3. Run `scripts/tutor-eval.ts` against the provider and save the report to `docs/qa/tutor-eval-<provider>.md`.
4. A human reviews the report and sets `approved_at` (and enables the provider) when satisfied. **Unapproved providers must not be enabled.**

For Gemini/Anthropic/native adapters, configuration is also DB/secret-driven but adapter behavior is code-defined; verify current provider docs for base URLs, auth headers, and model names before enabling.

## Data-use / safety notes
- **Keys:** only in Supabase secrets (edge runtime env). DB stores only secret names.
- **PII to providers:** never send learner names/emails/IDs; send only lesson text and conversation messages.
- **Training providers:** `site_settings.ai_allow_training_providers` defaults to `false`. Keep it `false` for launch unless explicitly accepted; providers with `trains_on_data=true` are excluded when off.
- **Free tiers:** suitable for pilots only; terms and data-use policies may change and some free tiers may use inputs to improve provider products. Re-check provider terms before enabling for real learners.
- **Conversation privacy:** learners can manage their own conversations/messages (per RLS/app flows). Admins cannot read conversation text except content explicitly shared via feedback flow (Phase 4B UI). Message text retention/purge helper provided (`purge_old_ai_message_text`, default 30 days).
- **No approved_at set by automation:** eval reports are generated for human review; approval is a human action.

## Current staging status (2026-11-20)
- Migration `009_ai_lesson_tutor.sql` applied additively to staging (`docs/qa/logs/apply-009.log`).
- Edge function `lesson-tutor` deployed to staging (`docs/qa/logs/deploy-lesson-tutor.log`).
- **Provider API keys present in `.env.agent`:** none of `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `GITHUB_MODELS_TOKEN`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`.
- **Result:** no real-provider secrets set; mock provider available as fallback slot. Real providers remain unapproved/disabled pending keys, eval reports, and human approval. See `docs/HUMAN_ACTIONS.md` for missing key names.

## Privacy policy text (draft to include when AI is enabled)
> When you use the AI lesson tutor, your question and relevant lesson text are sent to the configured AI service(s) to generate a response. We do not send your name, email address, or student ID to AI providers. Conversation text may be retained for up to 30 days to provide continuity and improve reliability, and you can delete your tutor conversations. AI providers and their data-use terms are listed in our provider documentation; some free-tier services may use inputs to improve their products, so we restrict such providers by policy for launch.

(College should review/finalize legal text.)
