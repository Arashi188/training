-- ============================================================
-- 003_admissions_flow.sql
-- Step 3 of the admin build: application status workflow (§2.2)
-- and audit-log columns the dashboard writes/reads.
--
-- Idempotent: safe to re-run. Regenerate supabase/setup.sql as
-- 001 + 002 + 003 after applying.
-- ============================================================

-- ------------------------------------------------------------
-- 1. AUDIT LOG: human-readable detail + actor email
--    (audit_log.actor stays the auth uid; the dashboard knows the
--    actor by e-mail, so keep both. Client inserts are allowed for
--    staff only — see the insert policy below.)
-- ------------------------------------------------------------
alter table public.audit_log add column if not exists detail text;
alter table public.audit_log add column if not exists actor_email text;

drop policy if exists audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert
  with check (public.is_admin());

-- ------------------------------------------------------------
-- 2. SET_APPLICATION_STATUS — the admissions workflow RPC
--    Accepts either the display label ('Under review') or the
--    stored value ('under_review'); normalises to the CHECK list:
--      received, under_review, documents_needed, interview,
--      offer_accepted, waitlisted, admitted, not_admitted, denied
--    'admitted' is refused here: admitting must go through
--    admit_application(), which also creates the student record.
--    Denial (§2.2) records the classification, the one-year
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
    raise exception 'Use admit_application() to admit an application — it also creates the student record';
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
    -- §2.2 denial: classified as denied, may reapply after one year.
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
