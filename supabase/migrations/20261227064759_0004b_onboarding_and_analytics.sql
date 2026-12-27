/*
# Customer profile onboarding + extended owner analytics (part 2)

1. Modified Tables
- `profiles`: adds first_name, last_name, location, country (text, default ''),
  age (int, nullable) and onboarded (boolean, default false) for the customer
  profile setup flow. Existing rows unaffected.

2. Functions (replaced, same names — no duplicates)
- `owner_stats()`: now also returns today_revenue, month_revenue, pending_payments,
  failed_payments, draft_products, under_review_products, units_sold.
- `revenue_series(p_from date, p_to date)`: daily net-revenue buckets for any date
  range (replaces the fixed Weekly/Monthly/Yearly switch). Owner-only.
- `product_stats(p_from date, p_to date)`: per-product units, revenue, orders for
  a range, paid orders only. Owner-only. New function.

3. Security
- No new tables; RLS unchanged. Grant: authenticated may update only the profile
  columns the onboarding form writes — id/email stay client-immutable.
*/

alter table profiles add column if not exists first_name text not null default '';
alter table profiles add column if not exists last_name text not null default '';
alter table profiles add column if not exists age int;
alter table profiles add column if not exists location text not null default '';
alter table profiles add column if not exists country text not null default '';
alter table profiles add column if not exists onboarded boolean not null default false;

revoke update on profiles from authenticated;
grant update (full_name, first_name, last_name, age, location, country, onboarded) on profiles to authenticated;

create or replace function owner_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'revenue', coalesce((select sum(amount - refunded_amount) from payments where status in ('captured','partially_refunded','refunded')), 0),
    'today_revenue', coalesce((select sum(amount - refunded_amount) from payments where status in ('captured','partially_refunded') and created_at >= date_trunc('day', now())), 0),
    'month_revenue', coalesce((select sum(amount - refunded_amount) from payments where status in ('captured','partially_refunded') and created_at >= date_trunc('month', now())), 0),
    'paid_orders', (select count(*) from orders where payment_status = 'paid'),
    'pending_payments', (select count(*) from orders where payment_status = 'pending'),
    'failed_payments', (select count(*) from orders where payment_status in ('failed')),
    'products', (select count(*) from products),
    'published_products', (select count(*) from products where status = 'published'),
    'draft_products', (select count(*) from products where status = 'draft'),
    'under_review_products', (select count(*) from products where status = 'under_review'),
    'customers', (select count(*) from profiles where id not in (select user_id from user_roles where role = 'owner')),
    'units_sold', coalesce((select sum(oi.quantity) from order_items oi join orders o on o.id = oi.order_id and o.payment_status = 'paid'), 0),
    'best_sellers', coalesce((select jsonb_agg(x) from (select oi.product_name as name, count(*) as sales, sum(oi.price) as revenue
        from order_items oi join orders o on o.id = oi.order_id and o.payment_status = 'paid' group by oi.product_name order by sales desc limit 5) x), '[]'));
end $$;

create or replace function revenue_series(p_from date, p_to date)
returns table(label text, revenue numeric, orders bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return query
  with days as (select generate_series(p_from, p_to, '1 day')::date d)
  select to_char(d, 'DD Mon'),
    coalesce((select sum(pay.amount - pay.refunded_amount) from payments pay
      where pay.status in ('captured','partially_refunded') and pay.created_at::date = d), 0),
    coalesce((select count(*) from orders o where o.payment_status = 'paid' and o.created_at::date = d), 0)
  from days order by d;
end $$;

create or replace function product_stats(p_from date, p_to date)
returns table(product_name text, units bigint, revenue numeric, orders bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  return query
  select oi.product_name, sum(oi.quantity), sum(oi.price * oi.quantity), count(distinct o.id)
  from order_items oi join orders o on o.id = oi.order_id
  where o.payment_status = 'paid' and o.created_at::date between p_from and p_to
  group by oi.product_name order by sum(oi.price * oi.quantity) desc;
end $$;

revoke execute on function product_stats(date, date) from public, anon;
grant execute on function product_stats(date, date) to authenticated;
grant execute on function revenue_series(date, date) to authenticated;