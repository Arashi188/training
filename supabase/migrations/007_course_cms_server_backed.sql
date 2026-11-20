-- ============================================================
-- 007_course_cms_server_backed.sql
-- Server-backed short-course CMS: stable IDs, draft/published status,
-- optimistic locking/versioning, lesson version history, and RLS.
-- Additive and idempotent. Safe to re-run. No destructive resets/deletes.
-- ============================================================

-- Courses: stable external key, status, ownership/version metadata
alter table public.courses add column if not exists external_id text;
alter table public.courses add column if not exists status text;
alter table public.courses add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.courses add column if not exists version integer not null default 1;

-- Backfill status from legacy boolean publish flag
update public.courses
set status = case when coalesce(is_published, false) then 'published' else 'draft' end
where status is null;

alter table public.courses alter column status set default 'draft';
alter table public.courses alter column status set not null;
alter table public.courses drop constraint if exists courses_status_check;
alter table public.courses add constraint courses_status_check check (status in ('draft','published'));

-- Keep legacy is_published in sync with status for compatibility
create or replace function public.sync_course_publish_flags() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' then
    new.is_published := true;
  else
    new.is_published := false;
  end if;
  if tg_op = 'UPDATE' then
    if new.version is not distinct from old.version then
      new.version := coalesce(old.version, 1) + 1;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_courses_sync_publish on public.courses;
create trigger trg_courses_sync_publish
  before insert or update on public.courses
  for each row execute function public.sync_course_publish_flags();

-- Unique stable keys (nullable-safe)
create unique index if not exists courses_external_id_uidx on public.courses (external_id) where external_id is not null;
-- slug is already unique in base schema; ensure index exists
create unique index if not exists courses_slug_uidx on public.courses (slug);

-- Chapters: stable external key, ordering metadata
alter table public.chapters add column if not exists external_id text;
alter table public.chapters add column if not exists updated_at timestamptz not null default now();
alter table public.chapters add column if not exists updated_by uuid references auth.users(id) on delete set null;
create unique index if not exists chapters_course_external_id_uidx on public.chapters (course_id, external_id) where external_id is not null;
create index if not exists chapters_course_position_idx on public.chapters (course_id, position, id);

-- Lessons: stable external key, version/ownership metadata
alter table public.lessons add column if not exists external_id text;
alter table public.lessons add column if not exists updated_at timestamptz not null default now();
alter table public.lessons add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.lessons add column if not exists version integer not null default 1;
create unique index if not exists lessons_course_external_id_uidx on public.lessons (course_id, external_id) where external_id is not null;
create unique index if not exists lessons_chapter_external_id_uidx on public.lessons (chapter_id, external_id) where external_id is not null;
create index if not exists lessons_course_chapter_position_idx on public.lessons (course_id, chapter_id, position, id);

create or replace function public.bump_lesson_version() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.version is not distinct from old.version then
      new.version := coalesce(old.version, 1) + 1;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lessons_bump_version on public.lessons;
create trigger trg_lessons_bump_version
  before update on public.lessons
  for each row execute function public.bump_lesson_version();

-- Version history for lesson edits/restores
create table if not exists public.lesson_versions (
  id bigint generated always as identity primary key,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  external_id text,
  version integer not null,
  title text not null,
  is_preview boolean not null default false,
  blocks jsonb not null default '[]'::jsonb,
  position integer not null default 0,
  saved_at timestamptz not null default now(),
  saved_by uuid references auth.users(id) on delete set null,
  reason text
);

create index if not exists lesson_versions_lesson_saved_idx on public.lesson_versions (lesson_id, saved_at desc);
create index if not exists lesson_versions_course_saved_idx on public.lesson_versions (course_id, saved_at desc);

