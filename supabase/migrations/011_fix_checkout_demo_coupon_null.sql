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
