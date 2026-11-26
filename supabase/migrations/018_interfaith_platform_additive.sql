-- 018: interfaith platform additive schema
-- Adds courses.credential_type, sets certificate_pass_mark default to 80 for new rows,
-- and creates saved_courses with strict learner-only RLS.
-- Additive only. No existing rows are modified.

-- 1. Course credential type ------------------------------------------------
alter table public.courses
  add column if not exists credential_type text not null default 'certificate'
  check (credential_type in ('certificate', 'diploma'));

-- Keep existing rows untouched; new rows/cert-enabled flows default to 80.
alter table public.courses alter column certificate_pass_mark set default 80;

-- 2. Saved / bookmarked courses -------------------------------------------
create table if not exists public.saved_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create index if not exists saved_courses_user_idx on public.saved_courses(user_id, created_at desc);
create index if not exists saved_courses_course_idx on public.saved_courses(course_id);

alter table public.saved_courses enable row level security;

-- Learner-only: users can only see and manage their own saved courses.
drop policy if exists saved_courses_select_own on public.saved_courses;
create policy saved_courses_select_own on public.saved_courses for select
  using (auth.uid() = user_id);

drop policy if exists saved_courses_insert_own on public.saved_courses;
create policy saved_courses_insert_own on public.saved_courses for insert
  with check (auth.uid() = user_id);

drop policy if exists saved_courses_delete_own on public.saved_courses;
create policy saved_courses_delete_own on public.saved_courses for delete
  using (auth.uid() = user_id);

-- No update policy: rows are immutable bookmarks (delete+insert if needed).
-- No staff read policy: bookmarks are private to the learner.
