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

