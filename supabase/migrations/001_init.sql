-- CCTSRC Phase 4 - Supabase setup (idempotent where practical)
-- Paste into Supabase SQL Editor. Review before running in production.
-- Requires: pgcrypto extension (usually enabled). Storage bucket created via Dashboard/SQL as noted.

create extension if not exists pgcrypto;

-- Enums
do $$ begin create type public.user_role as enum ('student','admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.programme_level as enum ('certificate','diploma','bachelor','master','phd','professional'); exception when duplicate_object then null; end $$;
do $$ begin create type public.grade_status as enum ('draft','published'); exception when duplicate_object then null; end $$;
do $$ begin create type public.attendance_status as enum ('present','absent','excused'); exception when duplicate_object then null; end $$;
do $$ begin create type public.slot_mode as enum ('online','campus'); exception when duplicate_object then null; end $$;
do $$ begin create type public.announcement_audience as enum ('all','programme','level'); exception when duplicate_object then null; end $$;
do $$ begin create type public.application_status as enum ('received','under_review','documents_needed','admitted','not_admitted'); exception when duplicate_object then null; end $$;
do $$ begin create type public.message_type as enum ('contact','partner','newsletter'); exception when duplicate_object then null; end $$;
do $$ begin create type public.message_status as enum ('new','read','replied'); exception when duplicate_object then null; end $$;
do $$ begin create type public.access_source as enum ('free_enroll','purchase','admin_grant'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_status as enum ('demo','paid','refunded'); exception when duplicate_object then null; end $$;

-- Utility: updated_at trigger
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role public.user_role not null default 'student',
  student_id text unique,
  programme_id uuid,
  level text,
  avatar_color text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists profiles_role_idx on public.profiles(role);
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, avatar_color)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), '#0b2a4a')
  on conflict (id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Prevent privilege escalation on sensitive columns
create or replace function public.prevent_profile_privilege_escalation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  is_admin_user boolean;
begin
  if tg_op = 'UPDATE' then
    select exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin') into is_admin_user;
    if not coalesce(is_admin_user,false) then
      if new.role is distinct from old.role or new.student_id is distinct from old.student_id or new.programme_id is distinct from old.programme_id then
        raise exception 'Not allowed to change role, student_id, or programme_id';
      end if;
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists trg_profiles_no_escalation on public.profiles;
create trigger trg_profiles_no_escalation before update on public.profiles for each row execute function public.prevent_profile_privilege_escalation();

-- is_admin helper
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Programmes / academics
create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  level public.programme_level not null,
  semesters int,
  mode text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_programmes_updated on public.programmes;
create trigger trg_programmes_updated before update on public.programmes for each row execute function public.set_updated_at();

create table if not exists public.academic_sessions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  semester int not null check (semester in (1,2)),
  start_date date,
  end_date date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_sessions_updated on public.academic_sessions;
create trigger trg_sessions_updated before update on public.academic_sessions for each row execute function public.set_updated_at();

create table if not exists public.units (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null,
  programme_id uuid references public.programmes(id) on delete set null,
  level text,
  semester int,
  credit_units int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(code)
);
drop trigger if exists trg_units_updated on public.units;
create trigger trg_units_updated before update on public.units for each row execute function public.set_updated_at();

create table if not exists public.unit_enrollments (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(unit_id, user_id, session_id)
);

create table if not exists public.grades (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  ca_score numeric,
  exam_score numeric,
  total numeric,
  letter text,
  points numeric,
  status public.grade_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(unit_id, user_id, session_id)
);
drop trigger if exists trg_grades_updated on public.grades;
create trigger trg_grades_updated before update on public.grades for each row execute function public.set_updated_at();

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  date date not null,
  status public.attendance_status not null,
  created_at timestamptz not null default now(),
  unique(unit_id, user_id, date)
);

create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid references public.programmes(id) on delete set null,
  unit_id uuid references public.units(id) on delete set null,
  level text,
  day text not null,
  start_time time,
  end_time time,
  mode public.slot_mode not null default 'online',
  venue_or_link text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_timetable_updated on public.timetable_slots;
create trigger trg_timetable_updated before update on public.timetable_slots for each row execute function public.set_updated_at();

-- Announcements & news
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  audience public.announcement_audience not null default 'all',
  programme_id uuid references public.programmes(id) on delete set null,
  level text,
  pinned boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_announcements_updated on public.announcements;
