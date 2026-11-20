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