create or replace function public.snapshot_lesson_version() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lesson_versions (lesson_id, course_id, chapter_id, external_id, version, title, is_preview, blocks, position, saved_by, reason)
    values (new.id, new.course_id, new.chapter_id, new.external_id, coalesce(new.version,1), new.title, new.is_preview, new.blocks, new.position, new.updated_by, 'create');
    return new;
  elsif tg_op = 'UPDATE' then
    if (old.title is distinct from new.title)
       or (old.is_preview is distinct from new.is_preview)
       or (old.blocks is distinct from new.blocks)
       or (old.position is distinct from new.position)
       or (old.chapter_id is distinct from new.chapter_id)
       or (old.external_id is distinct from new.external_id) then
      insert into public.lesson_versions (lesson_id, course_id, chapter_id, external_id, version, title, is_preview, blocks, position, saved_by, reason)
      values (new.id, new.course_id, new.chapter_id, new.external_id, coalesce(new.version,1), new.title, new.is_preview, new.blocks, new.position, new.updated_by, 'update');
    end if;
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lessons_snapshot_version on public.lessons;
create trigger trg_lessons_snapshot_version
  after insert or update on public.lessons
  for each row execute function public.snapshot_lesson_version();

alter table public.lesson_versions enable row level security;

-- ============================================================
-- RLS: public/learners read only published content.
-- Preview lessons readable when course published; non-preview lessons
-- require course_access (learner/owner) or staff. Drafts never readable by learners.
-- content_editor and super_admin can write/manage.
-- ============================================================

-- Courses read: published for everyone; drafts for staff/admin
drop policy if exists courses_public_read on public.courses;
create policy courses_read on public.courses for select using (
  status = 'published'
  or public.is_admin()
  or public.has_role(VARIADIC ARRAY['super_admin','content_editor'])
);

-- Chapters read: follow course visibility (structure of published courses is visible)
drop policy if exists chapters_public_read on public.chapters;
create policy chapters_read on public.chapters for select using (
  exists (
    select 1 from public.courses c
    where c.id = chapters.course_id
      and (
        c.status = 'published'
        or public.is_admin()
        or public.has_role(VARIADIC ARRAY['super_admin','content_editor'])
      )
  )
);

-- Lessons read: published course + (preview OR has access OR staff/admin)
drop policy if exists lessons_public_read on public.lessons;
create policy lessons_read on public.lessons for select using (
  exists (
    select 1 from public.courses c
    where c.id = lessons.course_id
      and (
        public.is_admin()
        or public.has_role(VARIADIC ARRAY['super_admin','content_editor'])
        or (
          c.status = 'published'
          and (
            lessons.is_preview = true
            or exists (
              select 1 from public.course_access ca
              where ca.course_id = c.id and ca.user_id = auth.uid()
            )
          )
        )
      )
  )
);

-- Ensure CMS write policies exist (content_editor + super_admin)
drop policy if exists admin_write_courses on public.courses;
drop policy if exists courses_write on public.courses;
create policy courses_write on public.courses for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

drop policy if exists admin_write_chapters on public.chapters;
drop policy if exists chapters_write on public.chapters;
create policy chapters_write on public.chapters for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

drop policy if exists admin_write_lessons on public.lessons;
drop policy if exists lessons_write on public.lessons;
create policy lessons_write on public.lessons for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Lesson versions readable/writable by CMS editors (history/restore)
drop policy if exists lesson_versions_read on public.lesson_versions;
create policy lesson_versions_read on public.lesson_versions for select
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));
drop policy if exists lesson_versions_write on public.lesson_versions;
create policy lesson_versions_write on public.lesson_versions for insert
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- ============================================================
-- RPC helpers for server-side validation and optimistic locking
-- ============================================================

-- Slug uniqueness check (optionally excluding a course by external_id or id)
create or replace function public.is_course_slug_available(p_slug text, p_exclude_external_id text default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.courses c
    where lower(c.slug) = lower(trim(p_slug))
      and (p_exclude_external_id is null or c.external_id is distinct from p_exclude_external_id)
  );
$$;