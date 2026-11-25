-- Phase 8A: course metadata for the syllabus drawer + learner-private reflection notes.
-- Additive only. H6-flagged records are never touched.

-- 1. Course metadata -------------------------------------------------------
alter table public.courses add column if not exists objectives jsonb not null default '[]'::jsonb;
alter table public.courses add column if not exists prerequisites jsonb not null default '[]'::jsonb;
alter table public.courses add column if not exists estimated_hours numeric not null default 0;
alter table public.courses add column if not exists certificate_enabled boolean not null default true;

-- Sensible defaults for existing courses (idempotent, only where still empty/zero).
update public.courses
   set objectives = coalesce(nullif(objectives, '[]'::jsonb), to_jsonb(array[
        'Read the chapter texts carefully and note key ideas.',
        'Complete each end-of-chapter knowledge check.',
        'Reflect on how the material applies in your context.'])::jsonb)
 where jsonb_array_length(coalesce(objectives, '[]'::jsonb)) = 0;

update public.courses
   set prerequisites = coalesce(nullif(prerequisites, '[]'::jsonb), to_jsonb(array['Basic literacy and access to a web browser.'])::jsonb)
 where jsonb_array_length(coalesce(prerequisites, '[]'::jsonb)) = 0;

update public.courses
   set estimated_hours = 1
 where coalesce(estimated_hours, 0) = 0;

-- 2. Reflection notes ------------------------------------------------------
create table if not exists public.reflection_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  chapter_id text not null,
  lesson_id text,
  body text not null check (char_length(body) <= 5000),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, chapter_id)
);

create index if not exists reflection_notes_course_idx on public.reflection_notes(course_id);
create index if not exists reflection_notes_user_idx on public.reflection_notes(user_id);

drop trigger if exists trg_reflection_notes_updated on public.reflection_notes;
create trigger trg_reflection_notes_updated before update on public.reflection_notes
  for each row execute function public.set_updated_at();

alter table public.reflection_notes enable row level security;

-- Learners own their notes completely.
drop policy if exists reflection_notes_learner_select on public.reflection_notes;
create policy reflection_notes_learner_select on public.reflection_notes for select
  using (auth.uid() = user_id);
drop policy if exists reflection_notes_learner_insert on public.reflection_notes;
create policy reflection_notes_learner_insert on public.reflection_notes for insert
  with check (auth.uid() = user_id and shared = false);
drop policy if exists reflection_notes_learner_update on public.reflection_notes;
create policy reflection_notes_learner_update on public.reflection_notes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists reflection_notes_learner_delete on public.reflection_notes;
create policy reflection_notes_learner_delete on public.reflection_notes for delete
  using (auth.uid() = user_id);

-- Instructors may read only notes the learner explicitly shared.
drop policy if exists reflection_notes_staff_shared_select on public.reflection_notes;
create policy reflection_notes_staff_shared_select on public.reflection_notes for select
  using (shared = true and public.has_role(VARIADIC ARRAY['lecturer','registrar','super_admin']));

-- Aggregate counts for staff: no note text is exposed unless shared.
create or replace function public.reflection_note_stats(p_course_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(VARIADIC ARRAY['lecturer','registrar','super_admin']) then
    raise exception 'not authorized';
  end if;
  return jsonb_build_object(
    'total', (select count(*) from public.reflection_notes where course_id = p_course_id),
    'shared', (select count(*) from public.reflection_notes where course_id = p_course_id and shared = true),
    'learners', (select count(distinct user_id) from public.reflection_notes where course_id = p_course_id)
  );
end $$;
revoke all on function public.reflection_note_stats(uuid) from public;
grant execute on function public.reflection_note_stats(uuid) to authenticated;
