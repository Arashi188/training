-- ======================================================================
-- CCTSRC COMBINED SETUP - single idempotent script for SQL Editor
-- = migrations/001_init.sql + migrations/002_admin_dashboard.sql
--   + migrations/003_admissions_flow.sql
-- Paste into Supabase SQL Editor. Safe to re-run.
-- ======================================================================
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

-- CCTSRC 002 - Roles, helpers, admin-dashboard tables, per-role RLS
-- Idempotent: safe to re-run (setup.sql = 001 + 002 combined).
-- Prospectus citations: docs/source/prospectus.txt (sections noted inline).

create extension if not exists pgcrypto;

-- ============================================================
-- 1. ROLES: enum -> text + CHECK (6 staff roles + student)
--    ALTER TYPE ADD VALUE is unsafe in the SQL Editor's single
--    transaction, so the role column becomes text with a CHECK.
--    The 001 escalation trigger is dropped first: it would block
--    the admin -> super_admin remap when run from SQL Editor
--    (auth.uid() is null there). Section 4 recreates it hardened.
--    The 001 audit trigger (UPDATE OF role) also blocks the type
--    change, so it is dropped here and recreated below.
-- ============================================================
drop trigger if exists trg_profiles_no_escalation on public.profiles;
drop trigger if exists trg_audit_profiles_role on public.profiles;
alter table public.profiles alter column role drop default;
alter table public.profiles alter column role type text using role::text;
alter table public.profiles alter column role set default 'student';
update public.profiles set role = 'super_admin' where role = 'admin';
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student','super_admin','admissions','registrar','lecturer','finance','content_editor'));
drop type if exists public.user_role;
drop trigger if exists trg_audit_profiles_role on public.profiles;
create trigger trg_audit_profiles_role after update of role on public.profiles for each row execute function public.log_audit();

-- Application status: add interview / offer accepted / waitlisted / denied
-- (same enum-in-transaction problem -> text + CHECK)
alter table public.applications alter column status drop default;
alter table public.applications alter column status type text using status::text;
alter table public.applications alter column status set default 'received';
alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add constraint applications_status_check
  check (status in ('received','under_review','documents_needed','interview','offer_accepted','waitlisted','admitted','not_admitted','denied'));
drop type if exists public.application_status;

-- Attendance: add 'late' (counts as 0.5 absence - prospectus 3.9)
alter table public.attendance_records alter column status type text using status::text;
alter table public.attendance_records drop constraint if exists attendance_records_status_check;
alter table public.attendance_records add constraint attendance_records_status_check
  check (status in ('present','absent','excused','late'));
drop type if exists public.attendance_status;

-- ============================================================
-- 2. PROFILE COLUMNS: track, advisor, study mode, academic status (3.4)
-- ============================================================
alter table public.profiles add column if not exists track text not null default 'residential';
alter table public.profiles drop constraint if exists profiles_track_check;
alter table public.profiles add constraint profiles_track_check check (track in ('residential','distance'));

alter table public.profiles add column if not exists advisor text;
alter table public.profiles add column if not exists study_mode text not null default 'full_time';
alter table public.profiles drop constraint if exists profiles_study_mode_check;
alter table public.profiles add constraint profiles_study_mode_check check (study_mode in ('full_time','part_time'));

alter table public.profiles add column if not exists academic_status text not null default 'active';
alter table public.profiles drop constraint if exists profiles_academic_status_check;
alter table public.profiles add constraint profiles_academic_status_check
  check (academic_status in ('active','interrupted','inactive','withdrawn','graduated','dismissed'));

alter table public.profiles add column if not exists academic_status_reason text;

-- ============================================================
-- 3. ROLE HELPERS: has_role() / is_super_admin() / is_staff()
-- ============================================================
-- Single variadic signature: has_role('registrar') or has_role(VARIADIC ARRAY['a','b'])
create or replace function public.has_role(variadic required text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = any(required));
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

-- Backward-compat: any staff (used by 001 read policies)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(VARIADIC ARRAY['super_admin','admissions','registrar','lecturer','finance','content_editor']);
$$;

-- Lecturer scoping helper is created after unit_lecturers (section 7).

-- ============================================================
-- 4. PROTECTION TRIGGERS (roles cannot be self-assigned)
-- ============================================================
create or replace function public.prevent_profile_privilege_escalation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
begin
  if tg_op = 'UPDATE' then
    select role into actor_role from public.profiles where id = auth.uid();
    if new.role is distinct from old.role then
      -- Only a super admin may change a role, and never their own (no self-assignment).
      -- auth.uid() is null only in trusted contexts (SQL editor / service role);
      -- anon/authenticated sessions always carry a uid and are blocked by RLS anyway.
      if auth.uid() is not null and (actor_role is distinct from 'super_admin' or auth.uid() = new.id) then
        raise exception 'Roles can only be assigned by a super admin (not by yourself)';
      end if;
    end if;
    if (new.academic_status is distinct from old.academic_status
        or new.academic_status_reason is distinct from old.academic_status_reason
        or new.advisor is distinct from old.advisor
        or new.study_mode is distinct from old.study_mode) then
      if auth.uid() is not null and (actor_role is null or actor_role not in ('super_admin','registrar')) then
        raise exception 'Not allowed to change protected profile fields';
      end if;
    end if;
    if (new.student_id is distinct from old.student_id
        or new.programme_id is distinct from old.programme_id
        or new.track is distinct from old.track) then
      -- admissions sets student_id/programme/track when admitting (2.2)
      if auth.uid() is not null and (actor_role is null or actor_role not in ('super_admin','registrar','admissions')) then
        raise exception 'Not allowed to change protected profile fields';
      end if;
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists trg_profiles_no_escalation on public.profiles;
create trigger trg_profiles_no_escalation before update on public.profiles for each row execute function public.prevent_profile_privilege_escalation();

-- ============================================================
-- 5. STATUS HISTORY (3.4 six statuses + reactivation notes)
-- ============================================================
create table if not exists public.student_status_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_status text,
  to_status text not null check (to_status in ('active','interrupted','inactive','withdrawn','graduated','dismissed')),
  note text,
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists status_history_user_idx on public.student_status_history(user_id, created_at desc);

-- Auto-record status changes (reactivation notes ride on academic_status_reason)
create or replace function public.record_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.academic_status is distinct from old.academic_status then
    insert into public.student_status_history(user_id, from_status, to_status, note, actor_id)
    values (new.id, old.academic_status, new.academic_status, new.academic_status_reason, auth.uid());
  end if;
  return new;
end; $$;
drop trigger if exists trg_record_status_change on public.profiles;
create trigger trg_record_status_change after update of academic_status on public.profiles
  for each row execute function public.record_status_change();

-- ============================================================
-- 6. APPLICATIONS: checklist (2.1), classification (2.2), validity
-- ============================================================
alter table public.applications add column if not exists admission_classification text;
alter table public.applications drop constraint if exists applications_classification_check;
alter table public.applications add constraint applications_classification_check
  check (admission_classification is null or admission_classification in ('unconditional','provisional','conditional','denied'));
alter table public.applications add column if not exists classification_notes text;
alter table public.applications add column if not exists decided_at timestamptz;
alter table public.applications add column if not exists decided_by uuid references auth.users(id) on delete set null;
alter table public.applications add column if not exists valid_until timestamptz;
alter table public.applications add column if not exists denied_until date;
alter table public.applications add column if not exists interview_at timestamptz;

create table if not exists public.application_checklist (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  item_key text not null,
  label text not null,
  required boolean not null default true,
  done boolean not null default false,
  note text,
  updated_at timestamptz not null default now(),
  unique(application_id, item_key)
);
drop trigger if exists trg_app_checklist_updated on public.application_checklist;
create trigger trg_app_checklist_updated before update on public.application_checklist
  for each row execute function public.set_updated_at();

-- ============================================================
-- 7. LECTURER -> UNIT ASSIGNMENT
-- ============================================================
create table if not exists public.unit_lecturers (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units(id) on delete cascade,
  lecturer_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists unit_lecturers_uniq
  on public.unit_lecturers(unit_id, lecturer_id, coalesce(session_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists unit_lecturers_lecturer_idx on public.unit_lecturers(lecturer_id);

-- Lecturer scoping helper (used by RLS policies in section 17)
create or replace function public.is_unit_lecturer(p_unit uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(
    select 1 from public.unit_lecturers ul
    where ul.unit_id = p_unit and ul.lecturer_id = auth.uid()
  );
$$;

-- ============================================================
-- 8. REGISTRATION: credit loads (3.8), holds block registration (3.5)
-- ============================================================
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  session_id uuid not null references public.academic_sessions(id) on delete cascade,
  status text not null default 'registered' check (status in ('registered','dropped','withdrawn')),
  dean_approved boolean not null default false,
  drop_refund_percent numeric,
  dropped_at timestamptz,
  registered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, unit_id, session_id)
);
drop trigger if exists trg_registrations_updated on public.registrations;
create trigger trg_registrations_updated before update on public.registrations
  for each row execute function public.set_updated_at();

create table if not exists public.student_holds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  active boolean not null default true,
  placed_by uuid references auth.users(id) on delete set null,
  released_by uuid references auth.users(id) on delete set null,
  released_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists student_holds_one_active
  on public.student_holds(user_id) where active;

-- ============================================================
-- 9. REQUESTS (Appendix forms; timelines from 3.15 / 3.14)
-- ============================================================
create table if not exists public.student_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('add_drop','excused_absence','appeal','extension','transcript')),
  unit_id uuid references public.units(id) on delete set null,
  subject text,
  details text,
  status text not null default 'submitted' check (status in ('submitted','under_review','approved','denied','withdrawn')),
  handler_id uuid references auth.users(id) on delete set null,
  decision_notes text,
  submitted_at timestamptz not null default now(),
  due_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists requests_user_idx on public.student_requests(user_id, submitted_at desc);
create index if not exists requests_status_idx on public.student_requests(status, due_at);

-- Hold blocks transcript requests (3.5: diplomas & transcripts withheld)
create or replace function public.enforce_transcript_hold() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.request_type = 'transcript'
     and exists(select 1 from public.student_holds h where h.user_id = new.user_id and h.active) then
    raise exception 'Transcript request blocked: outstanding balance hold';
  end if;
  return new;
end; $$;
drop trigger if exists trg_transcript_hold on public.student_requests;
create trigger trg_transcript_hold before insert on public.student_requests
  for each row execute function public.enforce_transcript_hold();

-- ============================================================
-- 10. FINANCE (manual only - no gateway): fee schedule, invoices,
--     ledger, payments, installments, scholarships (3.5)
-- ============================================================
create table if not exists public.fee_schedule (
  id uuid primary key default gen_random_uuid(),
  year int not null default 2025,
  programme_level text not null check (programme_level in ('certificate','diploma','bachelor','master','phd')),
  fee_type text not null,
  amount_ngn int,
  currency text not null default 'NGN',
  campus_only boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  unique(year, programme_level, fee_type)
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  title text not null,
  subtotal numeric not null default 0,
  discount numeric not null default 0,
  total numeric not null default 0,
  paid numeric not null default 0,
  due_date date,
  status text not null default 'unpaid' check (status in ('unpaid','partial','paid','void')),
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists trg_invoices_updated on public.invoices;
create trigger trg_invoices_updated before update on public.invoices
  for each row execute function public.set_updated_at();
create index if not exists invoices_user_idx on public.invoices(user_id, created_at desc);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete set null,
  payment_id uuid,
  entry_type text not null check (entry_type in ('charge','payment','adjustment','refund','scholarship')),
  -- positive = charged to student; negative = credit (payment/scholarship/refund)
  amount numeric not null,
  description text,
  reference text,
  receipt_number text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ledger_user_idx on public.ledger_entries(user_id, created_at);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.invoices(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount numeric not null check (amount > 0),
  paid_at date not null default current_date,
  reference text,
  receipt_number text unique,
  method text not null default 'bank_transfer' check (method in ('bank_transfer','cash','pos','cheque','other')),
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payments_user_idx on public.payments(user_id, paid_at);

-- FK added after payments exists (ledger is created before payments above)
alter table public.ledger_entries drop constraint if exists ledger_entries_payment_id_fkey;
alter table public.ledger_entries add constraint ledger_entries_payment_id_fkey
  foreign key (payment_id) references public.payments(id) on delete cascade;

create table if not exists public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  installments int not null default 3 check (installments between 3 and 4),
  schedule jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.scholarships (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  criteria text,
  percent numeric not null check (percent > 0 and percent <= 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.scholarship_awards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scholarship_id uuid not null references public.scholarships(id) on delete cascade,
  session_id uuid references public.academic_sessions(id) on delete set null,
  percent numeric not null check (percent > 0 and percent <= 100),
  reason text,
  awarded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Payment side effects: ledger entry + invoice paid recompute
create or replace function public.on_payment_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.ledger_entries(user_id, invoice_id, payment_id, entry_type, amount, description, reference, receipt_number, created_by)
  values (new.user_id, new.invoice_id, new.id, 'payment', -new.amount,
          'Manual payment (' || new.method || ')', new.reference, new.receipt_number, new.recorded_by);
  if new.invoice_id is not null then
    update public.invoices i set
      paid = coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0),
      status = case
        when i.status = 'void' then 'void'
        when i.total > 0 and coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0) >= i.total then 'paid'
        when coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0) > 0 then 'partial'
        else 'unpaid' end
    where i.id = new.invoice_id;
  end if;
  return new;
end; $$;
drop trigger if exists trg_payments_insert on public.payments;
create trigger trg_payments_insert after insert on public.payments
  for each row execute function public.on_payment_insert();

-- Invoice charge lands in the ledger when the invoice is created
create or replace function public.on_invoice_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.total <> 0 then
    insert into public.ledger_entries(user_id, invoice_id, entry_type, amount, description, created_by)
    values (new.user_id, new.id, 'charge', new.total, new.title, new.created_by);
  end if;
  perform public.sync_balance_hold(new.user_id, new.created_by);
  return new;
end; $$;
drop trigger if exists trg_invoices_insert on public.invoices;
create trigger trg_invoices_insert after insert on public.invoices
  for each row execute function public.on_invoice_insert();

-- Outstanding balance sets the hold flag; clearing it releases the hold (3.5)
create or replace function public.sync_balance_hold(p_user uuid, p_by uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_out numeric; v_has boolean;
begin
  if p_user is null then return; end if;
  select coalesce((select sum(total) from public.invoices where user_id = p_user and status <> 'void'), 0)
       - coalesce((select sum(amount) from public.payments where user_id = p_user), 0)
    into v_out;
  if v_out > 0 then
    select exists(select 1 from public.student_holds where user_id = p_user and active) into v_has;
    if not v_has then
      insert into public.student_holds(user_id, reason, placed_by)
      values (p_user, 'Outstanding balance', p_by);
    end if;
  else
    update public.student_holds
      set active = false, released_at = now(), released_by = p_by
    where user_id = p_user and active and reason = 'Outstanding balance';
  end if;
end; $$;

-- Payments keep invoice.paid/status in sync and resync the balance hold
create or replace function public.recompute_invoice_and_hold() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_invoice uuid; v_user uuid; v_by uuid;
begin
  v_invoice := coalesce(new.invoice_id, old.invoice_id);
  v_user := coalesce(new.user_id, old.user_id);
  v_by := coalesce(new.recorded_by, old.recorded_by);
  if v_invoice is not null then
    update public.invoices i set
      paid = coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0),
      status = case
        when i.status = 'void' then 'void'
        when i.total > 0 and coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0) >= i.total then 'paid'
        when coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0) > 0 then 'partial'
        else 'unpaid' end
    where i.id = v_invoice;
  end if;
  perform public.sync_balance_hold(v_user, v_by);
  return coalesce(new, old);
