-- Phase 8A: public storage bucket for sanitised lesson diagram images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-diagrams', 'course-diagrams', true, 2097152,
  array['image/png','image/jpeg','image/webp','image/svg+xml']::text[]
)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists course_diagrams_public_read on storage.objects;
create policy course_diagrams_public_read on storage.objects for select using (bucket_id = 'course-diagrams');

drop policy if exists course_diagrams_editor_write on storage.objects;
create policy course_diagrams_editor_write on storage.objects for all
  using (bucket_id = 'course-diagrams' and public.has_role(VARIADIC ARRAY['content_editor','super_admin']))
  with check (bucket_id = 'course-diagrams' and public.has_role(VARIADIC ARRAY['content_editor','super_admin']));