create trigger trg_announcements_updated before update on public.announcements for each row execute function public.set_updated_at();

create table if not exists public.announcement_reads (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique(announcement_id, user_id)
);

create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text,
  body text,
  cover_path text,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_news_updated on public.news_posts;
create trigger trg_news_updated before update on public.news_posts for each row execute function public.set_updated_at();

-- Applications & messages
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null,
  status public.application_status not null default 'received',
  programme_level text,
  specialization text,
  mode text,
  name text,
  email text,
  phone text,
  location text,
  faith_tradition text,
  education jsonb,
  background text,
  document_paths jsonb not null default '[]'::jsonb,
  notice_acknowledged_at timestamptz,
  admin_notes text,
  linked_user_id uuid references auth.users(id) on delete set null,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists applications_ref_idx on public.applications(reference);
create index if not exists applications_email_idx on public.applications(lower(email));
drop trigger if exists trg_applications_updated on public.applications;
create trigger trg_applications_updated before update on public.applications for each row execute function public.set_updated_at();

create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  from_status text,
  to_status text,
  note text,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  type public.message_type not null,
  name text,
  email text,
  subject text,
  body text,
  status public.message_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_messages_updated on public.messages;
create trigger trg_messages_updated before update on public.messages for each row execute function public.set_updated_at();

-- Short courses & learning
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text,
  description text,
  category text,
  level text,
  price_ngn int not null default 0,
  instructor text,
  tags text[] not null default '{}',
  outcomes text[] not null default '{}',
  is_published boolean not null default false,
  popularity int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_courses_updated on public.courses;
create trigger trg_courses_updated before update on public.courses for each row execute function public.set_updated_at();

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  position int not null default 0
);
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  title text not null,
  is_preview boolean not null default false,
  blocks jsonb not null default '[]'::jsonb,
  position int not null default 0
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  type text not null check (type in ('percent','flat','free')),
  value numeric not null default 0,
  min_cart numeric,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  reference text unique,
  subtotal numeric not null default 0,
  discount numeric not null default 0,
  total numeric not null default 0,
  coupon_code text,
  payment_status public.payment_status not null default 'demo',
  customer jsonb,
  method text,
  created_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text,
  price_ngn numeric not null default 0
);
create table if not exists public.course_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  source public.access_source not null,
  granted_by uuid references auth.users(id) on delete set null,
  reason text,
  created_at timestamptz not null default now(),
  unique(user_id, course_id)
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id text not null,
  completed boolean not null default false,
  last_position jsonb,
  updated_at timestamptz not null default now(),
  unique(user_id, course_id, lesson_id)
);
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id text not null,
  selected_ids jsonb not null default '[]'::jsonb,
  checked boolean not null default false,
  correct boolean,
  updated_at timestamptz not null default now(),
  unique(user_id, quiz_id)
);
create table if not exists public.study_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  seconds int not null default 0,
  lessons_completed int not null default 0,
  updated_at timestamptz not null default now(),
  unique(user_id, day)
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigserial primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

-- GPA view (4.0 scale via published grades; security_invoker so RLS applies)
create or replace view public.student_gpa with (security_invoker = on) as
select g.user_id, g.session_id,
  sum(g.points * u.credit_units) / nullif(sum(u.credit_units),0) as gpa,
  sum(u.credit_units) as total_units
from public.grades g
join public.units u on u.id = g.unit_id
where g.status = 'published'
group by g.user_id, g.session_id;

