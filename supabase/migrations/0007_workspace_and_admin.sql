-- The workspace home lists active analyses by file name; cleanup clears it with the other data.
alter table analyses add column if not exists file_name text;

drop function if exists admin_analytics(text);

-- Aggregated in the database because the REST API returns at most 1,000 rows per request.
create or replace function admin_analytics(p_timezone text, p_days integer)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with bounds as (
    select
      local_now::date - p_days + 1 as first_day,
      local_now::date as today,
      date_trunc('month', local_now)::date as this_month
    from (select now() at time zone p_timezone as local_now) clock
  ),
  recent as (
    select user_id, (created_at at time zone p_timezone)::date as day
    from analyses, bounds
    where (created_at at time zone p_timezone)::date >= first_day
  ),
  daily as (
    select day, count(*) as analyses from recent group by day
  ),
  approved as (
    select amount, (reviewed_at at time zone p_timezone)::date as day
    from payment_requests
    where status = 'approved'
  ),
  revenue as (
    select date_trunc('month', day)::date as month, sum(amount) as amount
    from approved
    group by 1
  )
  select jsonb_build_object(
    'total_users', (select count(*) from profiles where role = 'user'),
    'active_users', (select count(distinct user_id) from recent),
    'premium_users', (
      select count(*) from profiles
      where role = 'user' and plan = 'premium' and premium_until > now()
    ),
    'analyses', (select count(*) from recent),
    'revenue', (select coalesce(sum(amount), 0) from approved, bounds where day >= first_day),
    'analyses_per_day', (
      select jsonb_agg(
        jsonb_build_object('day', days.day::date, 'count', coalesce(daily.analyses, 0))
        order by days.day
      )
      from bounds
      cross join generate_series(first_day, today, interval '1 day') as days(day)
      left join daily on daily.day = days.day::date
    ),
    'monthly_revenue', (
      select jsonb_agg(
        jsonb_build_object('month', to_char(months.month, 'YYYY-MM'), 'amount',
          coalesce(revenue.amount, 0))
        order by months.month
      )
      from bounds
      cross join generate_series(this_month - interval '11 months', this_month, interval '1 month')
        as months(month)
      left join revenue on revenue.month = months.month::date
    )
  );
$$;

revoke all on function admin_analytics(text, integer) from public, anon, authenticated;
grant execute on function admin_analytics(text, integer) to service_role;
