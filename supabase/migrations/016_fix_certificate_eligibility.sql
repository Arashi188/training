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