end; $$;
drop trigger if exists trg_payments_recompute on public.payments;
create trigger trg_payments_recompute after insert or update or delete on public.payments
  for each row execute function public.recompute_invoice_and_hold();

-- Invoice void/delete also resyncs the hold
create or replace function public.on_invoice_change_hold() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.sync_balance_hold(coalesce(new.user_id, old.user_id), coalesce(new.created_by, old.created_by));
  return coalesce(new, old);
end; $$;
drop trigger if exists trg_invoices_hold on public.invoices;
create trigger trg_invoices_hold after update or delete on public.invoices
  for each row execute function public.on_invoice_change_hold();

-- ============================================================
-- 11. GRADING (3.12 4.0 scale; W/I/AU = 0 points)
-- ============================================================
alter table public.grades add column if not exists incomplete_deadline date;
alter table public.grades add column if not exists attempt int not null default 1;

-- Points always derived from the letter; letter derived from total when the
-- row isn't a manual W/I/AU. Recomputes when the score (total) changes.
create or replace function public.compute_grade_points() returns trigger
language plpgsql as $$
begin
  if new.letter in ('W','I','AU') then
    new.points := 0.0; -- 3.12: W/I/AU = 0.0 points
    if new.letter = 'I' and new.incomplete_deadline is null then
      new.incomplete_deadline := current_date + 30; -- app overrides with semester end + 30d
    end if;
  elsif new.total is not null then
    new.letter := case when new.total >= 80 then 'A' when new.total >= 70 then 'B'
                       when new.total >= 60 then 'C' when new.total >= 50 then 'D' else 'F' end;
    new.points := case new.letter when 'A' then 4.0 when 'B' then 3.0 when 'C' then 2.0
                                  when 'D' then 1.0 else 0.0 end;
  elsif new.letter is not null then
    new.points := case new.letter when 'A' then 4.0 when 'B' then 3.0 when 'C' then 2.0
                                  when 'D' then 1.0 else 0.0 end;
  end if;
  return new;
end; $$;
drop trigger if exists trg_compute_grade_points on public.grades;
create trigger trg_compute_grade_points before insert or update on public.grades
  for each row execute function public.compute_grade_points();

-- Grade attempts view: retake rules from 3.14.
--  * W / AU never count toward GPA.
--  * Retake after F (or I): both attempts count.
--  * Retake after a passing grade: only the original counts.
--  * Retake after W: W excluded, new grade counts normally.
-- Views use security_invoker so students can only aggregate their own rows
-- (without it the view owner bypasses RLS on the underlying tables).
drop view if exists public.student_gpa;
drop view if exists public.student_cgpa;
drop view if exists public.grade_attempts;
create view public.grade_attempts
with (security_invoker = on) as
with seq as (
  select g.id, g.user_id, g.session_id, g.unit_id, g.letter, g.points, u.credit_units,
    row_number() over (partition by g.user_id, g.unit_id order by g.created_at, g.id) as rn,
    first_value(coalesce(g.letter,'')) over (partition by g.user_id, g.unit_id order by g.created_at, g.id) as first_letter
  from public.grades g
  join public.units u on u.id = g.unit_id
  where g.status = 'published'
)
select id, user_id, session_id, unit_id, letter, points, credit_units, rn, first_letter,
  (letter not in ('W','AU'))
  and (rn = 1 or first_letter in ('F','I','W','AU')) as counts_toward_gpa
from seq;

-- Semester GPA (4.0 scale) - same column shape as 001's view
create view public.student_gpa with (security_invoker = on) as
select user_id, session_id,
  sum(credit_units * points) / nullif(sum(credit_units), 0) as gpa,
  sum(credit_units) as total_units
from public.grade_attempts
where counts_toward_gpa
group by user_id, session_id;

drop view if exists public.student_cgpa;
create view public.student_cgpa with (security_invoker = on) as
select user_id,
  sum(credit_units * points) / nullif(sum(credit_units), 0) as cgpa,
  sum(credit_units) as total_units
from public.grade_attempts
where counts_toward_gpa
group by user_id;

-- ============================================================
-- 12. ATTENDANCE SUMMARY (3.7 penalties, 3.9 late = 0.5)
-- ============================================================
drop view if exists public.attendance_summary;
create view public.attendance_summary with (security_invoker = on) as
select unit_id, user_id, session_id,
  count(*) filter (where status = 'present') as present_count,
  count(*) filter (where status = 'absent') as absent_count,
  count(*) filter (where status = 'excused') as excused_count,
  count(*) filter (where status = 'late') as late_count,
  (count(*) filter (where status = 'absent') + 0.5 * count(*) filter (where status = 'late')) as unexcused_equivalent,
  case
    when (count(*) filter (where status = 'absent') + 0.5 * count(*) filter (where status = 'late')) >= 3
      then 'F (3 unexcused absences) - staff must apply'
    when (count(*) filter (where status = 'absent') + 0.5 * count(*) filter (where status = 'late')) >= 1
      then 'Letter-drop warning (1-2 unexcused) - staff must apply'
    else 'ok'
  end as policy_warning
from public.attendance_records
group by unit_id, user_id, session_id;

-- ============================================================
-- 13. HELPERS: student ID, invoice number, credit-load check
-- ============================================================
create or replace function public.generate_student_id() returns text
language plpgsql security definer set search_path = public as $$
declare fmt text; seq int; y text;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','registrar','admissions']) then
    raise exception 'Not authorized to issue student IDs';
  end if;
  -- coalesce wraps the subselect: with no settings row, SELECT INTO would
  -- otherwise leave fmt NULL and return a NULL student ID.
  select coalesce(
    (select value->>'format' from public.site_settings where key = 'student_id_format'),
    'CCT/{YYYY}/{SEQ}') into fmt;
  insert into public.site_settings(key, value) values ('student_id_seq', '{"seq":1}'::jsonb)
  on conflict (key) do update set value =
    jsonb_set(public.site_settings.value, '{seq}',
      to_jsonb(coalesce((public.site_settings.value->>'seq')::int, 0) + 1))
  returning (value->>'seq') into seq;
  y := to_char(current_date, 'YYYY');
  return replace(replace(fmt, '{YYYY}', y), '{SEQ}', lpad(seq::text, 4, '0'));
end; $$;

create or replace function public.generate_invoice_number() returns text
language plpgsql security definer set search_path = public as $$
declare seq int; y text;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','finance']) then
    raise exception 'Not authorized to issue invoice numbers';
  end if;
  insert into public.site_settings(key, value) values ('invoice_seq', '{"seq":1}'::jsonb)
  on conflict (key) do update set value =
    jsonb_set(public.site_settings.value, '{seq}',
      to_jsonb(coalesce((public.site_settings.value->>'seq')::int, 0) + 1))
  returning (value->>'seq') into seq;
  y := to_char(current_date, 'YYYY');
  return 'INV-' || y || '-' || lpad(seq::text, 4, '0');
end; $$;

