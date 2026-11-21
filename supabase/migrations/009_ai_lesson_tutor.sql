-- ============================================================
-- 009_ai_lesson_tutor.sql
-- Phase 4A: AI lesson tutor backend (multi-provider failover).
-- Additive and idempotent. Staging only intent; safe to re-run.
-- ============================================================

-- ---------- LLM provider registry (admin-only) ----------
create table if not exists public.llm_providers (
  id text primary key,
  label text not null,
  adapter text not null, -- openai-compatible | gemini | anthropic | mock
  base_url text,
  model text not null,
  secret_name text, -- name of Supabase secret holding API key (never the key)
  enabled boolean not null default false,
  approved_at timestamptz,
  priority_text integer not null default 100,
  priority_voice integer not null default 100,
  rpm_limit integer, -- requests per minute (soft/configured)
  rpd_limit integer, -- requests per day
  tpm_limit integer, -- tokens per minute
  max_context_tokens integer not null default 8192,
  trains_on_data boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.llm_provider_state (
  provider_id text primary key references public.llm_providers(id) on delete cascade,
  cooldown_until timestamptz,
  minute_window_start timestamptz,
  minute_count integer not null default 0,
  day_window_start date,
  day_count integer not null default 0,
  minute_token_count integer not null default 0,
  last_error text,
  last_success_at timestamptz,
  consecutive_failures integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Seed default providers (unapproved, mostly disabled/mocked until keys + eval)
insert into public.llm_providers (id,label,adapter,base_url,model,secret_name,enabled,approved_at,priority_text,priority_voice,rpm_limit,rpd_limit,tpm_limit,max_context_tokens,trains_on_data,notes)
values
  ('mock','Mock (dev/fallback)','mock',null,'mock',null,true,now(),999,999,null,null,null,8192,false,'Deterministic mock provider for development/fallback when no real keys are available.'),
  ('gemini','Google AI Studio (Gemini)','gemini','https://generativelanguage.googleapis.com','gemini-1.5-flash','GEMINI_API_KEY',false,null,10,20,15,1500,250000,1048576,false,'Configure per current Google AI Studio docs. Requires GEMINI_API_KEY secret and eval approval.'),
  ('groq','Groq (OpenAI-compatible)','openai-compatible','https://api.groq.com/openai/v1','llama-3.1-8b-instant','GROQ_API_KEY',false,null,20,10,30,14400,6000,8192,false,'Configure per current Groq docs. Requires GROQ_API_KEY secret and eval approval.'),
  ('nvidia','NVIDIA Build (OpenAI-compatible)','openai-compatible','https://integrate.api.nvidia.com/v1','meta/llama-3.1-8b-instruct','NVIDIA_API_KEY',false,null,30,30,40,null,null,8192,false,'Configure per current NVIDIA Build docs. Requires NVIDIA_API_KEY secret and eval approval.'),
  ('github-models','GitHub Models (OpenAI-compatible)','openai-compatible','https://models.inference.ai.azure.com','gpt-4o-mini','GITHUB_MODELS_TOKEN',false,null,40,40,15,150,null,8192,false,'Configure per current GitHub Models docs. Requires GITHUB_MODELS_TOKEN secret and eval approval.'),
  ('openrouter','OpenRouter (OpenAI-compatible)','openai-compatible','https://openrouter.ai/api/v1','meta-llama/llama-3.1-8b-instruct:free','OPENROUTER_API_KEY',false,null,50,50,20,200,null,8192,false,'Configure per current OpenRouter docs/model availability. Requires OPENROUTER_API_KEY secret and eval approval.'),
  ('anthropic','Anthropic (optional)','anthropic','https://api.anthropic.com','claude-3-5-haiku-latest','ANTHROPIC_API_KEY',false,null,60,60,50,null,null,200000,false,'Optional. Configure per current Anthropic docs. Requires ANTHROPIC_API_KEY secret and eval approval.')
on conflict (id) do update set
  label = excluded.label,
  adapter = excluded.adapter,
  base_url = excluded.base_url,
  model = excluded.model,
  secret_name = excluded.secret_name,
  priority_text = excluded.priority_text,
  priority_voice = excluded.priority_voice,
  rpm_limit = excluded.rpm_limit,
  rpd_limit = excluded.rpd_limit,
  tpm_limit = excluded.tpm_limit,
  max_context_tokens = excluded.max_context_tokens,
  trains_on_data = excluded.trains_on_data,
  notes = excluded.notes,
  updated_at = now();

insert into public.llm_provider_state (provider_id)
select id from public.llm_providers
on conflict (provider_id) do nothing;

-- AI site settings in existing site_settings KV table
insert into public.site_settings (key, value) values
  ('ai_enabled', 'true'::jsonb),
  ('ai_allow_training_providers', 'false'::jsonb),
  ('ai_daily_message_cap', '40'::jsonb),
  ('ai_daily_token_cap', '20000'::jsonb),
  ('ai_answer_cache_enabled', 'false'::jsonb)
on conflict (key) do nothing;

-- ---------- Conversations, messages, usage, feedback (learners see own only) ----------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null, -- external lesson id from course CMS
  course_id text, -- external course id for convenience/auditing
  persona text not null default 'calm_teacher',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists ai_conversations_user_updated_idx on public.ai_conversations (user_id, updated_at desc);
create index if not exists ai_conversations_user_lesson_idx on public.ai_conversations (user_id, lesson_id);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  mode text not null default 'text' check (mode in ('text','voice')),
  focus text,
  provider_id text,
  model text,
  failover_count integer not null default 0,
  latency_ms integer,
  prompt_tokens integer,
  completion_tokens integer,
  created_at timestamptz not null default now(),
  purged_at timestamptz
);

create index if not exists ai_messages_conversation_created_idx on public.ai_messages (conversation_id, created_at asc);
create index if not exists ai_messages_user_created_idx on public.ai_messages (user_id, created_at desc);

create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  message_id uuid references public.ai_messages(id) on delete set null,
  provider_id text,
  model text,
  latency_ms integer,
  prompt_tokens integer,
  completion_tokens integer,
  failover_count integer not null default 0,
  success boolean not null default false,
  error_kind text,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_created_idx on public.ai_usage (created_at desc);
create index if not exists ai_usage_user_created_idx on public.ai_usage (user_id, created_at desc);
create index if not exists ai_usage_provider_created_idx on public.ai_usage (provider_id, created_at desc);

create table if not exists public.ai_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  message_id uuid references public.ai_messages(id) on delete set null,
  thumbs text check (thumbs in ('up','down')),
  share_with_college boolean not null default false,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists ai_feedback_created_idx on public.ai_feedback (created_at desc);

-- Optional answer cache (behind site setting)
create table if not exists public.ai_answer_cache (
  cache_key text primary key,
  lesson_id text not null,
  question_norm text not null,
  answer text not null,
  provider_id text,
  model text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists ai_answer_cache_lesson_idx on public.ai_answer_cache (lesson_id);

-- ---------- RLS ----------
alter table public.llm_providers enable row level security;
alter table public.llm_provider_state enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage enable row level security;
alter table public.ai_feedback enable row level security;
alter table public.ai_answer_cache enable row level security;

-- Provider registry/state: admin-only (super_admin). No learner access.
drop policy if exists llm_providers_admin on public.llm_providers;
create policy llm_providers_admin on public.llm_providers for all
  using (public.has_role(VARIADIC ARRAY['super_admin']))
  with check (public.has_role(VARIADIC ARRAY['super_admin']));

drop policy if exists llm_provider_state_admin on public.llm_provider_state;
create policy llm_provider_state_admin on public.llm_provider_state for all
  using (public.has_role(VARIADIC ARRAY['super_admin']))
  with check (public.has_role(VARIADIC ARRAY['super_admin']));

-- Conversations/messages/feedback: learners see/manage only their own rows. Admins cannot read conversation text.
drop policy if exists ai_conversations_owner_select on public.ai_conversations;
create policy ai_conversations_owner_select on public.ai_conversations for select
  using (auth.uid() = user_id and deleted_at is null);
drop policy if exists ai_conversations_owner_insert on public.ai_conversations;
create policy ai_conversations_owner_insert on public.ai_conversations for insert
  with check (auth.uid() = user_id);
drop policy if exists ai_conversations_owner_update on public.ai_conversations;
create policy ai_conversations_owner_update on public.ai_conversations for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists ai_conversations_owner_delete on public.ai_conversations;
create policy ai_conversations_owner_delete on public.ai_conversations for delete
  using (auth.uid() = user_id);

drop policy if exists ai_messages_owner_select on public.ai_messages;
create policy ai_messages_owner_select on public.ai_messages for select
  using (auth.uid() = user_id);
drop policy if exists ai_messages_owner_insert on public.ai_messages;
create policy ai_messages_owner_insert on public.ai_messages for insert
  with check (auth.uid() = user_id);
drop policy if exists ai_messages_owner_delete on public.ai_messages;
create policy ai_messages_owner_delete on public.ai_messages for delete
  using (auth.uid() = user_id);

drop policy if exists ai_feedback_owner_select on public.ai_feedback;
create policy ai_feedback_owner_select on public.ai_feedback for select
  using (auth.uid() = user_id);
drop policy if exists ai_feedback_owner_insert on public.ai_feedback;
create policy ai_feedback_owner_insert on public.ai_feedback for insert
  with check (auth.uid() = user_id);

-- Usage: super_admin can read aggregates/rows for admin reporting; learners cannot read provider details.
drop policy if exists ai_usage_admin_select on public.ai_usage;
create policy ai_usage_admin_select on public.ai_usage for select
  using (public.has_role(VARIADIC ARRAY['super_admin']));
-- inserts/updates to usage/state/conversations/messages by edge functions should use service role (bypasses RLS).

-- Answer cache: service role manages; no direct client access
drop policy if exists ai_answer_cache_admin_select on public.ai_answer_cache;
create policy ai_answer_cache_admin_select on public.ai_answer_cache for select
  using (public.has_role(VARIADIC ARRAY['super_admin']));

-- ---------- Helper RPCs (service role / edge function use) ----------
-- Atomic-ish cooldown/state updates and quota counters. Keep simple and safe.
create or replace function public.llm_provider_record_success(p_provider_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.llm_provider_state
  set last_success_at = now(), consecutive_failures = 0, cooldown_until = null, last_error = null, updated_at = now()
  where provider_id = p_provider_id;
end; $$;

create or replace function public.llm_provider_record_failure(p_provider_id text, p_error text, p_cooldown_until timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.llm_provider_state
  set consecutive_failures = consecutive_failures + 1,
      last_error = left(coalesce(p_error,''), 500),
      cooldown_until = p_cooldown_until,
      updated_at = now()
  where provider_id = p_provider_id;
end; $$;

create or replace function public.llm_provider_bump_usage(p_provider_id text, p_tokens integer default 0)
returns void language plpgsql security definer set search_path = public as $$
declare
  now_ts timestamptz := now();
  day_start date := (now() at time zone 'utc')::date;
  min_start timestamptz := date_trunc('minute', now_ts);
begin
  update public.llm_provider_state s
  set
    minute_window_start = case when s.minute_window_start is null or s.minute_window_start < min_start then min_start else s.minute_window_start end,
    minute_count = case when s.minute_window_start is null or s.minute_window_start < min_start then 1 else s.minute_count + 1 end,
    minute_token_count = case when s.minute_window_start is null or s.minute_window_start < min_start then greatest(0, coalesce(p_tokens,0)) else s.minute_token_count + greatest(0, coalesce(p_tokens,0)) end,
    day_window_start = case when s.day_window_start is null or s.day_window_start < day_start then day_start else s.day_window_start end,
    day_count = case when s.day_window_start is null or s.day_window_start < day_start then 1 else s.day_count + 1 end,
    updated_at = now_ts
  where provider_id = p_provider_id;
end; $$;

-- Purge old AI message text (retention ~30 days). Can be run by scheduled job/admin tooling.
create or replace function public.purge_old_ai_message_text(p_days integer default 30)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  with upd as (
    update public.ai_messages
    set content = '[purged]', purged_at = now()
    where purged_at is null and created_at < now() - make_interval(days => greatest(1, p_days))
    returning 1
  ) select count(*) into n from upd;
  return n;
end; $$;

-- Daily per-user message count helper (for caps)
create or replace function public.ai_user_message_count_today(p_user_id uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::int from public.ai_messages
  where user_id = p_user_id and role = 'user' and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';
$$;
