-- 019: Alison alignment — additive safety, feedback and gating substrate.
-- Gemini-approved on 2026-11-30. Additive only: new tables, functions, policies,
-- grants and two non-sensitive site_settings rows. No existing rows are updated,
-- no H6-flagged records are touched, and no provider key/eval/approved_at changes.

-- 1. Status-only credential verification ----------------------------------
-- The existing verify_certificate RPC returns learner/course/score fields.
-- Public clients must use this blind function instead. It selects only
-- status and issued_at; learner name, course title and score are never read.
create or replace function public.verify_certificate_status(p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_active boolean;
  v_issued_at timestamptz;
begin
  select c.status = 'valid', c.issued_at
    into v_active, v_issued_at
    from public.certificates c
   where upper(c.credential_code) = upper(trim(p_code))
   limit 1;

  if not found then
    return jsonb_build_object('is_active', false, 'issued_at', null);
  end if;

  return jsonb_build_object('is_active', coalesce(v_active, false), 'issued_at', v_issued_at);
end $$;

revoke all on function public.verify_certificate_status(text) from public;
grant execute on function public.verify_certificate_status(text) to anon, authenticated;

-- Stop anonymous callers using the legacy PII-bearing verification RPC.
-- Authenticated/staff access remains for owner-facing certificate screens.
revoke execute on function public.verify_certificate(text) from anon;

-- 2. Course ratings / reviews ---------------------------------------------
create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  review_text text not null default '',
  reported boolean not null default false,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create index if not exists course_reviews_course_idx
  on public.course_reviews(course_id, created_at desc);
create index if not exists course_reviews_moderation_idx
  on public.course_reviews(is_hidden, reported);

alter table public.course_reviews enable row level security;

drop policy if exists course_reviews_public_read on public.course_reviews;
create policy course_reviews_public_read on public.course_reviews for select
  to anon, authenticated
  using (is_hidden = false);

drop policy if exists course_reviews_staff_read on public.course_reviews;
create policy course_reviews_staff_read on public.course_reviews for select
  to authenticated
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']));

drop policy if exists course_reviews_owner_insert on public.course_reviews;
create policy course_reviews_owner_insert on public.course_reviews for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.certificates c
      where c.user_id = auth.uid()
        and c.course_id = course_reviews.course_id
        and c.status = 'valid'
    )
  );

drop policy if exists course_reviews_owner_delete on public.course_reviews;
create policy course_reviews_owner_delete on public.course_reviews for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists course_reviews_staff_update on public.course_reviews;
create policy course_reviews_staff_update on public.course_reviews for update
  to authenticated
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']));

-- 3. Structured factual/editorial content reports -------------------------
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  lesson_id text,
  reason text not null check (reason in ('factual_error','editorial_issue','broken_content','other')),
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewed','resolved','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists content_reports_course_idx
  on public.content_reports(course_id, created_at desc);
create index if not exists content_reports_status_idx
  on public.content_reports(status, created_at desc);

alter table public.content_reports enable row level security;

drop policy if exists content_reports_owner_select on public.content_reports;
create policy content_reports_owner_select on public.content_reports for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists content_reports_staff_select on public.content_reports;
create policy content_reports_staff_select on public.content_reports for select
  to authenticated
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']));

drop policy if exists content_reports_owner_insert on public.content_reports;
create policy content_reports_owner_insert on public.content_reports for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists content_reports_staff_update on public.content_reports;
create policy content_reports_staff_update on public.content_reports for update
  to authenticated
  using (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']))
  with check (public.has_role(VARIADIC ARRAY['super_admin','content_editor','registrar']));

-- 4. PII-free active learner count for leaderboard gating -----------------
create or replace function public.active_learner_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(distinct user_id)::integer from public.course_access;
$$;

revoke all on function public.active_learner_count() from public;
grant execute on function public.active_learner_count() to anon, authenticated;

-- 5. Certificate reissue with recorded audit reason -----------------------
create table if not exists public.certificate_audit_log (
  id bigserial primary key,
  certificate_id uuid not null,
  action text not null,
  reason text not null,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists certificate_audit_log_cert_idx
  on public.certificate_audit_log(certificate_id, created_at desc);

alter table public.certificate_audit_log enable row level security;

drop policy if exists certificate_audit_log_staff_read on public.certificate_audit_log;
create policy certificate_audit_log_staff_read on public.certificate_audit_log for select
  to authenticated
  using (public.has_role(VARIADIC ARRAY['super_admin','registrar']));

create or replace function public.reissue_certificate_with_reason(
  p_id uuid,
  p_corrected_name text,
  p_reason text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v public.certificates%rowtype;
  v_code text;
  v_new_id uuid;
begin
  if not public.has_role(VARIADIC ARRAY['registrar','super_admin']) then
    raise exception 'not authorized';
  end if;
  if trim(coalesce(p_corrected_name, '')) = '' then
    raise exception 'corrected name required';
  end if;
  if trim(coalesce(p_reason, '')) = '' then
    raise exception 'reason required';
  end if;

  select * into v from public.certificates where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not found');
  end if;

  loop
    v_code := 'CCT-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),1,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),5,4))
      || '-' || upper(substr(translate(encode(gen_random_bytes(9),'base64'),'+/=','XYQ'),9,4));
    exit when not exists (select 1 from public.certificates where credential_code = v_code);
  end loop;

  insert into public.certificates (
    credential_code, user_id, course_id, course_title_snapshot, learner_name_snapshot,
    score, pass_mark_snapshot, completed_at, issued_at, show_score
  )
  values (
    v_code, v.user_id, v.course_id, v.course_title_snapshot, p_corrected_name,
    v.score, v.pass_mark_snapshot, v.completed_at, now(), v.show_score
  )
  returning id into v_new_id;

  update public.certificates
     set status = 'revoked',
         revoked_at = now(),
         revoked_by = auth.uid(),
         revoked_reason = p_reason
   where id = p_id;

  insert into public.certificate_audit_log (certificate_id, action, reason, changed_by)
  values (p_id, 'reissue_source_revoked', p_reason, auth.uid()),
         (v_new_id, 'issued_by_reissue', p_reason, auth.uid());

  insert into public.audit_log (actor, action, entity, entity_id, before, after)
  values (
    auth.uid(), 'certificate.reissue', 'certificate', p_id::text,
    to_jsonb(v), jsonb_build_object('new_code', v_code, 'reason', p_reason)
  );

  return jsonb_build_object('ok', true, 'code', v_code);
end $$;

revoke all on function public.reissue_certificate_with_reason(uuid,text,text) from public;
grant execute on function public.reissue_certificate_with_reason(uuid,text,text) to authenticated;

-- 6. Non-sensitive configuration defaults ---------------------------------
insert into public.site_settings (key, value)
values
  ('default_pass_mark', '80'::jsonb),
  ('leaderboard_min_active_users', '50'::jsonb)
on conflict (key) do nothing;

-- No commercial/order/payment table is touched. No H6 profile is read or
-- modified. No approved_at, provider key, or eval value is added.
