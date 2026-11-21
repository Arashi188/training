-- ============================================================
-- 008_course_archive_soft_delete.sql
-- Archive/restore semantics for short-course CMS, preserve lesson version
-- history on deletes, and tighten permanent-delete permissions.
-- Additive and idempotent. Safe to re-run. No destructive data resets.
-- ============================================================

-- Allow archived status
alter table public.courses drop constraint if exists courses_status_check;
alter table public.courses add constraint courses_status_check check (status in ('draft','published','archived'));

-- Track whether a course was ever published (permanent delete allowed only when never published)
alter table public.courses add column if not exists ever_published boolean not null default false;

update public.courses
set ever_published = true
where (status = 'published' or is_published = true) and coalesce(ever_published, false) = false;

-- Keep publish flags/version in sync; archived is not public/published
create or replace function public.sync_course_publish_flags() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' then
    new.is_published := true;
    new.ever_published := true;
  elsif new.status = 'archived' then
    new.is_published := false;
    -- preserve ever_published history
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

-- Preserve lesson version history permanently: remove cascades that delete history
-- and allow version rows to outlive deleted lessons/chapters/courses.
alter table public.lesson_versions alter column lesson_id drop not null;
alter table public.lesson_versions alter column course_id drop not null;
alter table public.lesson_versions alter column chapter_id drop not null;

alter table public.lesson_versions drop constraint if exists lesson_versions_lesson_id_fkey;
alter table public.lesson_versions add constraint lesson_versions_lesson_id_fkey
  foreign key (lesson_id) references public.lessons(id) on delete set null;

alter table public.lesson_versions drop constraint if exists lesson_versions_course_id_fkey;
alter table public.lesson_versions add constraint lesson_versions_course_id_fkey
  foreign key (course_id) references public.courses(id) on delete set null;

alter table public.lesson_versions drop constraint if exists lesson_versions_chapter_id_fkey;
alter table public.lesson_versions add constraint lesson_versions_chapter_id_fkey
  foreign key (chapter_id) references public.chapters(id) on delete set null;

-- Snapshot trigger/function: tolerate nullable FKs in history table (values come from lesson row)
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

-- RLS: public/learners never see archived; editors/admins can (for restore)
drop policy if exists courses_read on public.courses;
create policy courses_read on public.courses for select using (
  status = 'published'
  or public.is_admin()
  or public.has_role(VARIADIC ARRAY['super_admin','content_editor'])
);

-- tighten course write policies:
-- editors/super_admin can insert and update (archive/restore/edit), but delete is restricted
drop policy if exists courses_write on public.courses;
drop policy if exists courses_insert on public.courses;
drop policy if exists courses_update on public.courses;
drop policy if exists courses_delete on public.courses;

create policy courses_insert on public.courses for insert
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

create policy courses_update on public.courses for update
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Permanent deletion only for super_admin on archived, never-published courses
create policy courses_delete on public.courses for delete
  using (
    public.has_role(VARIADIC ARRAY['super_admin'])
    and status = 'archived'
    and coalesce(ever_published, false) = false
  );

-- Lesson versions: keep readable to CMS editors; inserts allowed to CMS editors (trigger runs as definer)
drop policy if exists lesson_versions_read on public.lesson_versions;
create policy lesson_versions_read on public.lesson_versions for select
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

drop policy if exists lesson_versions_write on public.lesson_versions;
create policy lesson_versions_write on public.lesson_versions for insert
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- No update/delete policy on lesson_versions: history is immutable/kept permanently.
