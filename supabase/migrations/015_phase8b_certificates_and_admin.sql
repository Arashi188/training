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
grant execute on function public.verify_certificate(text) to anon, authenticated;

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
