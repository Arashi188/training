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
