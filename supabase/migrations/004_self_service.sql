-- CCTSRC 004 - Self-service account deletion + order payment hardening.
-- Apply after 003. Idempotent: safe to re-run.

-- ============================================================
-- 1. ACCOUNT DELETION
--    The browser cannot remove an auth.users row, so the client calls this
--    function. Without it, "Delete account" in the portal could only sign the
--    user out while leaving the account (and its data) intact.
-- ============================================================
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

-- ============================================================
-- 2. ORDERS: a self-service checkout cannot claim to be paid
--    Students may insert their own order rows, but with no payment gateway
--    integrated the only honest state is 'demo'. Staff set real states.
-- ============================================================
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
