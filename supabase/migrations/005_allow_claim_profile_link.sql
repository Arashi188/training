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
