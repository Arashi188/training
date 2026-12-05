-- 020: expand credential_type tiers (additive)
-- Allows self-paced interfaith study credential tracks:
-- certificate, diploma, bachelors_track, masters_track, phd_track.
-- No existing rows are modified.

alter table public.courses
  drop constraint if exists courses_credential_type_check;

alter table public.courses
  add constraint courses_credential_type_check
  check (credential_type in ('certificate', 'diploma', 'bachelors_track', 'masters_track', 'phd_track'));

comment on column public.courses.credential_type is
  'Self-paced interfaith study credential track. Not a formal accredited university degree.';