-- Application RPCs (no direct anon select)
create or replace function public.submit_application(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ref text; app_id uuid;
begin
  if coalesce(payload->>'acknowledged','false') <> 'true' then
    raise exception 'Official Notice acknowledgement required';
  end if;
  ref := 'CCT-' || to_char(now(),'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
  insert into public.applications(reference, status, programme_level, specialization, mode, name, email, phone, location, faith_tradition, education, background, document_paths, notice_acknowledged_at)
  values (
    ref,'received',payload->>'programmeLevel',payload->>'specialization',payload->>'mode',payload->>'name',lower(coalesce(payload->>'email','')),payload->>'phone',payload->>'location',nullif(payload->>'faith',''),payload->'education',payload->>'background',coalesce(payload->'docs','[]'::jsonb), now()
  ) returning id into app_id;
  insert into public.application_events(application_id, to_status, note) values (app_id,'received','Application submitted');
  return jsonb_build_object('reference', ref, 'status', 'received');
end; $$;

create or replace function public.application_status(ref_input text, email_input text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec record;
begin
  select reference, status, programme_level, specialization, submitted_at into rec
  from public.applications
  where reference = upper(trim(ref_input)) and lower(email) = lower(trim(email_input))
  limit 1;
  if rec is null then return jsonb_build_object('found', false); end if;
  return jsonb_build_object('found', true, 'reference', rec.reference, 'status', rec.status, 'programme_level', rec.programme_level, 'specialization', rec.specialization, 'submitted_at', rec.submitted_at);
end; $$;

grant execute on function public.submit_application(jsonb) to anon, authenticated;
grant execute on function public.application_status(text,text) to anon, authenticated;

-- Audit helpers/triggers (minimal)
create or replace function public.log_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log(actor, action, entity, entity_id, before, after)
  values (auth.uid(), tg_op, tg_table_name, coalesce(new.id::text, old.id::text), to_jsonb(old), to_jsonb(new));
  return coalesce(new, old);
end; $$;

drop trigger if exists trg_audit_grades on public.grades;
create trigger trg_audit_grades after insert or update or delete on public.grades for each row execute function public.log_audit();
drop trigger if exists trg_audit_applications on public.applications;
create trigger trg_audit_applications after update on public.applications for each row execute function public.log_audit();
drop trigger if exists trg_audit_course_access on public.course_access;
create trigger trg_audit_course_access after insert or update or delete on public.course_access for each row execute function public.log_audit();
drop trigger if exists trg_audit_profiles_role on public.profiles;
create trigger trg_audit_profiles_role after update of role on public.profiles for each row execute function public.log_audit();

-- RLS enable
alter table public.profiles enable row level security;
alter table public.programmes enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.units enable row level security;
alter table public.unit_enrollments enable row level security;
alter table public.grades enable row level security;
alter table public.attendance_records enable row level security;
alter table public.timetable_slots enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;
alter table public.news_posts enable row level security;
alter table public.applications enable row level security;
alter table public.application_events enable row level security;
alter table public.messages enable row level security;
alter table public.courses enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.course_access enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.study_days enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_log enable row level security;

-- Basic policies (illustrative; review and tighten for production)
-- Profiles
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- Public readable
drop policy if exists programmes_public_read on public.programmes; create policy programmes_public_read on public.programmes for select using (true);
drop policy if exists sessions_public_read on public.academic_sessions; create policy sessions_public_read on public.academic_sessions for select using (true);
drop policy if exists units_public_read on public.units; create policy units_public_read on public.units for select using (true);
drop policy if exists timetable_public_read on public.timetable_slots; create policy timetable_public_read on public.timetable_slots for select using (true);
drop policy if exists site_settings_public_read on public.site_settings; create policy site_settings_public_read on public.site_settings for select using (true);
drop policy if exists news_public_read on public.news_posts; create policy news_public_read on public.news_posts for select using (is_published = true or public.is_admin());
drop policy if exists courses_public_read on public.courses; create policy courses_public_read on public.courses for select using (is_published = true or public.is_admin());
drop policy if exists chapters_public_read on public.chapters; create policy chapters_public_read on public.chapters for select using (exists(select 1 from public.courses c where c.id=course_id and (c.is_published or public.is_admin())));
drop policy if exists lessons_public_read on public.lessons; create policy lessons_public_read on public.lessons for select using (exists(select 1 from public.courses c where c.id=course_id and (c.is_published or public.is_admin())));
drop policy if exists coupons_public_read on public.coupons; create policy coupons_public_read on public.coupons for select using (active = true or public.is_admin());

-- Student own data
drop policy if exists enrollments_own_or_admin on public.unit_enrollments; create policy enrollments_own_or_admin on public.unit_enrollments for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists grades_read_published_own_or_admin on public.grades; create policy grades_read_published_own_or_admin on public.grades for select using ((user_id = auth.uid() and status='published') or public.is_admin());
drop policy if exists grades_admin_write on public.grades; create policy grades_admin_write on public.grades for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists attendance_own_or_admin on public.attendance_records; create policy attendance_own_or_admin on public.attendance_records for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists attendance_admin_write on public.attendance_records; create policy attendance_admin_write on public.attendance_records for all using (public.is_admin()) with check (public.is_admin());

-- Announcements: published to audience (simplified) and admin
drop policy if exists announcements_read on public.announcements; create policy announcements_read on public.announcements for select using (published_at is not null or public.is_admin());
drop policy if exists announcements_admin_write on public.announcements; create policy announcements_admin_write on public.announcements for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists announcement_reads_own on public.announcement_reads; create policy announcement_reads_own on public.announcement_reads for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

-- Applications: no direct anon select; admin full access
drop policy if exists applications_admin_all on public.applications; create policy applications_admin_all on public.applications for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists application_events_admin on public.application_events; create policy application_events_admin on public.application_events for all using (public.is_admin()) with check (public.is_admin());

-- Messages: anon can insert, admin manages
drop policy if exists messages_insert_public on public.messages; create policy messages_insert_public on public.messages for insert with check (true);
drop policy if exists messages_admin_read on public.messages; create policy messages_admin_read on public.messages for select using (public.is_admin());
drop policy if exists messages_admin_update on public.messages; create policy messages_admin_update on public.messages for update using (public.is_admin()) with check (public.is_admin());

-- Orders/access/progress/quiz/study: own or admin
drop policy if exists orders_own_or_admin on public.orders; create policy orders_own_or_admin on public.orders for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists orders_insert_own on public.orders; create policy orders_insert_own on public.orders for insert with check (user_id = auth.uid() or public.is_admin());
drop policy if exists order_items_own_or_admin on public.order_items; create policy order_items_own_or_admin on public.order_items for select using (exists(select 1 from public.orders o where o.id=order_id and (o.user_id=auth.uid() or public.is_admin())));
drop policy if exists order_items_insert_own on public.order_items; create policy order_items_insert_own on public.order_items for insert with check (exists(select 1 from public.orders o where o.id=order_id and (o.user_id=auth.uid() or public.is_admin())));
drop policy if exists course_access_own_or_admin on public.course_access; create policy course_access_own_or_admin on public.course_access for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists course_access_admin_write on public.course_access; create policy course_access_admin_write on public.course_access for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists lesson_progress_own on public.lesson_progress; create policy lesson_progress_own on public.lesson_progress for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists quiz_attempts_own on public.quiz_attempts; create policy quiz_attempts_own on public.quiz_attempts for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
drop policy if exists study_days_own on public.study_days; create policy study_days_own on public.study_days for all using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());

-- Admin-managed content tables
drop policy if exists admin_write_programmes on public.programmes; create policy admin_write_programmes on public.programmes for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_sessions on public.academic_sessions; create policy admin_write_sessions on public.academic_sessions for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_units on public.units; create policy admin_write_units on public.units for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_unit_enrollments on public.unit_enrollments; create policy admin_write_unit_enrollments on public.unit_enrollments for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_timetable on public.timetable_slots; create policy admin_write_timetable on public.timetable_slots for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_news on public.news_posts; create policy admin_write_news on public.news_posts for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_courses on public.courses; create policy admin_write_courses on public.courses for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_chapters on public.chapters; create policy admin_write_chapters on public.chapters for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_lessons on public.lessons; create policy admin_write_lessons on public.lessons for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_coupons on public.coupons; create policy admin_write_coupons on public.coupons for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists admin_write_settings on public.site_settings; create policy admin_write_settings on public.site_settings for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists audit_admin_read on public.audit_log; create policy audit_admin_read on public.audit_log for select using (public.is_admin());

-- Storage bucket (create via Dashboard if not exists): application-documents (private)
-- Policies (adjust bucket id if different):
-- insert into storage.buckets (id,name,public) values ('application-documents','application-documents',false) on conflict do nothing;
-- Example storage policies (run in SQL editor; may require storage schema privileges):
-- create policy "anon upload pending" on storage.objects for insert to anon with check (bucket_id='application-documents' and (storage.foldername(name))[1]='pending');
-- create policy "no anon read" on storage.objects for select to anon using (false);
-- create policy "admin manage docs" on storage.objects for all to authenticated using (bucket_id='application-documents' and public.is_admin()) with check (bucket_id='application-documents' and public.is_admin());
-- Note: enforce 5MB and MIME types via bucket config in Dashboard or signed upload constraints in app.

-- Promote first admin (run manually):
-- update public.profiles set role='admin' where email='you@example.com';
