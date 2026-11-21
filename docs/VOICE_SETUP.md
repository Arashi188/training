# Voice & Tutor Setup (Phase 4A backend notes)

Phase 4A implements the **text lesson tutor backend** (edge function, provider routing/failover, registry, quotas/logging tables). Tutor UI, admin AI pages, and voice conversation are **Phase 4B/5** (not implemented here).

## Secrets & configuration
- **Supabase Edge Function runtime (staging):** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase platform; function also reads `SITE_ORIGIN`/`APP_ORIGIN` for CORS allow-listing.
- **Provider API keys (Supabase secrets, never in repo/client):** `GEMINI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `GITHUB_MODELS_TOKEN`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` (as applicable). Set via Supabase CLI/Management API from `.env.agent` values without printing them.
- **DB registry:** `public.llm_providers` stores adapter/base URL/model/`secret_name`/limits/priorities/`trains_on_data`/`approved_at`/enabled; `public.llm_provider_state` tracks cooldowns/counters/errors. `site_settings` keys: `ai_enabled`, `ai_allow_training_providers` (default `false`), `ai_daily_message_cap`, `ai_daily_token_cap`, `ai_answer_cache_enabled`.

## Deploying the edge function (staging)
Example (with `SUPABASE_ACCESS_TOKEN` set in environment, ref not printed in logs here):
- `npx supabase functions deploy lesson-tutor --project-ref <staging_ref> --yes`
- Ensure CORS origin env (`SITE_ORIGIN`) matches the staging app origin.

Deployment evidence (this session): `docs/qa/logs/deploy-lesson-tutor.log` (exit 0) for staging project ref in `.env.agent`.

## Quotas & safety
- Input validation: message max 500 chars, history max 10 turns (client) and server-side continuity capped; server loads lesson text from DB and enforces access.
- Router: first-token timeout (5s voice / 10s text), transparent failover before first token on capacity/quota/5xx/network/timeout; cooldowns (Retry-After or backoff 1m/5m/30m/day for quota exhaustion); non-capacity errors do not cool down provider; mid-stream failures end cleanly with retryable error (no silent switch).
- Per-user daily message cap via `ai_daily_message_cap` / `ai_user_message_count_today` RPC; global/provider limits tracked in state (soft/configurable).
- Friendly errors only; no provider names/keys/raw errors to learners.

## Cost estimate (rough, per 100 learners)
Highly dependent on provider choice, model, and usage. Illustrative pilot assumptions (text mode, ~700 max tokens/answer, ~20 messages/learner/day average burst lower in practice): ~1.4M tokens/day max theoretical if fully utilized, but caps and failover to free/mock tiers reduce cost. With free-tier providers (Gemini/Groq/NVIDIA/GitHub Models/OpenRouter free where available) direct token cost can be $0 within quota; overage/fallback to paid models can range roughly $1–$20+ per 100 active learners/day depending on model pricing. **Re-estimate with approved providers, actual caps, and current pricing before launch.**

## Voice conversation (Phase 5 preview)
Voice mode responses are normalized server-side (no markdown/lists/emojis, short spoken length). Client-side STT/TTS, mic UI, barge-in, and spoken streaming belong to Phase 5 (not implemented in Phase 4A).