-- Credit-load check for UI/RPC (3.8): min/max by level+mode, overload 21/15
-- requires CGPA 3.5+ AND Dean approval (enforced on insert by trigger too).
create or replace function public.check_credit_load(p_user uuid, p_session uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_grad boolean; v_mode text; v_cur int; v_new_total int; v_min int; v_max int;
  v_cgpa numeric; v_result jsonb;
begin
  if auth.uid() is null or (p_user <> auth.uid()
     and not public.has_role(VARIADIC ARRAY['super_admin','registrar','lecturer','finance'])) then
    raise exception 'Not authorized';
  end if;
  select coalesce(p.study_mode,'full_time'),
         exists(select 1 from public.programmes pr where pr.id = p.programme_id and pr.level in ('master','phd'))
    into v_mode, v_grad
    from public.profiles p where p.id = p_user;
  if not found then return jsonb_build_object('ok', false, 'error', 'Student not found'); end if;

  select coalesce(sum(u.credit_units), 0) into v_cur
    from public.registrations r join public.units u on u.id = r.unit_id
    where r.user_id = p_user and r.session_id = p_session and r.status = 'registered';

  v_min := case when v_grad then (case when v_mode = 'full_time' then 9 else 3 end)
                else (case when v_mode = 'full_time' then 12 else 3 end) end;
  v_max := case when v_grad then (case when v_mode = 'full_time' then 12 else 6 end)
                else (case when v_mode = 'full_time' then 18 else 9 end) end;
  select coalesce(cgpa, 0) into v_cgpa from public.student_cgpa where user_id = p_user;

  return jsonb_build_object(
    'ok', true,
    'current', v_cur, 'min', v_min, 'max', v_max,
    'overload_max', case when v_grad then 15 else 21 end,
    'cgpa', v_cgpa,
    'graduate', v_grad, 'study_mode', v_mode,
    'overload_requires', jsonb_build_object('cgpa', 3.5, 'dean_approval', true)
  );
end; $$;
grant execute on function public.check_credit_load(uuid, uuid) to authenticated;
grant execute on function public.generate_student_id() to authenticated;
grant execute on function public.generate_invoice_number() to authenticated;

-- Registration guard: hold blocks registration (3.5); overload needs CGPA 3.5+ + Dean (3.8)
create or replace function public.enforce_registration_rules() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_cur int; v_new int; v_grad boolean; v_mode text; v_max int; v_cgpa numeric; v_unit int;
begin
  if new.status <> 'registered' then return new; end if;

  if exists(select 1 from public.student_holds h where h.user_id = new.user_id and h.active) then
    raise exception 'Registration blocked: outstanding balance hold';
  end if;

  select coalesce(u.credit_units, 0) into v_unit from public.units u where u.id = new.unit_id;

  select coalesce(sum(u.credit_units), 0) into v_cur
    from public.registrations r join public.units u on u.id = r.unit_id
    where r.user_id = new.user_id and r.session_id = new.session_id
      and r.status = 'registered' and (tg_op = 'INSERT' or r.id <> new.id);
  v_new := v_cur + v_unit;

  select coalesce(p.study_mode,'full_time'),
         exists(select 1 from public.programmes pr where pr.id = p.programme_id and pr.level in ('master','phd'))
    into v_mode, v_grad from public.profiles p where p.id = new.user_id;

  v_max := case when v_grad then (case when v_mode = 'full_time' then 12 else 6 end)
                else (case when v_mode = 'full_time' then 18 else 9 end) end;

  if v_new > v_max then
    v_max := case when v_grad then 15 else 21 end; -- overload ceiling
    if v_new > v_max then
      raise exception 'Registration blocked: exceeds maximum overload (% credits)', v_max;
    end if;
    select coalesce(cgpa, 0) into v_cgpa from public.student_cgpa where user_id = new.user_id;
    if coalesce(v_cgpa, 0) < 3.5 then
      raise exception 'Registration blocked: overload requires CGPA 3.5+ (current %)', coalesce(v_cgpa,0);
    end if;
    if not new.dean_approved then
      raise exception 'Registration blocked: overload requires Dean approval (dean_approved=true)';
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists trg_registration_rules on public.registrations;
create trigger trg_registration_rules before insert or update on public.registrations
  for each row execute function public.enforce_registration_rules();

-- ============================================================
-- 14. AUDIT: payments, requests, holds, status changes (13)
-- ============================================================
drop trigger if exists trg_audit_payments on public.payments;
create trigger trg_audit_payments after insert or update or delete on public.payments
  for each row execute function public.log_audit();
drop trigger if exists trg_audit_requests on public.student_requests;
create trigger trg_audit_requests after update on public.student_requests
  for each row execute function public.log_audit();
drop trigger if exists trg_audit_holds on public.student_holds;
create trigger trg_audit_holds after insert or update or delete on public.student_holds
  for each row execute function public.log_audit();
drop trigger if exists trg_audit_profiles_status on public.profiles;
create trigger trg_audit_profiles_status after update of academic_status on public.profiles
  for each row execute function public.log_audit();

-- ============================================================
-- 15. AUDIT-FRIENDLY INDEXES
-- ============================================================
create index if not exists audit_entity_idx on public.audit_log(entity, at desc);
create index if not exists audit_action_idx on public.audit_log(action, at desc);
create index if not exists audit_actor_idx on public.audit_log(actor, at desc);

-- ============================================================
-- 16. RLS ENABLE (new tables)
-- ============================================================
alter table public.student_status_history enable row level security;
alter table public.application_checklist enable row level security;
alter table public.unit_lecturers enable row level security;
alter table public.registrations enable row level security;
alter table public.student_holds enable row level security;
alter table public.student_requests enable row level security;
alter table public.fee_schedule enable row level security;
alter table public.invoices enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.payments enable row level security;
alter table public.installment_plans enable row level security;
alter table public.scholarships enable row level security;
alter table public.scholarship_awards enable row level security;

-- ============================================================
-- 17. PER-ROLE RLS: replace 001's blanket is_admin() policies
-- ============================================================

-- Profiles: directory readable by staff; writes guarded by trigger
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','admissions','registrar','lecturer','finance','content_editor']));
drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Staff directory (for role assignment by email)
drop policy if exists profiles_staff_directory on public.profiles;
create policy profiles_staff_directory on public.profiles for select
  using (public.is_admin() and role <> 'student');

-- Applications: admissions + super_admin only (this also scopes
-- faith_tradition to admissions + super_admin, per security rules)
drop policy if exists applications_admin_all on public.applications;
create policy applications_admissions on public.applications for all
  using (public.has_role(VARIADIC ARRAY['super_admin','admissions']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','admissions']));
drop policy if exists application_events_admin on public.application_events;
create policy application_events_admissions on public.application_events for all
  using (public.has_role(VARIADIC ARRAY['super_admin','admissions']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','admissions']));

drop policy if exists app_checklist_admissions on public.application_checklist;
create policy app_checklist_admissions on public.application_checklist for all
  using (public.has_role(VARIADIC ARRAY['super_admin','admissions']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','admissions']));

-- Status history: staff read; registrar/super_admin write (trigger also writes)
drop policy if exists status_history_staff on public.student_status_history;
create policy status_history_staff on public.student_status_history for select using (public.is_admin());
drop policy if exists status_history_write on public.student_status_history;
create policy status_history_write on public.student_status_history for insert
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Unit lecturers: staff read, registrar writes
drop policy if exists unit_lecturers_staff_read on public.unit_lecturers;
create policy unit_lecturers_staff_read on public.unit_lecturers for select using (public.is_admin());
drop policy if exists unit_lecturers_registrar_write on public.unit_lecturers;
create policy unit_lecturers_registrar_write on public.unit_lecturers for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Registrations: student own read; lecturer assigned units read; registrar writes
drop policy if exists registrations_read on public.registrations;
create policy registrations_read on public.registrations for select
  using (user_id = auth.uid()
      or public.has_role(VARIADIC ARRAY['super_admin','registrar'])
      or (public.has_role(VARIADIC ARRAY['lecturer']) and public.is_unit_lecturer(unit_id)));
drop policy if exists registrations_write on public.registrations;
create policy registrations_write on public.registrations for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Holds: finance + super_admin manage; student sees own holds
drop policy if exists holds_finance_all on public.student_holds;
create policy holds_finance_all on public.student_holds for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists holds_own_read on public.student_holds;
create policy holds_own_read on public.student_holds for select using (user_id = auth.uid());

-- Requests: students submit/read own; registrar (+super_admin) handles;
-- students may withdraw their own submitted request
drop policy if exists requests_own_read on public.student_requests;
create policy requests_own_read on public.student_requests for select
  using (user_id = auth.uid()
      or public.has_role(VARIADIC ARRAY['super_admin','registrar'])
      or (public.has_role(VARIADIC ARRAY['lecturer']) and unit_id is not null and public.is_unit_lecturer(unit_id)));
drop policy if exists requests_student_insert on public.student_requests;
create policy requests_student_insert on public.student_requests for insert
  with check (user_id = auth.uid() and status = 'submitted'
      and handler_id is null and decision_notes is null and decided_at is null);
drop policy if exists requests_student_withdraw on public.student_requests;
create policy requests_student_withdraw on public.student_requests for update
  using (user_id = auth.uid() and status = 'submitted')
  with check (user_id = auth.uid() and status = 'withdrawn'
      and handler_id is null and decision_notes is null and decided_at is null);
drop policy if exists requests_registrar_update on public.student_requests;
create policy requests_registrar_update on public.student_requests for update
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Fee schedule: staff read; finance + super_admin write
drop policy if exists fee_schedule_staff_read on public.fee_schedule;
create policy fee_schedule_staff_read on public.fee_schedule for select using (public.is_admin());
drop policy if exists fee_schedule_finance_write on public.fee_schedule;
create policy fee_schedule_finance_write on public.fee_schedule for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

-- Money: finance + super_admin manage; students read their own statement
drop policy if exists invoices_read on public.invoices;
create policy invoices_read on public.invoices for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists invoices_write on public.invoices;
create policy invoices_write on public.invoices for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists ledger_read on public.ledger_entries;
create policy ledger_read on public.ledger_entries for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists ledger_write on public.ledger_entries;
create policy ledger_write on public.ledger_entries for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists payments_write on public.payments;
create policy payments_write on public.payments for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists installments_read on public.installment_plans;
create policy installments_read on public.installment_plans for select
  using (public.has_role(VARIADIC ARRAY['super_admin','finance'])
      or exists(select 1 from public.invoices i where i.id = invoice_id and i.user_id = auth.uid()));
drop policy if exists installments_write on public.installment_plans;
create policy installments_write on public.installment_plans for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists scholarships_staff_read on public.scholarships;
create policy scholarships_staff_read on public.scholarships for select using (public.is_admin());
drop policy if exists scholarships_finance_write on public.scholarships;
create policy scholarships_finance_write on public.scholarships for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists awards_read on public.scholarship_awards;
create policy awards_read on public.scholarship_awards for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists awards_write on public.scholarship_awards;
create policy awards_write on public.scholarship_awards for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

-- Grades: students see own published; lecturers their assigned units
-- (draft only - cannot publish); registrar/super_admin everything.
drop policy if exists grades_read_published_own_or_admin on public.grades;
create policy grades_select on public.grades for select
  using ((user_id = auth.uid() and status = 'published')
      or public.has_role(VARIADIC ARRAY['super_admin','registrar'])
      or (public.has_role(VARIADIC ARRAY['lecturer']) and public.is_unit_lecturer(unit_id)));
drop policy if exists grades_admin_write on public.grades;
create policy grades_registrar_write on public.grades for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
create policy grades_lecturer_draft_insert on public.grades for insert
  with check (public.has_role(VARIADIC ARRAY['lecturer'])
      and public.is_unit_lecturer(unit_id) and status = 'draft');
create policy grades_lecturer_draft_update on public.grades for update
  using (public.has_role(VARIADIC ARRAY['lecturer'])
      and public.is_unit_lecturer(unit_id) and status = 'draft')
  with check (public.has_role(VARIADIC ARRAY['lecturer'])
      and public.is_unit_lecturer(unit_id) and status = 'draft');

-- Attendance: students own read; lecturers assigned units manage;
-- registrar/super_admin everything
drop policy if exists attendance_own_or_admin on public.attendance_records;
create policy attendance_select on public.attendance_records for select
  using (user_id = auth.uid()
      or public.has_role(VARIADIC ARRAY['super_admin','registrar'])
      or (public.has_role(VARIADIC ARRAY['lecturer']) and public.is_unit_lecturer(unit_id)));
drop policy if exists attendance_admin_write on public.attendance_records;
create policy attendance_registrar_write on public.attendance_records for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
create policy attendance_lecturer_write on public.attendance_records for all
  using (public.has_role(VARIADIC ARRAY['lecturer']) and public.is_unit_lecturer(unit_id))
  with check (public.has_role(VARIADIC ARRAY['lecturer']) and public.is_unit_lecturer(unit_id));

-- Announcements: scheduled publish visible to everyone when due; students only
-- see rows targeted at them (audience all / their programme / their level);
-- staff read all. content_editor + super_admin write.
drop policy if exists announcements_read on public.announcements;
create policy announcements_read on public.announcements for select
  using (
    public.is_admin()
    or (published_at is not null and published_at <= now() and (
      audience = 'all'
      or exists (
        select 1 from public.profiles p
        where p.id = auth.uid()
          and ((audience = 'programme' and p.programme_id is not null and p.programme_id = announcements.programme_id)
            or (audience = 'level' and p.level is not null and p.level = announcements.level))
      )
    ))
  );
drop policy if exists announcements_admin_write on public.announcements;
create policy announcements_write on public.announcements for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));
drop policy if exists announcement_reads_own on public.announcement_reads;
create policy announcement_reads_own on public.announcement_reads for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- News: scheduled publish visible when published_at <= now
drop policy if exists news_public_read on public.news_posts;
create policy news_public_read on public.news_posts for select
  using ((is_published and (published_at is null or published_at <= now())) or public.is_admin());
drop policy if exists admin_write_news on public.news_posts;
create policy news_write on public.news_posts for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Messages (Inbox): anon insert stays; content_editor/admissions/super_admin manage
drop policy if exists messages_admin_read on public.messages;
create policy messages_staff_read on public.messages for select using (public.is_admin());
drop policy if exists messages_admin_update on public.messages;
create policy messages_manage on public.messages for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor','admissions']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor','admissions']));

-- Courses CMS: content_editor + super_admin write (read stays public/staff)
drop policy if exists admin_write_courses on public.courses;
create policy courses_write on public.courses for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));
drop policy if exists admin_write_chapters on public.chapters;
create policy chapters_write on public.chapters for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));
drop policy if exists admin_write_lessons on public.lessons;
create policy lessons_write on public.lessons for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Money-adjacent commerce: finance + super_admin
drop policy if exists orders_own_or_admin on public.orders;
create policy orders_read on public.orders for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists orders_insert_own on public.orders;
create policy orders_insert on public.orders for insert
  with check (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists order_items_own_or_admin on public.order_items;
create policy order_items_read on public.order_items for select
  using (exists(select 1 from public.orders o where o.id = order_id
        and (o.user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']))));
drop policy if exists order_items_insert_own on public.order_items;
create policy order_items_insert on public.order_items for insert
  with check (exists(select 1 from public.orders o where o.id = order_id
        and (o.user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']))));
drop policy if exists course_access_own_or_admin on public.course_access;
create policy course_access_read on public.course_access for select
  using (user_id = auth.uid() or public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists course_access_admin_write on public.course_access;
create policy course_access_write on public.course_access for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));
drop policy if exists admin_write_coupons on public.coupons;
create policy coupons_write on public.coupons for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

-- Registrar-managed academics content
drop policy if exists admin_write_programmes on public.programmes;
create policy programmes_write on public.programmes for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
drop policy if exists admin_write_sessions on public.academic_sessions;
create policy sessions_write on public.academic_sessions for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
drop policy if exists admin_write_units on public.units;
create policy units_write on public.units for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
drop policy if exists admin_write_unit_enrollments on public.unit_enrollments;
create policy enrollments_write on public.unit_enrollments for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));
drop policy if exists admin_write_timetable on public.timetable_slots;
create policy timetable_write on public.timetable_slots for all
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

-- Settings: super_admin + content_editor write; no internal counters publicly
drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings for select
  using (key not in ('student_id_seq','invoice_seq') or public.is_admin());
drop policy if exists admin_write_settings on public.site_settings;
create policy site_settings_write on public.site_settings for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

-- Audit log: super_admin sees everything; other staff see non-finance rows
-- (finance entities carry amounts -> finance + super_admin only, per security
-- rules); finance sees all rows too.
drop policy if exists audit_admin_read on public.audit_log;
drop policy if exists audit_super_admin_read on public.audit_log;
create policy audit_read on public.audit_log for select using (
  public.is_super_admin()
  or (public.is_admin() and entity not in (
        'payments','invoices','ledger_entries','installment_plans','scholarships',
        'scholarship_awards','student_holds','fee_schedule','coupons',
        'orders','order_items','course_access'))
  or public.has_role(VARIADIC ARRAY['finance'])
);

-- Own-row data stays strictly own (drop 001's is_admin() variants)
drop policy if exists lesson_progress_own on public.lesson_progress;
create policy lesson_progress_own on public.lesson_progress for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists quiz_attempts_own on public.quiz_attempts;
create policy quiz_attempts_own on public.quiz_attempts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists study_days_own on public.study_days;
create policy study_days_own on public.study_days for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================================================
-- 18. APPLICATION FLOW: validity, checklist seeding, admit RPC
-- ============================================================
create or replace function public.submit_application(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare ref text; app_id uuid; items jsonb; lvl text;
begin
  if coalesce(payload->>'acknowledged','false') <> 'true' then
    raise exception 'Official Notice acknowledgement required';
  end if;
  ref := 'CCT-' || to_char(now(),'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
  lvl := lower(coalesce(payload->>'programmeLevel',''));
  insert into public.applications(reference, status, programme_level, specialization, mode, name, email, phone, location, faith_tradition, education, background, document_paths, notice_acknowledged_at, valid_until)
  values (
    ref,'received',payload->>'programmeLevel',payload->>'specialization',payload->>'mode',payload->>'name',lower(coalesce(payload->>'email','')),payload->>'phone',payload->>'location',nullif(payload->>'faith',''),payload->'education',payload->>'background',coalesce(payload->'docs','[]'::jsonb), now(), now() + interval '1 year'
  ) returning id into app_id;
  insert into public.application_events(application_id, to_status, note) values (app_id,'received','Application submitted');

  -- Level-specific checklist (prospectus 2.1)
  items := case
    when lvl like 'cert%' then '[
      {"key":"form","label":"Completed application form"},
      {"key":"secondary_certificate","label":"Secondary school certificate (WAEC/NECO) or equivalent"},
      {"key":"recommendation","label":"Letter of recommendation (any responsible individual)"},
      {"key":"interview","label":"Interview (in-person or virtual)"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
    when lvl like 'dip%' then '[
      {"key":"form","label":"Completed application form"},
      {"key":"secondary_certificate","label":"WAEC/NECO with minimum 5 credits including English"},
      {"key":"recommendation","label":"Letter of recommendation"},
      {"key":"interview","label":"Interview"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
    when lvl like 'bach%' then '[
      {"key":"form","label":"Completed application form"},
      {"key":"secondary_certificate","label":"WAEC/NECO with 5 credits including English and Mathematics"},
      {"key":"recommendation","label":"Letter of recommendation (religious leader, teacher, or employer preferred)"},
      {"key":"personal_statement","label":"Personal statement (500 words on motivation for interfaith study)"},
      {"key":"interview","label":"Interview"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
    when lvl like 'mast%' or lvl like '%master%' then '[
      {"key":"form","label":"Completed application form"},
      {"key":"bachelor_degree","label":"Recognized bachelor degree (minimum 3rd class or equivalent)"},
      {"key":"transcript","label":"Official transcript from previous institution(s)"},
      {"key":"recommendation","label":"Two letters of recommendation (academic or professional)"},
      {"key":"personal_statement","label":"Personal statement (1000 words)"},
      {"key":"research_proposal","label":"Research proposal (for thesis track)"},
      {"key":"interview","label":"Interview"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
    when lvl like 'phd%' or lvl like 'doctor%' then '[
      {"key":"form","label":"Completed application form"},
      {"key":"masters_degree","label":"Recognized master degree in relevant field"},
      {"key":"transcript","label":"Official transcripts (bachelor and master)"},
      {"key":"recommendation","label":"Three letters of recommendation (academic)"},
      {"key":"research_proposal","label":"Research proposal (3000 words)"},
      {"key":"writing_sample","label":"Writing sample (published paper or thesis chapter)"},
      {"key":"interview","label":"Interview (may include examination)"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
    else '[
      {"key":"form","label":"Completed application form"},
      {"key":"recommendation","label":"Letter of recommendation"},
      {"key":"interview","label":"Interview"},
      {"key":"pledge","label":"Signed Interfaith Ethics Pledge"}]'::jsonb
  end;
  insert into public.application_checklist(application_id, item_key, label)
  select app_id, it->>'key', it->>'label' from jsonb_array_elements(items) it
  on conflict do nothing;

  return jsonb_build_object('reference', ref, 'status', 'received');
end; $$;

-- Admit: classification + student ID + link existing profile (2.2)
create or replace function public.admit_application(p_app_id uuid, p_classification text default 'unconditional', p_notes text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_rec record; v_sid text; v_uid uuid;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions']) then
    raise exception 'Not authorized';
  end if;
  if p_classification not in ('unconditional','provisional','conditional') then
    raise exception 'Invalid classification';
  end if;
  select * into v_rec from public.applications where id = p_app_id for update;
  if not found then raise exception 'Application not found'; end if;

  v_sid := public.generate_student_id();
  update public.applications set
    status = 'admitted',
    admission_classification = p_classification,
    classification_notes = p_notes,
    decided_at = now(),
    decided_by = auth.uid(),
    updated_at = now()
  where id = p_app_id;

  select id into v_uid from public.profiles where lower(email) = lower(v_rec.email) limit 1;
  if v_uid is not null then
    update public.applications set linked_user_id = v_uid where id = p_app_id;
    update public.profiles set student_id = coalesce(student_id, v_sid) where id = v_uid and student_id is null;
  end if;

  insert into public.application_events(application_id, from_status, to_status, note, actor_id)
  values (p_app_id, v_rec.status, 'admitted', p_classification || coalesce(': ' || p_notes, ''), auth.uid());

  return jsonb_build_object('student_id', v_sid, 'linked', v_uid is not null,
                            'classification', p_classification, 'reference', v_rec.reference);
end; $$;
grant execute on function public.admit_application(uuid, text, text) to authenticated;

-- ============================================================
-- 19. SEED: fee schedule (3.5) and scholarships (3.5)
-- ============================================================
insert into public.fee_schedule(year, programme_level, fee_type, amount_ngn, campus_only)
select * from (values
  (2025,'certificate','Registration Fee (non-refundable)',5000,false),
  (2025,'diploma','Registration Fee (non-refundable)',5000,false),
  (2025,'bachelor','Registration Fee (non-refundable)',10000,false),
  (2025,'master','Registration Fee (non-refundable)',10000,false),
  (2025,'phd','Registration Fee (non-refundable)',20000,false),
  (2025,'certificate','Tuition (per semester)',0,false),
  (2025,'diploma','Tuition (per semester)',0,false),
  (2025,'bachelor','Tuition (per semester)',0,false),
  (2025,'master','Tuition (per semester)',0,false),
  (2025,'phd','Tuition (per semester)',0,false),
  (2025,'certificate','Handout per semester',5000,true),
  (2025,'diploma','Handout per semester',5000,true),
  (2025,'bachelor','Handout per semester',7000,true),
  (2025,'master','Handout per semester',7000,true),
  (2025,'phd','Handout per semester',10000,true),
  (2025,'certificate','Library Fee (per semester)',1000,true),
  (2025,'diploma','Library Fee (per semester)',1000,true),
  (2025,'bachelor','Library Fee (per semester)',2000,true),
  (2025,'master','Library Fee (per semester)',2000,true),
  (2025,'phd','Library Fee (per semester)',3000,true),
  (2025,'certificate','Portal Fee (per semester)',5000,false),
  (2025,'diploma','Portal Fee (per semester)',5000,false),
  (2025,'bachelor','Portal Fee (per semester)',5000,false),
  (2025,'master','Portal Fee (per semester)',5000,false),
  (2025,'phd','Portal Fee (per semester)',5000,false),
  (2025,'certificate','ID Card',5000,false),
  (2025,'diploma','ID Card',5000,false),
  (2025,'bachelor','ID Card',5000,false),
  (2025,'master','ID Card',5000,false),
  (2025,'phd','ID Card',5000,false),
  (2025,'certificate','Graduation Fee',20000,false),
  (2025,'diploma','Graduation Fee',20000,false),
  (2025,'bachelor','Graduation Fee',30000,false),
  (2025,'master','Graduation Fee',40000,false),
  (2025,'phd','Graduation Fee',50000,false),
  (2025,'certificate','Graduation Gown',5000,true),
  (2025,'diploma','Graduation Gown',5000,true),
  (2025,'bachelor','Graduation Gown',5000,true),
  (2025,'master','Graduation Gown',15000,true),
  (2025,'phd','Graduation Gown',70000,true),
  (2025,'certificate','Matriculation (with vest extra)',15000,false),
  (2025,'diploma','Matriculation (with vest extra)',15000,false),
  (2025,'bachelor','Matriculation (with vest extra)',15000,false),
  (2025,'master','Matriculation (with vest extra)',15000,false),
  (2025,'phd','Matriculation (with vest extra)',25000,false),
  (2025,'certificate','Course Materials - online',10000,false),
  (2025,'diploma','Course Materials - online',10000,false),
  (2025,'bachelor','Course Materials - online',10000,false),
  (2025,'master','Course Materials - online',15000,false),
  (2025,'phd','Course Materials - online',20000,false),
  (2025,'certificate','Centre Maintenance (per semester)',5000,true),
  (2025,'diploma','Centre Maintenance (per semester)',5000,true),
  (2025,'bachelor','Centre Maintenance (per semester)',5000,true),
  (2025,'master','Centre Maintenance (per semester)',10000,true),
  (2025,'phd','Centre Maintenance (per semester)',10000,true),
  (2025,'diploma','Thesis/Project Supervision',10000,false),
  (2025,'bachelor','Thesis/Project Supervision',15000,false),
  (2025,'master','Thesis/Project Supervision',20000,false),
  (2025,'phd','Thesis/Project Supervision',30000,false),
  (2025,'bachelor','Internship/Practicum',10000,false),
  (2025,'master','Internship/Practicum',15000,false),
  (2025,'phd','Internship/Practicum',25000,false),
  (2025,'certificate','Orientation to Ministry',5000,false),
  (2025,'diploma','Orientation to Ministry',5000,false),
  (2025,'certificate','Exam Fee (per semester)',1000,true),
  (2025,'diploma','Exam Fee (per semester)',1000,true),
  (2025,'bachelor','Exam Fee (per semester)',1500,true),
  (2025,'master','Exam Fee (per semester)',2000,true),
  (2025,'phd','Exam Fee (per semester)',3000,true),
  (2025,'certificate','Professional Certificates',10000,false),
  (2025,'diploma','Professional Certificates',10000,false),
  (2025,'bachelor','Professional Certificates',10000,false),
  (2025,'master','Professional Certificates',10000,false),
  (2025,'phd','Professional Certificates',10000,false),
  (2025,'certificate','License (Chaplain/Ordination)',20000,false),
  (2025,'diploma','License (Chaplain/Ordination)',20000,false),
  (2025,'bachelor','License (Chaplain/Ordination)',20000,false),
  (2025,'master','License (Chaplain/Ordination)',40000,false),
  (2025,'phd','License (Chaplain/Ordination)',60000,false),
  (2025,'certificate','Affiliate Certificate (optional)',50,false),
  (2025,'diploma','Affiliate Certificate (optional)',80,false),
  (2025,'bachelor','Affiliate Certificate (optional)',100,false),
  (2025,'master','Affiliate Certificate (optional)',120,false),
  (2025,'phd','Affiliate Certificate (optional)',200,false)
) as v(year, programme_level, fee_type, amount_ngn, campus_only)
on conflict (year, programme_level, fee_type) do nothing;

update public.fee_schedule set currency = 'USD' where fee_type like 'Affiliate%';

insert into public.scholarships(name, criteria, percent) values
  ('Interfaith Leadership Scholarship','Demonstrated commitment to interfaith work - 50% of maintenance fees', 50),
  ('Ekiti State Resident Scholarship','Resident of Ekiti State - 25% of maintenance fees', 25),
  ('Women in Religious Leadership','Female student in any program - 50% of maintenance fees', 50),
  ('Chaplaincy Service Scholarship','Currently serving as chaplain - 75% of maintenance fees', 75),
  ('Merit Scholarship','CGPA 3.5+ after first year (subsequent years) - 100% of maintenance fees', 100)
on conflict (name) do nothing;

-- ============================================================
-- 20. STORAGE: application document policies (signed URLs for
--     admissions/super_admin; anon upload to pending/ only)
-- ============================================================
do $$
begin
  create policy "anon upload pending" on storage.objects for insert to anon
    with check (bucket_id = 'application-documents' and (storage.foldername(name))[1] = 'pending');
exception when duplicate_object then null; when undefined_table then null;
  when insufficient_privilege then null; when others then null; end $$;
do $$
begin
  create policy "staff read docs" on storage.objects for select to authenticated
    using (bucket_id = 'application-documents' and public.has_role(VARIADIC ARRAY['super_admin','admissions']));
exception when duplicate_object then null; when undefined_table then null;
  when insufficient_privilege then null; when others then null; end $$;
do $$
begin
  create policy "staff manage docs" on storage.objects for all to authenticated
    using (bucket_id = 'application-documents' and public.has_role(VARIADIC ARRAY['super_admin','admissions']))
    with check (bucket_id = 'application-documents' and public.has_role(VARIADIC ARRAY['super_admin','admissions']));
exception when duplicate_object then null; when undefined_table then null;
  when insufficient_privilege then null; when others then null; end $$;

-- ============================================================
-- 21. FIRST SUPER ADMIN (run manually - see docs/SETUP.md):
--   update public.profiles set role='super_admin' where lower(email)='you@example.com';
-- ============================================================


-- ============================================================
-- 003_admissions_flow.sql
-- Step 3 of the admin build: application status workflow (Â§2.2)
-- and audit-log columns the dashboard writes/reads.
--
-- Idempotent: safe to re-run. Regenerate supabase/setup.sql as
-- 001 + 002 + 003 after applying.
-- ============================================================

-- ------------------------------------------------------------
-- 1. AUDIT LOG: human-readable detail + actor email
--    (audit_log.actor stays the auth uid; the dashboard knows the
--    actor by e-mail, so keep both. Client inserts are allowed for
--    staff only â€” see the insert policy below.)
-- ------------------------------------------------------------
alter table public.audit_log add column if not exists detail text;
alter table public.audit_log add column if not exists actor_email text;

drop policy if exists audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert
  with check (public.is_admin());

-- ------------------------------------------------------------
-- 2. SET_APPLICATION_STATUS â€” the admissions workflow RPC
--    Accepts either the display label ('Under review') or the
--    stored value ('under_review'); normalises to the CHECK list:
--      received, under_review, documents_needed, interview,
--      offer_accepted, waitlisted, admitted, not_admitted, denied
--    'admitted' is refused here: admitting must go through
--    admit_application(), which also creates the student record.
--    Denial (Â§2.2) records the classification, the one-year
--    re-application bar and the decision date.
-- ------------------------------------------------------------
create or replace function public.set_application_status(
  ref_input text,
  status_input text,
  note_input text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_rec record;
  v_app_id uuid;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions']) then
    raise exception 'Not authorized';
  end if;

  v_status := lower(replace(trim(coalesce(status_input,'')), ' ', '_'));

  if v_status = 'admitted' then
    raise exception 'Use admit_application() to admit an application â€” it also creates the student record';
  end if;

  if v_status not in ('received','under_review','documents_needed','interview',
                      'offer_accepted','waitlisted','not_admitted','denied') then
    raise exception 'Invalid status: %', status_input;
  end if;

  select * into v_rec from public.applications
  where reference = upper(trim(ref_input))
  for update;
  if not found then
    raise exception 'Application % not found', ref_input;
  end if;

  update public.applications set
    status = v_status,
    updated_at = now(),
    -- Â§2.2 denial: classified as denied, may reapply after one year.
    admission_classification = case when v_status = 'denied' then 'denied'
                                    else admission_classification end,
    classification_notes = case when v_status = 'denied' and note_input is not null
                                then note_input else classification_notes end,
    denied_until = case when v_status = 'denied'
                        then now() + interval '1 year' else denied_until end,
    decided_at = case when v_status in ('denied','not_admitted') then now()
                      else decided_at end,
    decided_by = case when v_status in ('denied','not_admitted') then auth.uid()
                      else decided_by end
  where id = v_rec.id
  returning id into v_app_id;

  insert into public.application_events(application_id, from_status, to_status, note, actor_id)
  values (v_app_id, v_rec.status, v_status, nullif(trim(coalesce(note_input,'')),''), auth.uid());

  return jsonb_build_object(
    'reference', v_rec.reference,
    'from_status', v_rec.status,
    'status', v_status,
    'denied_until', case when v_status = 'denied' then now() + interval '1 year' else null end
  );
end; $$;

grant execute on function public.set_application_status(text, text, text) to authenticated;

-- ------------------------------------------------------------
-- 3. SITE SETTINGS: student id format key (Admit uses it).
--    generate_student_id() reads value->>'format'.
-- ------------------------------------------------------------
insert into public.site_settings(key, value)
values ('student_id_format', '{"format":"CCT/{YYYY}/{SEQ}"}'::jsonb)
on conflict (key) do nothing;

-- ============================================================
-- CCTSRC 004 - Self-service account deletion + order payment
-- hardening (idempotent: safe to re-run).
-- ============================================================

-- 1. ACCOUNT DELETION
--    The browser cannot remove an auth.users row, so the client calls this
--    function. Without it, "Delete account" in the portal could only sign the
--    user out while leaving the account (and its data) intact.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Money must be reconciled before an account disappears: an active balance
  -- hold blocks deletion and the student is told to contact the bursary.
  if exists (
    select 1 from public.student_holds h
    where h.user_id = uid and h.active
  ) then
    raise exception 'Account has an outstanding hold; contact the bursary';
  end if;

  -- Cascades to profiles, orders, course_access, progress, quiz, study days.
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;

-- 2. ORDERS: a self-service checkout cannot claim to be paid.
--    Students may insert their own order rows, but with no payment gateway
--    integrated the only honest state is 'demo'. Staff set real states.
create or replace function public.enforce_self_service_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new; -- trusted context: SQL editor / service role
  end if;

  if not public.has_role(VARIADIC array['super_admin', 'finance']) then
    if new.user_id is distinct from auth.uid() then
      raise exception 'Orders may only be created for your own account';
    end if;
    new.payment_status := 'demo';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_orders_self_service on public.orders;
create trigger trg_orders_self_service
  before insert or update on public.orders
  for each row execute function public.enforce_self_service_order();


-- ===== Included from migrations/004_students_claim_flow.sql =====
-- ============================================================
-- 004_students_claim_flow.sql
-- Admit-to-student-record fix (checklist 71/73) with claim-code linking.
-- Idempotent and safe to re-run. Append into supabase/setup.sql for new envs.
-- ============================================================

-- Students table independent of auth (admitted records exist before account linkage)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_id text not null unique,
  application_id uuid unique references public.applications(id) on delete set null,
  full_name text not null default '',
  email text not null default '',
  programme_id uuid references public.programmes(id) on delete set null,
  level text,
  track text not null default 'residential' check (track in ('residential','distance')),
  status text not null default 'active' check (status in ('active','interrupted','inactive','withdrawn','graduated','dismissed')),
  linked_user_id uuid unique references auth.users(id) on delete set null,
  claim_code_hash text,
  claim_code_expires_at timestamptz,
  claim_attempts int not null default 0,
  claim_locked_until timestamptz,
  advisor text,
  study_mode text default 'full_time' check (study_mode in ('full_time','part_time')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists students_email_idx on public.students (lower(email));
create index if not exists students_linked_user_idx on public.students (linked_user_id);
create index if not exists students_application_idx on public.students (application_id);
drop trigger if exists trg_students_updated on public.students;
create trigger trg_students_updated before update on public.students for each row execute function public.set_updated_at();

-- Helper: find a verified auth user/profile for an email (never auto-link unverified)
create or replace function public.verified_profile_for_email(p_email text)
returns uuid language sql stable security definer set search_path = public as $$
  select p.id
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.email) = lower(trim(p_email))
    and u.email_confirmed_at is not null
  order by u.created_at asc
  limit 1;
$$;

-- Claim code generation (returns plaintext once; stores hash)
create or replace function public.issue_student_claim_code(p_student uuid, p_regenerate boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_rec record;
  v_code text;
  v_hash text;
  v_expires timestamptz;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions']) then
    raise exception 'Not authorized';
  end if;
  select * into v_rec from public.students where id = p_student for update;
  if not found then raise exception 'Student record not found'; end if;
  if v_rec.linked_user_id is not null and not p_regenerate then
    return jsonb_build_object('linked', true, 'student_id', v_rec.student_id);
  end if;
  v_code := upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10));
  v_hash := encode(extensions.digest(v_code || ':' || v_rec.student_id, 'sha256'), 'hex');
  v_expires := now() + interval '14 days';
  update public.students set
    claim_code_hash = v_hash,
    claim_code_expires_at = v_expires,
    claim_attempts = 0,
    claim_locked_until = null,
    linked_user_id = case when p_regenerate then null else linked_user_id end,
    updated_at = now()
  where id = p_student;
  if p_regenerate then
    -- if unlinking during regenerate, clear profile linkage markers for previous user
    if v_rec.linked_user_id is not null then
      update public.profiles set student_id = null where id = v_rec.linked_user_id and student_id = v_rec.student_id;
    end if;
  end if;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id, detail)
  values (auth.uid(), null, case when p_regenerate then 'student.claim_regenerated' else 'student.claim_issued' end,
          'students', v_rec.student_id, jsonb_build_object('student_uuid', p_student)::text);
  return jsonb_build_object('linked', false, 'student_id', v_rec.student_id, 'claim_code', v_code, 'expires_at', v_expires);
end; $$;

-- Admit: always create student row + student ID + claim code (idempotent per application)
create or replace function public.admit_application(p_app_id uuid, p_classification text default 'unconditional', p_notes text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_rec record;
  v_student record;
  v_sid text;
  v_uid uuid;
  v_claim jsonb;
  v_prog_id uuid;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions']) then
    raise exception 'Not authorized';
  end if;
  if p_classification not in ('unconditional','provisional','conditional') then
    raise exception 'Invalid classification';
  end if;
  select * into v_rec from public.applications where id = p_app_id for update;
  if not found then raise exception 'Application not found'; end if;

  -- idempotent: one student per application
  select * into v_student from public.students where application_id = p_app_id for update;
  if found then
    v_sid := v_student.student_id;
  else
    v_sid := public.generate_student_id();
    select p.id into v_prog_id from public.programmes p
      where lower(p.level::text) = lower(coalesce(v_rec.programme_level,''))
      order by p.created_at asc limit 1;
    insert into public.students (student_id, application_id, full_name, email, programme_id, level, status)
    values (v_sid, p_app_id, coalesce(v_rec.name,''), lower(coalesce(v_rec.email,'')), v_prog_id, v_rec.programme_level, 'active')
    returning * into v_student;
  end if;

  update public.applications set
    status = 'admitted',
    admission_classification = p_classification,
    classification_notes = p_notes,
    decided_at = coalesce(decided_at, now()),
    decided_by = coalesce(decided_by, auth.uid()),
    updated_at = now()
  where id = p_app_id;

  -- Link immediately only if a verified profile exists with the same email
  v_uid := public.verified_profile_for_email(v_rec.email);
  if v_uid is not null and v_student.linked_user_id is null then
    update public.students set linked_user_id = v_uid, claim_code_hash = null, claim_code_expires_at = null, claim_attempts = 0, claim_locked_until = null
      where id = v_student.id;
    update public.profiles set student_id = coalesce(student_id, v_sid) where id = v_uid and student_id is null;
    update public.applications set linked_user_id = v_uid where id = p_app_id;
  end if;

  insert into public.application_events(application_id, from_status, to_status, note, actor_id)
  values (p_app_id, v_rec.status, 'admitted', p_classification || coalesce(': ' || p_notes, ''), auth.uid())
  on conflict do nothing;

  if exists (select 1 from public.students s where s.id = v_student.id and s.linked_user_id is null) then
    v_claim := public.issue_student_claim_code(v_student.id, false);
  else
    v_claim := jsonb_build_object('linked', true, 'student_id', v_sid);
  end if;

  return jsonb_build_object(
    'student_id', v_sid,
    'student_uuid', v_student.id,
    'linked', coalesce((v_claim->>'linked')::boolean, false),
    'claim_code', v_claim->'claim_code',
    'claim_expires_at', v_claim->'expires_at',
    'classification', p_classification,
    'reference', v_rec.reference
  );
end; $$;
grant execute on function public.admit_application(uuid, text, text) to authenticated;

-- Claim/link: learner enters student_id + claim_code
create or replace function public.claim_student_record(p_student_id text, p_claim_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_rec record;
  v_hash text;
begin
  if v_uid is null then raise exception 'You must be signed in to link a student record'; end if;
  select * into v_rec from public.students where student_id = trim(p_student_id) for update;
  if not found then raise exception 'Student record not found or code invalid'; end if;
  if v_rec.linked_user_id = v_uid then
    return jsonb_build_object('linked', true, 'student_id', v_rec.student_id);
  end if;
  if v_rec.linked_user_id is not null then raise exception 'Student record is already linked'; end if;
  if v_rec.claim_locked_until is not null and v_rec.claim_locked_until > now() then
    raise exception 'Too many attempts. Try again later or contact admissions.';
  end if;
  if v_rec.claim_code_hash is null or v_rec.claim_code_expires_at is null or v_rec.claim_code_expires_at < now() then
    raise exception 'Claim code is expired or invalid. Contact admissions to regenerate it.';
  end if;
  v_hash := encode(extensions.digest(upper(trim(p_claim_code)) || ':' || v_rec.student_id, 'sha256'), 'hex');
  if v_hash <> v_rec.claim_code_hash then
    update public.students set
      claim_attempts = claim_attempts + 1,
      claim_locked_until = case when claim_attempts + 1 >= 5 then now() + interval '30 minutes' else claim_locked_until end
    where id = v_rec.id;
    raise exception 'Claim code is invalid';
  end if;
  -- prevent linking if another student already linked to this user
  if exists (select 1 from public.students s where s.linked_user_id = v_uid and s.id <> v_rec.id) then
    raise exception 'This account is already linked to a student record';
  end if;
  update public.students set
    linked_user_id = v_uid,
    claim_code_hash = null,
    claim_code_expires_at = null,
    claim_attempts = 0,
    claim_locked_until = null,
    updated_at = now()
  where id = v_rec.id;
  update public.profiles set student_id = v_rec.student_id where id = v_uid and student_id is null;
  if v_rec.application_id is not null then
    update public.applications set linked_user_id = v_uid where id = v_rec.application_id;
  end if;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id, detail)
  values (v_uid, null, 'student.claim_link', 'students', v_rec.student_id, null);
  return jsonb_build_object('linked', true, 'student_id', v_rec.student_id);
end; $$;
grant execute on function public.claim_student_record(text, text) to authenticated;

create or replace function public.regenerate_student_claim_code(p_student uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return public.issue_student_claim_code(p_student, true);
end; $$;
grant execute on function public.regenerate_student_claim_code(uuid) to authenticated;

create or replace function public.admin_link_student(p_student uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_rec record;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions','registrar']) then raise exception 'Not authorized'; end if;
  select * into v_rec from public.students where id = p_student for update;
  if not found then raise exception 'Student record not found'; end if;
  update public.students set linked_user_id = p_user, claim_code_hash = null, claim_code_expires_at = null, claim_attempts = 0, claim_locked_until = null where id = p_student;
  update public.profiles set student_id = v_rec.student_id where id = p_user and student_id is null;
  if v_rec.application_id is not null then update public.applications set linked_user_id = p_user where id = v_rec.application_id; end if;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id, detail)
  values (auth.uid(), null, 'student.admin_link', 'students', v_rec.student_id, p_user::text);
  return jsonb_build_object('linked', true, 'student_id', v_rec.student_id);
end; $$;
grant execute on function public.admin_link_student(uuid, uuid) to authenticated;

create or replace function public.admin_unlink_student(p_student uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_rec record;
begin
  if not public.has_role(VARIADIC ARRAY['super_admin','admissions','registrar']) then raise exception 'Not authorized'; end if;
  select * into v_rec from public.students where id = p_student for update;
  if not found then raise exception 'Student record not found'; end if;
  if v_rec.linked_user_id is not null then
    update public.profiles set student_id = null where id = v_rec.linked_user_id and student_id = v_rec.student_id;
  end if;
  update public.students set linked_user_id = null where id = p_student;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id, detail)
  values (auth.uid(), null, 'student.admin_unlink', 'students', v_rec.student_id, null);
  return jsonb_build_object('linked', false, 'student_id', v_rec.student_id);
end; $$;
grant execute on function public.admin_unlink_student(uuid) to authenticated;

-- RLS: learners see student data only where linked_user_id = auth.uid()
alter table public.students enable row level security;
drop policy if exists students_read on public.students;
create policy students_read on public.students for select using (
  public.has_role(VARIADIC ARRAY['super_admin','registrar','admissions','finance'])
  or (public.has_role(VARIADIC ARRAY['lecturer']) and exists (
      select 1 from public.grades g join public.unit_lecturers ul on ul.unit_id = g.unit_id
      where g.user_id = students.linked_user_id and ul.lecturer_id = auth.uid()
  ))
  or linked_user_id = auth.uid()
);
drop policy if exists students_write_staff on public.students;
create policy students_write_staff on public.students for all using (
  public.has_role(VARIADIC ARRAY['super_admin','registrar','admissions'])
) with check (
  public.has_role(VARIADIC ARRAY['super_admin','registrar','admissions'])
);



-- ===== Included from migrations/005_allow_claim_profile_link.sql =====



-- ===== Included from migrations/005_allow_claim_profile_link.sql =====
-- Patch: allow self-service claim to set own student_id from null (controlled by claim_student_record RPC)
create or replace function public.prevent_profile_privilege_escalation() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor_role text;
begin
  if tg_op = 'UPDATE' then
    select role into actor_role from public.profiles where id = auth.uid();
    if new.role is distinct from old.role then
      if auth.uid() is not null and (actor_role is distinct from 'super_admin' or auth.uid() = new.id) then
        raise exception 'Roles can only be assigned by a super admin (not by yourself)';
      end if;
    end if;
    if (new.academic_status is distinct from old.academic_status
        or new.academic_status_reason is distinct from old.academic_status_reason
        or new.advisor is distinct from old.advisor
        or new.study_mode is distinct from old.study_mode) then
      if auth.uid() is not null and (actor_role is null or actor_role not in ('super_admin','registrar')) then
        raise exception 'Not allowed to change protected profile fields';
      end if;
    end if;
    if (new.student_id is distinct from old.student_id
        or new.programme_id is distinct from old.programme_id
        or new.track is distinct from old.track) then
      -- admissions/registrar/super_admin may set linkage/admission fields (2.2)
      -- learner may set their own student_id once during verified claim flow (null -> value), enforced by claim_student_record RPC
      if auth.uid() is not null and not (actor_role in ('super_admin','registrar','admissions')
        or (new.id = auth.uid() and old.student_id is null and new.student_id is not null
            and new.programme_id is not distinct from old.programme_id
            and new.track is not distinct from old.track)) then
        raise exception 'Not allowed to change protected profile fields';
      end if;
    end if;
  end if;
  return new;
end;
$$;



-- ===== Included from migrations/006_voice_read_aloud.sql =====
-- Phase 3: read-aloud player support (pronunciations + per-course voice flag).

alter table public.courses
  add column if not exists voice_enabled boolean not null default true;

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

create unique index if not exists pronunciations_term_lower_uidx
  on public.pronunciations (lower(term));

drop trigger if exists trg_pronunciations_updated on public.pronunciations;
create trigger trg_pronunciations_updated
  before update on public.pronunciations
  for each row execute function public.set_updated_at();

alter table public.pronunciations enable row level security;

drop policy if exists pronunciations_read on public.pronunciations;
create policy pronunciations_read on public.pronunciations
  for select using (true);

drop policy if exists pronunciations_write on public.pronunciations;
create policy pronunciations_write on public.pronunciations
  for all
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

drop trigger if exists trg_audit_pronunciations on public.pronunciations;
create trigger trg_audit_pronunciations
  after insert or update or delete on public.pronunciations
  for each row execute function public.log_audit();


-- ===== Included from migrations/007_course_cms_server_backed.sql =====
-- Server-backed short-course CMS: stable IDs, draft/published status,
-- optimistic locking/versioning, lesson version history, and RLS.
-- Additive and idempotent. Safe to re-run.

alter table public.courses add column if not exists external_id text;
alter table public.courses add column if not exists status text;
alter table public.courses add column if not exists updated_by uuid references auth.users(id) on delete set null;
alter table public.courses add column if not exists version integer not null default 1;

update public.courses
set status = case when coalesce(is_published, false) then 'published' else 'draft' end
where status is null;

alter table public.courses alter column status set default 'draft';
alter table public.courses alter column status set not null;
alter table public.courses drop constraint if exists courses_status_check;
alter table public.courses add constraint courses_status_check check (status in ('draft','published'));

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

create unique index if not exists courses_external_id_uidx on public.courses (external_id) where external_id is not null;
create unique index if not exists courses_slug_uidx on public.courses (slug);

alter table public.chapters add column if not exists external_id text;
alter table public.chapters add column if not exists updated_at timestamptz not null default now();
alter table public.chapters add column if not exists updated_by uuid references auth.users(id) on delete set null;
create unique index if not exists chapters_course_external_id_uidx on public.chapters (course_id, external_id) where external_id is not null;
create index if not exists chapters_course_position_idx on public.chapters (course_id, position, id);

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

drop policy if exists courses_public_read on public.courses;
create policy courses_read on public.courses for select using (
  status = 'published'
  or public.is_admin()
  or public.has_role(VARIADIC ARRAY['super_admin','content_editor'])
);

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

drop policy if exists lesson_versions_read on public.lesson_versions;
create policy lesson_versions_read on public.lesson_versions for select
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));
drop policy if exists lesson_versions_write on public.lesson_versions;
create policy lesson_versions_write on public.lesson_versions for insert
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor']));

create or replace function public.is_course_slug_available(p_slug text, p_exclude_external_id text default null)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.courses c
    where lower(c.slug) = lower(trim(p_slug))
      and (p_exclude_external_id is null or c.external_id is distinct from p_exclude_external_id)
  );
$$;

-- ===== Included from migrations/008_course_archive_soft_delete.sql =====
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


-- ===== Included from migrations/009_ai_lesson_tutor.sql =====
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



-- ============================================================
-- 010_server_backed_entitlements.sql
-- Canonical server-backed entitlements: enroll_free_course + checkout_demo RPCs.
-- Additive and idempotent. Staging only; safe to re-run. No destructive resets.
-- ============================================================

-- Helper: compute coupon discount from DB values only
create or replace function public.compute_coupon_discount(p_subtotal numeric, p_type text, p_value numeric)
returns numeric
language sql
immutable
as $$
  select case
    when p_type = 'percent' then round(greatest(0, p_subtotal * coalesce(p_value,0)))
    when p_type = 'flat' then least(greatest(0, p_subtotal), greatest(0, coalesce(p_value,0)))
    when p_type = 'free' then greatest(0, p_subtotal)
    else 0
  end;
$$;

-- Free enrollment: grants course_access(source='free_enroll') for published, non-archived, free courses.
create or replace function public.enroll_free_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course record;
  v_existing uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select id, title, slug, status, is_published, price_ngn, ever_published
  into v_course
  from public.courses
  where id = p_course_id;

  if not found then
    raise exception 'Course not found' using errcode = 'P0002';
  end if;

  if v_course.status = 'archived' or coalesce(v_course.is_published, false) = false or v_course.status <> 'published' then
    raise exception 'Course is not available for enrollment' using errcode = 'P0001';
  end if;

  if coalesce(v_course.price_ngn, 0) <> 0 then
    raise exception 'This course requires purchase' using errcode = 'P0001';
  end if;

  select id into v_existing from public.course_access where user_id = v_uid and course_id = v_course.id;
  if v_existing is not null then
    return jsonb_build_object(
      'ok', true,
      'alreadyEnrolled', true,
      'courseId', v_course.id,
      'courseTitle', v_course.title,
      'source', 'free_enroll'
    );
  end if;

  insert into public.course_access (user_id, course_id, source, reason)
  values (v_uid, v_course.id, 'free_enroll', 'Free course enrollment')
  on conflict (user_id, course_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'alreadyEnrolled', false,
    'courseId', v_course.id,
    'courseTitle', v_course.title,
    'source', 'free_enroll'
  );
end;
$$;

revoke all on function public.enroll_free_course(uuid) from public;
grant execute on function public.enroll_free_course(uuid) to authenticated;

-- Demo checkout: server computes prices/totals, validates coupon, writes order+items+access.
-- p_items: jsonb array of objects { "course_id": "<uuid>" }
create or replace function public.checkout_demo(p_items jsonb, p_coupon_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_course_id uuid;
  v_course record;
  v_coupon record;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
  v_order_id uuid;
  v_reference text;
  v_items jsonb := '[]'::jsonb;
  v_granted jsonb := '[]'::jsonb;
  v_already_owned int := 0;
  v_to_purchase int := 0;
  v_price numeric;
  v_has_access boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items' using errcode = '22023';
  end if;

  -- Build normalized purchase set (dedupe by course_id)
  create temporary table tmp_checkout_items (
    course_id uuid primary key,
    title text not null,
    price_ngn numeric not null
  ) on commit drop;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    begin
      v_course_id := (v_item->>'course_id')::uuid;
    exception when others then
      raise exception 'Invalid course id' using errcode = '22023';
    end;

    select id, title, slug, status, is_published, price_ngn
    into v_course
    from public.courses
    where id = v_course_id;

    if not found then
      raise exception 'Course not found: %', v_course_id using errcode = 'P0002';
    end if;
    if v_course.status = 'archived' or coalesce(v_course.is_published,false) = false or v_course.status <> 'published' then
      raise exception 'Course is not available: %', v_course.title using errcode = 'P0001';
    end if;

    v_price := greatest(0, coalesce(v_course.price_ngn, 0));
    insert into tmp_checkout_items (course_id, title, price_ngn)
    values (v_course.id, v_course.title, v_price)
    on conflict (course_id) do nothing;
  end loop;

  -- Remove already-owned courses (idempotent)
  for v_course in select t.course_id, t.title, t.price_ngn from tmp_checkout_items t
  loop
    select exists(select 1 from public.course_access ca where ca.user_id = v_uid and ca.course_id = v_course.course_id) into v_has_access;
    if v_has_access then
      v_already_owned := v_already_owned + 1;
      delete from tmp_checkout_items where course_id = v_course.course_id;
    end if;
  end loop;

  select count(*) into v_to_purchase from tmp_checkout_items;
  if v_to_purchase = 0 then
    return jsonb_build_object(
      'ok', true,
      'alreadyOwned', true,
      'orderId', null,
      'reference', null,
      'subtotal', 0,
      'discount', 0,
      'total', 0,
      'paymentStatus', 'demo',
      'items', '[]'::jsonb,
      'message', 'You already have access to the selected course(s).'
    );
  end if;

  select coalesce(sum(price_ngn),0) into v_subtotal from tmp_checkout_items;

  -- Coupon validation (server-side only)
  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select id, code, type, value, min_cart, expires_at, active
    into v_coupon
    from public.coupons
    where upper(code) = upper(btrim(p_coupon_code))
    limit 1;

    if not found then
      raise exception 'Invalid coupon code' using errcode = 'P0001';
    end if;
    if coalesce(v_coupon.active,false) = false then
      raise exception 'Coupon is not active' using errcode = 'P0001';
    end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      raise exception 'Coupon has expired' using errcode = 'P0001';
    end if;
    if v_coupon.min_cart is not null and v_subtotal < v_coupon.min_cart then
      raise exception 'Coupon minimum cart not met' using errcode = 'P0001';
    end if;
    v_discount := public.compute_coupon_discount(v_subtotal, v_coupon.type::text, v_coupon.value);
  end if;

  v_total := greatest(0, v_subtotal - v_discount);
  v_reference := 'CCT-DEMO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));

  insert into public.orders (user_id, reference, subtotal, discount, total, coupon_code, payment_status, method, customer)
  values (
    v_uid,
    v_reference,
    v_subtotal,
    v_discount,
    v_total,
    case when v_coupon.code is null then null else v_coupon.code end,
    'demo',
    'demo',
    jsonb_build_object('userId', v_uid)
  )
  returning id into v_order_id;

  for v_course in select course_id, title, price_ngn from tmp_checkout_items order by title
  loop
    insert into public.order_items (order_id, course_id, title, price_ngn)
    values (v_order_id, v_course.course_id, v_course.title, v_course.price_ngn);

    insert into public.course_access (user_id, course_id, source, reason)
    values (v_uid, v_course.course_id, 'purchase', 'Demo checkout ' || v_reference)
    on conflict (user_id, course_id) do nothing;

    v_items := v_items || jsonb_build_object('courseId', v_course.course_id, 'title', v_course.title, 'priceNGN', v_course.price_ngn);
    v_granted := v_granted || to_jsonb(v_course.course_id::text);
  end loop;

  return jsonb_build_object(
    'ok', true,
    'alreadyOwned', false,
    'orderId', v_order_id,
    'reference', v_reference,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total,
    'paymentStatus', 'demo',
    'couponCode', case when v_coupon.code is null then null else v_coupon.code end,
    'items', v_items,
    'grantedCourseIds', v_granted,
    'message', 'Demo checkout complete. Access granted.'
  );
end;
$$;

revoke all on function public.checkout_demo(jsonb, text) from public;
grant execute on function public.checkout_demo(jsonb, text) to authenticated;

-- Optional: allow authenticated users to read their own access by course_id quickly (policy already exists)
-- No destructive changes; orders/order_items direct insert policies remain as-is for backward compat, but canonical UI uses RPCs.



-- ============================================================
-- 011_fix_checkout_demo_coupon_null.sql
-- Fix: checkout_demo referenced v_coupon record when no coupon supplied.
-- Additive/idempotent; safe to re-run.
-- ============================================================

create or replace function public.checkout_demo(p_items jsonb, p_coupon_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_course_id uuid;
  v_course record;
  v_coupon record;
  v_coupon_code text := null;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
  v_order_id uuid;
  v_reference text;
  v_items jsonb := '[]'::jsonb;
  v_granted jsonb := '[]'::jsonb;
  v_already_owned int := 0;
  v_to_purchase int := 0;
  v_price numeric;
  v_has_access boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items' using errcode = '22023';
  end if;

  create temporary table tmp_checkout_items (
    course_id uuid primary key,
    title text not null,
    price_ngn numeric not null
  ) on commit drop;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    begin
      v_course_id := (v_item->>'course_id')::uuid;
    exception when others then
      raise exception 'Invalid course id' using errcode = '22023';
    end;

    select id, title, slug, status, is_published, price_ngn
    into v_course
    from public.courses
    where id = v_course_id;

    if not found then
      raise exception 'Course not found: %', v_course_id using errcode = 'P0002';
    end if;
    if v_course.status = 'archived' or coalesce(v_course.is_published,false) = false or v_course.status <> 'published' then
      raise exception 'Course is not available: %', v_course.title using errcode = 'P0001';
    end if;

    v_price := greatest(0, coalesce(v_course.price_ngn, 0));
    insert into tmp_checkout_items (course_id, title, price_ngn)
    values (v_course.id, v_course.title, v_price)
    on conflict (course_id) do nothing;
  end loop;

  for v_course in select t.course_id, t.title, t.price_ngn from tmp_checkout_items t
  loop
    select exists(select 1 from public.course_access ca where ca.user_id = v_uid and ca.course_id = v_course.course_id) into v_has_access;
    if v_has_access then
      v_already_owned := v_already_owned + 1;
      delete from tmp_checkout_items where course_id = v_course.course_id;
    end if;
  end loop;

  select count(*) into v_to_purchase from tmp_checkout_items;
  if v_to_purchase = 0 then
    return jsonb_build_object(
      'ok', true,
      'alreadyOwned', true,
      'orderId', null,
      'reference', null,
      'subtotal', 0,
      'discount', 0,
      'total', 0,
      'paymentStatus', 'demo',
      'items', '[]'::jsonb,
      'message', 'You already have access to the selected course(s).'
    );
  end if;

  select coalesce(sum(price_ngn),0) into v_subtotal from tmp_checkout_items;

  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select id, code, type, value, min_cart, expires_at, active
    into v_coupon
    from public.coupons
    where upper(code) = upper(btrim(p_coupon_code))
    limit 1;

    if not found then
      raise exception 'Invalid coupon code' using errcode = 'P0001';
    end if;
    if coalesce(v_coupon.active,false) = false then
      raise exception 'Coupon is not active' using errcode = 'P0001';
    end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      raise exception 'Coupon has expired' using errcode = 'P0001';
    end if;
    if v_coupon.min_cart is not null and v_subtotal < v_coupon.min_cart then
      raise exception 'Coupon minimum cart not met' using errcode = 'P0001';
    end if;
    v_discount := public.compute_coupon_discount(v_subtotal, v_coupon.type::text, v_coupon.value);
    v_coupon_code := v_coupon.code;
  end if;

  v_total := greatest(0, v_subtotal - v_discount);
  v_reference := 'CCT-DEMO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));

  insert into public.orders (user_id, reference, subtotal, discount, total, coupon_code, payment_status, method, customer)
  values (
    v_uid,
    v_reference,
    v_subtotal,
    v_discount,
    v_total,
    v_coupon_code,
    'demo',
    'demo',
    jsonb_build_object('userId', v_uid)
  )
  returning id into v_order_id;

  for v_course in select course_id, title, price_ngn from tmp_checkout_items order by title
  loop
    insert into public.order_items (order_id, course_id, title, price_ngn)
    values (v_order_id, v_course.course_id, v_course.title, v_course.price_ngn);

    insert into public.course_access (user_id, course_id, source, reason)
    values (v_uid, v_course.course_id, 'purchase', 'Demo checkout ' || v_reference)
    on conflict (user_id, course_id) do nothing;

    v_items := v_items || jsonb_build_object('courseId', v_course.course_id, 'title', v_course.title, 'priceNGN', v_course.price_ngn);
    v_granted := v_granted || to_jsonb(v_course.course_id::text);
  end loop;

  return jsonb_build_object(
    'ok', true,
    'alreadyOwned', false,
    'orderId', v_order_id,
    'reference', v_reference,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total,
    'paymentStatus', 'demo',
    'couponCode', v_coupon_code,
    'items', v_items,
    'grantedCourseIds', v_granted,
    'message', 'Demo checkout complete. Access granted.'
  );
end;
$$;

revoke all on function public.checkout_demo(jsonb, text) from public;
grant execute on function public.checkout_demo(jsonb, text) to authenticated;



-- ============================================================
-- 012_orders_items_finance_write.sql
-- Allow finance/super_admin to manage orders/order_items (money-adjacent).
-- Additive/idempotent; safe to re-run.
-- ============================================================

drop policy if exists orders_write on public.orders;
create policy orders_write on public.orders for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));

drop policy if exists order_items_write on public.order_items;
create policy order_items_write on public.order_items for all
  using (public.has_role(VARIADIC ARRAY['super_admin','finance']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','finance']));


-- ===== Included from migrations/013_phase8a_course_meta_and_notes.sql =====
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


-- ===== Included from migrations/014_diagram_storage.sql =====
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


-- ===== Included from migrations/015_phase8b_certificates_and_admin.sql =====
-- Phase 8B: server-backed certificates, admin KPIs/ledger/inspector RPCs, donations.
-- Additive only; H6-flagged records are never touched.

-- 1. Certificate settings on courses --------------------------------------
alter table public.courses alter column certificate_enabled set default false;
alter table public.courses add column if not exists certificate_pass_mark int not null default 70
  check (certificate_pass_mark between 0 and 100);

-- 2. Certificates ---------------------------------------------------------
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  credential_code text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  course_title_snapshot text not null,
  learner_name_snapshot text not null,
  score numeric not null,
  pass_mark_snapshot int not null,
  completed_at timestamptz not null,
  issued_at timestamptz not null default now(),
  status text not null default 'valid' check (status in ('valid','revoked')),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  revoked_reason text,
  show_score boolean not null default false,
  unique (user_id, course_id)
);
create index if not exists certificates_user_idx on public.certificates(user_id);
create index if not exists certificates_status_idx on public.certificates(status);

alter table public.certificates enable row level security;
drop policy if exists certificates_learner_read on public.certificates;
create policy certificates_learner_read on public.certificates for select using (auth.uid() = user_id);
drop policy if exists certificates_staff_read on public.certificates;
create policy certificates_staff_read on public.certificates for select
  using (public.has_role(VARIADIC ARRAY['registrar','super_admin']));
-- No INSERT/UPDATE/DELETE policies: all writes go through RPCs.

-- 3. Donations (manually recorded) ----------------------------------------
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_name text,
  amount numeric not null check (amount > 0),
  received_at date not null default current_date,
  reference text,
  method text not null default 'bank_transfer',
  status text not null default 'completed' check (status in ('completed','pending','refunded')),
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.donations enable row level security;
drop policy if exists donations_finance_read on public.donations;
create policy donations_finance_read on public.donations for select
  using (public.has_role(VARIADIC ARRAY['finance','super_admin']));
drop policy if exists donations_finance_write on public.donations;
create policy donations_finance_write on public.donations for all
  using (public.has_role(VARIADIC ARRAY['finance','super_admin']))
  with check (public.has_role(VARIADIC ARRAY['finance','super_admin']));

-- 4. Certificate eligibility ---------------------------------------------
create or replace function public.check_certificate_eligibility(p_course_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_pass int;
  v_enabled boolean;
  v_title text;
  v_total int := 0;
  v_done int := 0;
  v_missing jsonb := '[]'::jsonb;
  v_sum numeric := 0;
  v_chapters int := 0;
  v_score numeric;
begin
  if v_user is null then raise exception 'not authenticated'; end if;
  select certificate_pass_mark, certificate_enabled, title into v_pass, v_enabled, v_title
    from public.courses where id = p_course_id;
  if not found then return jsonb_build_object('eligible', false, 'error', 'course not found'); end if;
  if not coalesce(v_enabled,false) then
    return jsonb_build_object('eligible', false, 'enabled', false, 'courseTitle', v_title);
  end if;

  -- Chapters with no quiz still count as complete for scoring purposes.
  select count(*) into v_chapters from public.chapters where course_id = p_course_id;
  select coalesce(sum(chapter_score), 0) into v_sum from (
    select ch.id,
      coalesce((
        select avg(case when qa.correct then 100.0 else 0.0 end)
        from public.lessons l
        left join jsonb_array_elements(l.blocks) b on true
        left join public.quiz_attempts qa on qa.user_id = v_user
          and qa.quiz_id = b.value->'quiz'->>'id' and qa.checked
        where l.chapter_id = ch.id and b.value->>'type' = 'quiz'
      ), 100) as chapter_score
    from public.chapters ch where ch.course_id = p_course_id
  ) s;
  v_score := case when v_chapters > 0 then round(v_sum / v_chapters, 2) else 0 end;

  select count(*), count(*) filter (where coalesce(lp.completed,false)) into v_total, v_done
    from public.lessons l
    join public.chapters ch on ch.id = l.chapter_id and ch.course_id = p_course_id
    left join public.lesson_progress lp on lp.user_id = v_user and lp.course_id = p_course_id
      and lp.lesson_id = coalesce(l.external_id, l.id);

  select coalesce(jsonb_agg(jsonb_build_object('id', ch.id, 'title', ch.title)), '[]'::jsonb)
    into v_missing
    from public.chapters ch
    where ch.course_id = p_course_id and exists (
      select 1 from public.lessons l
      left join public.lesson_progress lp on lp.user_id = v_user and lp.course_id = p_course_id
        and lp.lesson_id = coalesce(l.external_id, l.id)
      where l.chapter_id = ch.id and not coalesce(lp.completed,false)
    );

  return jsonb_build_object(
    'eligible', (v_total > 0 and v_done = v_total and v_score >= v_pass),
    'enabled', true,
    'completedChapters', (select count(distinct ch.id) from public.chapters ch join public.lessons l on l.chapter_id=ch.id
      join public.lesson_progress lp on lp.user_id=v_user and lp.course_id=p_course_id and lp.lesson_id=coalesce(l.external_id,l.id) and lp.completed
      where ch.course_id=p_course_id),
    'totalChapters', (select count(*) from public.chapters where course_id=p_course_id),
    'completedLessons', v_done,
    'totalLessons', v_total,
    'score', v_score,
    'passMark', v_pass,
    'missingChapters', v_missing,
    'scoreNeeded', greatest(0, round(v_pass - v_score, 2)),
    'courseTitle', v_title
  );
end $$;
revoke all on function public.check_certificate_eligibility(uuid) from public;
grant execute on function public.check_certificate_eligibility(uuid) to authenticated;

-- 5. Issue certificate ----------------------------------------------------
create or replace function public.issue_certificate(p_course_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_elig jsonb;
  v_code text;
  v_row public.certificates%rowtype;
  v_name text;
begin
  if v_user is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.course_access where user_id = v_user and course_id = p_course_id) then
    return jsonb_build_object('ok', false, 'error', 'no course access');
  end if;
  select * into v_row from public.certificates where user_id = v_user and course_id = p_course_id and status = 'valid';
  if found then return jsonb_build_object('ok', true, 'code', v_row.credential_code, 'idempotent', true); end if;
  v_elig := public.check_certificate_eligibility(p_course_id);
  if not (v_elig->>'eligible')::boolean then return jsonb_build_object('ok', false, 'error', 'not eligible', 'details', v_elig); end if;
  select coalesce(nullif(trim(p.full_name),''), split_part(p.email,'@',1), 'Learner') into v_name
    from public.profiles p where p.id = v_user;
  loop
    v_code := 'CCT-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),1,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),5,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),9,4));
    exit when not exists (select 1 from public.certificates where credential_code = v_code);
  end loop;
  insert into public.certificates (credential_code, user_id, course_id, course_title_snapshot,
    learner_name_snapshot, score, pass_mark_snapshot, completed_at)
  values (v_code, v_user, p_course_id, v_elig->>'courseTitle', v_name,
    (v_elig->>'score')::numeric, (v_elig->>'passMark')::int, now())
  returning * into v_row;
  insert into public.audit_log (actor, action, entity, entity_id, after)
    values (v_user, 'certificate.issue', 'certificate', v_row.id::text, to_jsonb(v_row));
  return jsonb_build_object('ok', true, 'code', v_code, 'id', v_row.id);
end $$;
revoke all on function public.issue_certificate(uuid) from public;
grant execute on function public.issue_certificate(uuid) to authenticated;

-- 6. Public verification (limited fields only) ---------------------------
create or replace function public.verify_certificate(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v public.certificates%rowtype;
begin
  select * into v from public.certificates where upper(credential_code) = upper(trim(p_code));
  if not found then
    return jsonb_build_object('status','not_found','valid',false,'name','','courseTitle','','completedAt',null,'issuedAt',null,'score',null);
  end if;
  return jsonb_build_object(
    'status', case when v.status = 'revoked' then 'revoked' else 'valid' end,
    'valid', v.status = 'valid',
    'name', v.learner_name_snapshot,
    'courseTitle', v.course_title_snapshot,
    'completedAt', v.completed_at,
    'issuedAt', v.issued_at,
    'score', case when v.show_score then v.score else null end
  );
end $$;
revoke all on function public.verify_certificate(text) from public;
-- Public /verify must be status-only; anon uses verify_certificate_status instead.
grant execute on function public.verify_certificate(text) to authenticated;

-- 7. Staff revoke / reissue / score visibility ---------------------------
create or replace function public.revoke_certificate(p_id uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.certificates%rowtype;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then raise exception 'not authorized'; end if;
  if trim(coalesce(p_reason,'')) = '' then raise exception 'reason required'; end if;
  update public.certificates set status='revoked', revoked_at=now(), revoked_by=auth.uid(), revoked_reason=p_reason
    where id=p_id returning * into v;
  if not found then return jsonb_build_object('ok',false,'error','not found'); end if;
  insert into public.audit_log (actor,action,entity,entity_id,after)
    values (auth.uid(),'certificate.revoke','certificate',p_id::text, jsonb_build_object('reason',p_reason));
  return jsonb_build_object('ok',true,'status','revoked');
end $$;
revoke all on function public.revoke_certificate(uuid,text) from public;
grant execute on function public.revoke_certificate(uuid,text) to authenticated;

create or replace function public.reissue_certificate(p_id uuid, p_corrected_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.certificates%rowtype; v_code text;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then raise exception 'not authorized'; end if;
  if trim(coalesce(p_corrected_name,'')) = '' then raise exception 'corrected name required'; end if;
  select * into v from public.certificates where id=p_id;
  if not found then return jsonb_build_object('ok',false,'error','not found'); end if;
  loop
    v_code := 'CCT-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),1,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),5,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),9,4));
    exit when not exists (select 1 from public.certificates where credential_code=v_code);
  end loop;
  insert into public.certificates (credential_code,user_id,course_id,course_title_snapshot,learner_name_snapshot,
    score,pass_mark_snapshot,completed_at,issued_at,show_score)
  values (v_code,v.user_id,v.course_id,v.course_title_snapshot,p_corrected_name,v.score,v.pass_mark_snapshot,
    v.completed_at,now(),v.show_score);
  update public.certificates set status='revoked', revoked_at=now(), revoked_by=auth.uid(),
    revoked_reason='reissued' where id=p_id;
  insert into public.audit_log (actor,action,entity,entity_id,before,after)
    values (auth.uid(),'certificate.reissue','certificate',p_id::text,to_jsonb(v), jsonb_build_object('new_code',v_code));
  return jsonb_build_object('ok',true,'code',v_code);
end $$;
revoke all on function public.reissue_certificate(uuid,text) from public;
grant execute on function public.reissue_certificate(uuid,text) to authenticated;

create or replace function public.set_certificate_score_visibility(p_id uuid, p_show boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.certificates where id=p_id and user_id=auth.uid()) then
    raise exception 'not authorized';
  end if;
  update public.certificates set show_score=p_show where id=p_id;
  return jsonb_build_object('ok',true);
end $$;
revoke all on function public.set_certificate_score_visibility(uuid,boolean) from public;
grant execute on function public.set_certificate_score_visibility(uuid,boolean) to authenticated;

-- 8. Admin KPIs (period maths on the server) ------------------------------
create or replace function public.admin_kpis(p_period text default '30')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_days int;
  v_from timestamptz;
  v_prev_from timestamptz;
  v_money boolean;
  v_students int; v_students_prev int;
  v_active int; v_active_prev int;
  v_completed int; v_completed_prev int;
  v_payments numeric := 0; v_payments_prev numeric := 0;
  v_certs int; v_certs_prev int;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin','finance','content_editor']) then
    raise exception 'not authorized';
  end if;
  v_money := public.has_role(VARIADIC ARRAY['finance','super_admin']);
  v_days := case p_period when '7' then 7 when '90' then 90 else 30 end;
  if p_period = 'all' then
    v_from := '1970-01-01'::timestamptz; v_prev_from := '1970-01-01'::timestamptz;
  else
    v_from := now() - (v_days || ' days')::interval;
    v_prev_from := now() - (v_days * 2 || ' days')::interval;
  end if;
  select count(*) into v_students from public.profiles where role='student' and created_at >= v_from;
  select count(*) into v_students_prev from public.profiles where role='student' and created_at >= v_prev_from and created_at < v_from;
  select count(distinct user_id) into v_active from public.lesson_progress where updated_at >= v_from;
  select count(distinct user_id) into v_active_prev from public.lesson_progress where updated_at >= v_prev_from and updated_at < v_from;
  select count(*) into v_completed from public.lesson_progress where completed and updated_at >= v_from;
  select count(*) into v_completed_prev from public.lesson_progress where completed and updated_at >= v_prev_from and updated_at < v_from;
  if v_money then
    select coalesce(sum(total),0) into v_payments from public.orders where created_at >= v_from;
    select coalesce(sum(total),0) into v_payments_prev from public.orders where created_at >= v_prev_from and created_at < v_from;
  end if;
  select count(*) into v_certs from public.certificates where issued_at >= v_from and status='valid';
  select count(*) into v_certs_prev from public.certificates where issued_at >= v_prev_from and issued_at < v_from and status='valid';
  return jsonb_build_object(
    'period', p_period,
    'students', jsonb_build_object('value',v_students,'previous',v_students_prev),
    'activeLearners', jsonb_build_object('value',v_active,'previous',v_active_prev),
    'completions', jsonb_build_object('value',v_completed,'previous',v_completed_prev),
    'payments', case when v_money then jsonb_build_object('value',v_payments,'previous',v_payments_prev) else 'null'::jsonb end,
    'certificates', jsonb_build_object('value',v_certs,'previous',v_certs_prev),
    'canSeeMoney', v_money
  );
end $$;
revoke all on function public.admin_kpis(text) from public;
grant execute on function public.admin_kpis(text) to authenticated;

-- 9. Ledger and learner inspector (role-gated RPCs) ----------------------
create or replace function public.admin_ledger(p_status text default 'all', p_type text default 'all', p_days int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.has_role(VARIADIC ARRAY['finance','super_admin']) then raise exception 'not authorized'; end if;
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]'::jsonb) into v from (
    select jsonb_build_object('id',id::text,'type','order','status',payment_status::text,'amount',total,
      'reference',reference,'at',created_at) as x from public.orders
      where created_at >= now() - (p_days || ' days')::interval
        and (p_status='all' or payment_status::text=p_status) and p_type in ('all','order')
    union all
    select jsonb_build_object('id',id::text,'type','payment','status','completed','amount',amount,
      'reference',coalesce(receipt_number,reference,''),'at',created_at) from public.payments
      where created_at >= now() - (p_days || ' days')::interval and p_type in ('all','payment')
    union all
    select jsonb_build_object('id',id::text,'type','invoice','status',status,'amount',total,
      'reference',number,'at',created_at) from public.invoices
      where created_at >= now() - (p_days || ' days')::interval
        and (p_status='all' or status=p_status) and p_type in ('all','invoice')
    union all
    select jsonb_build_object('id',id::text,'type','donation','status',status,'amount',amount,
      'reference',coalesce(reference,''),'at',created_at) from public.donations
      where created_at >= now() - (p_days || ' days')::interval
        and (p_status='all' or status=p_status) and p_type in ('all','donation')
  ) s;
  return v;
end $$;
revoke all on function public.admin_ledger(text,text,int) from public;
grant execute on function public.admin_ledger(text,text,int) to authenticated;

create or replace function public.admin_learner_inspector(p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then raise exception 'not authorized'; end if;
  select jsonb_build_object(
    'profile', (select jsonb_build_object('name',coalesce(full_name,'Learner'),'email','') from public.profiles where id=p_user_id),
    'progress', coalesce((select jsonb_agg(jsonb_build_object('courseId',course_id::text,'completed',count(*) filter (where completed),'total',count(*))) from public.lesson_progress where user_id=p_user_id group by course_id),'[]'::jsonb),
    'quizScores', coalesce((select jsonb_agg(jsonb_build_object('quizId',quiz_id,'correct',correct)) from public.quiz_attempts where user_id=p_user_id),'[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('code',credential_code,'title',course_title_snapshot,'status',status)) from public.certificates where user_id=p_user_id),'[]'::jsonb),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('chapterId',chapter_id,'body',case when shared then body else null end,'shared',shared)) from public.reflection_notes where user_id=p_user_id),'[]'::jsonb),
    'noteCount', (select count(*) from public.reflection_notes where user_id=p_user_id)
  ) into v;
  return v;
end $$;
revoke all on function public.admin_learner_inspector(uuid) from public;
grant execute on function public.admin_learner_inspector(uuid) to authenticated;


-- ===== Included from migrations/016_fix_certificate_eligibility.sql =====
-- Fix: cast lesson ids to text when comparing with lesson_progress.lesson_id.
create or replace function public.check_certificate_eligibility(p_course_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_pass int;
  v_enabled boolean;
  v_title text;
  v_total int := 0;
  v_done int := 0;
  v_missing jsonb := '[]'::jsonb;
  v_sum numeric := 0;
  v_chapters int := 0;
  v_score numeric;
begin
  if v_user is null then raise exception 'not authenticated'; end if;
  select certificate_pass_mark, certificate_enabled, title into v_pass, v_enabled, v_title
    from public.courses where id = p_course_id;
  if not found then return jsonb_build_object('eligible', false, 'error', 'course not found'); end if;
  if not coalesce(v_enabled,false) then
    return jsonb_build_object('eligible', false, 'enabled', false, 'courseTitle', v_title);
  end if;

  select count(*) into v_chapters from public.chapters where course_id = p_course_id;
  select coalesce(sum(chapter_score), 0) into v_sum from (
    select ch.id,
      coalesce((
        select avg(case when qa.correct then 100.0 else 0.0 end)
        from public.lessons l
        left join jsonb_array_elements(l.blocks) b on true
        left join public.quiz_attempts qa on qa.user_id = v_user
          and qa.quiz_id = b.value->'quiz'->>'id' and qa.checked
        where l.chapter_id = ch.id and b.value->>'type' = 'quiz'
      ), 100) as chapter_score
    from public.chapters ch where ch.course_id = p_course_id
  ) s;
  v_score := case when v_chapters > 0 then round(v_sum / v_chapters, 2) else 0 end;

  select count(*), count(*) filter (where coalesce(lp.completed,false)) into v_total, v_done
    from public.lessons l
    join public.chapters ch on ch.id = l.chapter_id and ch.course_id = p_course_id
    left join public.lesson_progress lp on lp.user_id = v_user and lp.course_id = p_course_id
      and lp.lesson_id = coalesce(l.external_id::text, l.id::text);

  select coalesce(jsonb_agg(jsonb_build_object('id', ch.id, 'title', ch.title)), '[]'::jsonb)
    into v_missing
    from public.chapters ch
    where ch.course_id = p_course_id and exists (
      select 1 from public.lessons l
      left join public.lesson_progress lp on lp.user_id = v_user and lp.course_id = p_course_id
        and lp.lesson_id = coalesce(l.external_id::text, l.id::text)
      where l.chapter_id = ch.id and not coalesce(lp.completed,false)
    );

  return jsonb_build_object(
    'eligible', (v_total > 0 and v_done = v_total and v_score >= v_pass),
    'enabled', true,
    'completedChapters', (select count(distinct ch.id) from public.chapters ch
      join public.lessons l on l.chapter_id=ch.id
      join public.lesson_progress lp on lp.user_id=v_user and lp.course_id=p_course_id
        and lp.lesson_id=coalesce(l.external_id::text,l.id::text) and lp.completed
      where ch.course_id=p_course_id),
    'totalChapters', (select count(*) from public.chapters where course_id=p_course_id),
    'completedLessons', v_done,
    'totalLessons', v_total,
    'score', v_score,
    'passMark', v_pass,
    'missingChapters', v_missing,
    'scoreNeeded', greatest(0, round(v_pass - v_score, 2)),
    'courseTitle', v_title
  );
end $$;
revoke all on function public.check_certificate_eligibility(uuid) from public;
grant execute on function public.check_certificate_eligibility(uuid) to authenticated;


-- ===== Included from migrations/017_fix_certificate_rpcs.sql =====
-- Fix RPCs: use extensions.gen_random_bytes and avoid nested aggregates.
create or replace function public.issue_certificate(p_course_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_elig jsonb;
  v_code text;
  v_row public.certificates%rowtype;
  v_name text;
begin
  if v_user is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.course_access where user_id = v_user and course_id = p_course_id) then
    return jsonb_build_object('ok', false, 'error', 'no course access');
  end if;
  select * into v_row from public.certificates where user_id = v_user and course_id = p_course_id and status = 'valid';
  if found then return jsonb_build_object('ok', true, 'code', v_row.credential_code, 'idempotent', true); end if;
  v_elig := public.check_certificate_eligibility(p_course_id);
  if not (v_elig->>'eligible')::boolean then return jsonb_build_object('ok', false, 'error', 'not eligible', 'details', v_elig); end if;
  select coalesce(nullif(trim(p.full_name),''), split_part(p.email,'@',1), 'Learner') into v_name
    from public.profiles p where p.id = v_user;
  loop
    v_code := 'CCT-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),1,4))
      || '-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),5,4))
      || '-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),9,4));
    exit when not exists (select 1 from public.certificates where credential_code = v_code);
  end loop;
  insert into public.certificates (credential_code, user_id, course_id, course_title_snapshot,
    learner_name_snapshot, score, pass_mark_snapshot, completed_at)
  values (v_code, v_user, p_course_id, v_elig->>'courseTitle', v_name,
    (v_elig->>'score')::numeric, (v_elig->>'passMark')::int, now())
  returning * into v_row;
  insert into public.audit_log (actor, action, entity, entity_id, after)
    values (v_user, 'certificate.issue', 'certificate', v_row.id::text, to_jsonb(v_row));
  return jsonb_build_object('ok', true, 'code', v_code, 'id', v_row.id);
end $$;
revoke all on function public.issue_certificate(uuid) from public;
grant execute on function public.issue_certificate(uuid) to authenticated;


create or replace function public.reissue_certificate(p_id uuid, p_corrected_name text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.certificates%rowtype; v_code text;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then raise exception 'not authorized'; end if;
  if trim(coalesce(p_corrected_name,'')) = '' then raise exception 'corrected name required'; end if;
  select * into v from public.certificates where id=p_id;
  if not found then return jsonb_build_object('ok',false,'error','not found'); end if;
  loop
    v_code := 'CCT-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),1,4))
      || '-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),5,4))
      || '-' || upper(substr(translate(encode(extensions.gen_random_bytes(9),'base64'),'+/=','XYQ'),9,4));
    exit when not exists (select 1 from public.certificates where credential_code=v_code);
  end loop;
  insert into public.certificates (credential_code,user_id,course_id,course_title_snapshot,learner_name_snapshot,
    score,pass_mark_snapshot,completed_at,issued_at,show_score)
  values (v_code,v.user_id,v.course_id,v.course_title_snapshot,p_corrected_name,v.score,v.pass_mark_snapshot,
    v.completed_at,now(),v.show_score);
  update public.certificates set status='revoked', revoked_at=now(), revoked_by=auth.uid(),
    revoked_reason='reissued' where id=p_id;
  insert into public.audit_log (actor,action,entity,entity_id,before,after)
    values (auth.uid(),'certificate.reissue','certificate',p_id::text,to_jsonb(v), jsonb_build_object('new_code',v_code));
  return jsonb_build_object('ok',true,'code',v_code);
end $$;
revoke all on function public.reissue_certificate(uuid,text) from public;
grant execute on function public.reissue_certificate(uuid,text) to authenticated;


create or replace function public.admin_learner_inspector(p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_profile jsonb;
  v_progress jsonb;
  v_quizzes jsonb;
  v_certs jsonb;
  v_notes jsonb;
  v_note_count int;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then raise exception 'not authorized'; end if;
  select jsonb_build_object('name', coalesce(full_name,'Learner')) into v_profile from public.profiles where id=p_user_id;
  select coalesce(jsonb_agg(jsonb_build_object('courseId', course_id::text, 'completed', done, 'total', total)), '[]'::jsonb)
    into v_progress from (select course_id, count(*) filter (where completed) as done, count(*) as total
      from public.lesson_progress where user_id=p_user_id group by course_id) s;
  select coalesce(jsonb_agg(jsonb_build_object('quizId', quiz_id, 'correct', correct)), '[]'::jsonb)
    into v_quizzes from public.quiz_attempts where user_id=p_user_id;
  select coalesce(jsonb_agg(jsonb_build_object('code', credential_code, 'title', course_title_snapshot, 'status', status)), '[]'::jsonb)
    into v_certs from public.certificates where user_id=p_user_id;
  select coalesce(jsonb_agg(jsonb_build_object('chapterId', chapter_id, 'body', case when shared then body else null end, 'shared', shared)), '[]'::jsonb)
    into v_notes from public.reflection_notes where user_id=p_user_id;
  select count(*) into v_note_count from public.reflection_notes where user_id=p_user_id;
  return jsonb_build_object('profile', coalesce(v_profile,'{}'::jsonb), 'progress', v_progress,
    'quizScores', v_quizzes, 'certificates', v_certs, 'notes', v_notes, 'noteCount', v_note_count);
end $$;
revoke all on function public.admin_learner_inspector(uuid) from public;
grant execute on function public.admin_learner_inspector(uuid) to authenticated;




-- ===== Included from migrations/018_interfaith_platform_additive.sql =====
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

-- ===== Included from migrations/020_expand_credential_tiers.sql =====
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

-- ===== Included from migrations/021_course_pricing.sql =====
-- 021: Free/Paid course pricing (additive)
-- is_paid / price_amount / currency on courses, with enroll_free_course and
-- checkout_demo reading the new columns. Existing rows default to Free.

alter table public.courses add column if not exists is_paid boolean not null default false;
alter table public.courses add column if not exists price_amount numeric(10, 2) not null default 0;
alter table public.courses add column if not exists currency text not null default 'NGN';

alter table public.courses drop constraint if exists courses_pricing_check;
alter table public.courses add constraint courses_pricing_check
  check ((is_paid = false and price_amount = 0) or (is_paid = true and price_amount > 0));

alter table public.courses drop constraint if exists courses_currency_check;
alter table public.courses add constraint courses_currency_check
  check (currency in ('NGN', 'USD'));

-- Free enrollment now gates on the authoritative is_paid flag.
create or replace function public.enroll_free_course(p_course_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course record;
  v_existing uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select id, title, slug, status, is_published, is_paid, ever_published
  into v_course
  from public.courses
  where id = p_course_id;

  if not found then
    raise exception 'Course not found' using errcode = 'P0002';
  end if;

  if v_course.status = 'archived' or coalesce(v_course.is_published, false) = false or v_course.status <> 'published' then
    raise exception 'Course is not available for enrollment' using errcode = 'P0001';
  end if;

  if coalesce(v_course.is_paid, false) then
    raise exception 'This course requires purchase' using errcode = 'P0001';
  end if;

  select id into v_existing from public.course_access where user_id = v_uid and course_id = v_course.id;
  if v_existing is not null then
    return jsonb_build_object(
      'ok', true,
      'alreadyEnrolled', true,
      'courseId', v_course.id,
      'courseTitle', v_course.title,
      'source', 'free_enroll'
    );
  end if;

  insert into public.course_access (user_id, course_id, source, reason)
  values (v_uid, v_course.id, 'free_enroll', 'Free course enrollment')
  on conflict (user_id, course_id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'alreadyEnrolled', false,
    'courseId', v_course.id,
    'courseTitle', v_course.title,
    'source', 'free_enroll'
  );
end;
$$;

revoke all on function public.enroll_free_course(uuid) from public;
grant execute on function public.enroll_free_course(uuid) to authenticated;

-- Demo checkout prices from the new columns. USD courses are refused here
-- because orders/order_items are NGN-denominated until card checkout is
-- connected server-side.
create or replace function public.checkout_demo(p_items jsonb, p_coupon_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_course_id uuid;
  v_course record;
  v_coupon record;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
  v_order_id uuid;
  v_reference text;
  v_items jsonb := '[]'::jsonb;
  v_granted jsonb := '[]'::jsonb;
  v_already_owned int := 0;
  v_to_purchase int := 0;
  v_price numeric;
  v_has_access boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items' using errcode = '22023';
  end if;

  create temporary table tmp_checkout_items (
    course_id uuid primary key,
    title text not null,
    price_ngn numeric not null
  ) on commit drop;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    begin
      v_course_id := (v_item->>'course_id')::uuid;
    exception when others then
      raise exception 'Invalid course id' using errcode = '22023';
    end;

    select id, title, slug, status, is_published, is_paid, price_amount, currency
    into v_course
    from public.courses
    where id = v_course_id;

    if not found then
      raise exception 'Course not found: %', v_course_id using errcode = 'P0002';
    end if;
    if v_course.status = 'archived' or coalesce(v_course.is_published,false) = false or v_course.status <> 'published' then
      raise exception 'Course is not available: %', v_course.title using errcode = 'P0001';
    end if;
    if coalesce(v_course.is_paid, false) and coalesce(v_course.currency, 'NGN') <> 'NGN' then
      raise exception 'Card checkout for % courses is not available yet', v_course.currency using errcode = 'P0001';
    end if;

    v_price := case when coalesce(v_course.is_paid, false) then greatest(0, coalesce(v_course.price_amount, 0)) else 0 end;
    insert into tmp_checkout_items (course_id, title, price_ngn)
    values (v_course.id, v_course.title, v_price)
    on conflict (course_id) do nothing;
  end loop;

  for v_course in select t.course_id, t.title, t.price_ngn from tmp_checkout_items t
  loop
    select exists(select 1 from public.course_access ca where ca.user_id = v_uid and ca.course_id = v_course.course_id) into v_has_access;
    if v_has_access then
      v_already_owned := v_already_owned + 1;
      delete from tmp_checkout_items where course_id = v_course.course_id;
    end if;
  end loop;

  select count(*) into v_to_purchase from tmp_checkout_items;
  if v_to_purchase = 0 then
    return jsonb_build_object(
      'ok', true,
      'alreadyOwned', true,
      'orderId', null,
      'reference', null,
      'subtotal', 0,
      'discount', 0,
      'total', 0,
      'paymentStatus', 'demo',
      'items', '[]'::jsonb,
      'message', 'You already have access to the selected course(s).'
    );
  end if;

  select coalesce(sum(price_ngn),0) into v_subtotal from tmp_checkout_items;

  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select id, code, type, value, min_cart, expires_at, active
    into v_coupon
    from public.coupons
    where upper(code) = upper(btrim(p_coupon_code))
    limit 1;

    if not found then
      raise exception 'Invalid coupon code' using errcode = 'P0001';
    end if;
    if coalesce(v_coupon.active,false) = false then
      raise exception 'Coupon is not active' using errcode = 'P0001';
    end if;
    if v_coupon.expires_at is not null and v_coupon.expires_at < now() then
      raise exception 'Coupon has expired' using errcode = 'P0001';
    end if;
    if v_coupon.min_cart is not null and v_subtotal < v_coupon.min_cart then
      raise exception 'Coupon minimum cart not met' using errcode = 'P0001';
    end if;
    v_discount := public.compute_coupon_discount(v_subtotal, v_coupon.type::text, v_coupon.value);
  end if;

  v_total := greatest(0, v_subtotal - v_discount);
  v_reference := 'CCT-DEMO-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));

  insert into public.orders (user_id, reference, subtotal, discount, total, coupon_code, payment_status, method, customer)
  values (
    v_uid,
    v_reference,
    v_subtotal,
    v_discount,
    v_total,
    case when v_coupon.code is null then null else v_coupon.code end,
    'demo',
    'demo',
    jsonb_build_object('userId', v_uid)
  )
  returning id into v_order_id;

  for v_course in select course_id, title, price_ngn from tmp_checkout_items order by title
  loop
    insert into public.order_items (order_id, course_id, title, price_ngn)
    values (v_order_id, v_course.course_id, v_course.title, v_course.price_ngn);

    insert into public.course_access (user_id, course_id, source, reason)
    values (v_uid, v_course.course_id, 'purchase', 'Demo checkout ' || v_reference)
    on conflict (user_id, course_id) do nothing;

    v_items := v_items || jsonb_build_object('courseId', v_course.course_id, 'title', v_course.title, 'priceNGN', v_course.price_ngn);
    v_granted := v_granted || to_jsonb(v_course.course_id::text);
  end loop;

  return jsonb_build_object(
    'ok', true,
    'alreadyOwned', false,
    'orderId', v_order_id,
    'reference', v_reference,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total,
    'paymentStatus', 'demo',
    'couponCode', case when v_coupon.code is null then null else v_coupon.code end,
    'items', v_items,
    'grantedCourseIds', v_granted,
    'message', 'Demo checkout complete. Access granted.'
  );
end;
$$;

revoke all on function public.checkout_demo(jsonb, text) from public;
grant execute on function public.checkout_demo(jsonb, text) to authenticated;

-- RLS note: learners have no insert policy on public.course_access
-- (course_access_write is super_admin/finance only), so the only
-- learner-facing enrollment paths are the two SECURITY DEFINER RPCs above.
