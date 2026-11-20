-- ============================================================
-- 006_voice_read_aloud.sql
-- Phase 3: read-aloud player support (pronunciations + per-course voice flag).
-- Additive and idempotent. Safe to re-run.
-- ============================================================

-- Per-course voice toggle (default enabled; admin can disable).
alter table public.courses
  add column if not exists voice_enabled boolean not null default true;

-- Admin-editable pronunciation overrides (term -> phonetic respelling).
-- Reader applies base dictionary first, then these overrides.
create table if not exists public.pronunciations (
  id uuid primary key default gen_random_uuid(),
  term text not null,
  phonetic text not null,
  language text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

-- Case-insensitive uniqueness on term for stable overrides.
create unique index if not exists pronunciations_term_lower_uidx
  on public.pronunciations (lower(term));

drop trigger if exists trg_pronunciations_updated on public.pronunciations;
create trigger trg_pronunciations_updated
  before update on public.pronunciations
  for each row execute function public.set_updated_at();

alter table public.pronunciations enable row level security;

-- Pronunciations are needed by the reader/voice pipeline for all visitors.
drop policy if exists pronunciations_read on public.pronunciations;
create policy pronunciations_read on public.pronunciations
  for select using (true);

-- Managed by content editors and super admins (same content-management roles as courses/news).
drop policy if exists pronunciations_write on public.pronunciations;
create policy pronunciations_write on public.pronunciations
  for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Audit pronunciation changes.
drop trigger if exists trg_audit_pronunciations on public.pronunciations;
create trigger trg_audit_pronunciations
  after insert or update or delete on public.pronunciations
  for each row execute function public.log_audit();
