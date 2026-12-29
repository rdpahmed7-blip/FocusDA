-- Aggregated in the database because the REST API returns at most 1,000 rows per request.
create or replace function admin_analytics(p_timezone text default 'Asia/Karachi')
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with bounds as (
    select
      (now() at time zone p_timezone)::date as today,
      date_trunc('month', now() at time zone p_timezone)::date as this_month
  ),
  days as (
    select generate_series(today - 29, today, interval '1 day')::date as day from bounds
  ),
  daily as (
    select (created_at at time zone p_timezone)::date as day, count(*) as analyses
    from analyses
    where created_at >= now() - interval '31 days'
    group by 1
  ),
  months as (
    select generate_series(this_month - interval '11 months', this_month, interval '1 month')::date
      as month
    from bounds
  ),
  revenue as (
    select date_trunc('month', reviewed_at at time zone p_timezone)::date as month,
      sum(amount) as amount
    from payment_requests
    where status = 'approved'
    group by 1
  )
  select jsonb_build_object(
    'total_users', (select count(*) from profiles where role = 'user'),
    'premium_users', (
      select count(*) from profiles where plan = 'premium' and premium_until > now()
    ),
    'suspended_users', (select count(*) from profiles where status = 'suspended'),
    'active_users', (
      select count(distinct user_id) from analyses where created_at >= now() - interval '30 days'
    ),
    'analyses_per_day', (
      select jsonb_agg(
        jsonb_build_object('day', days.day, 'count', coalesce(daily.analyses, 0))
        order by days.day
      )
      from days left join daily using (day)
    ),
    'monthly_revenue', (
      select jsonb_agg(
        jsonb_build_object('month', to_char(months.month, 'YYYY-MM'), 'amount',
          coalesce(revenue.amount, 0))
        order by months.month
      )
      from months left join revenue using (month)
    )
  );
$$;

revoke all on function admin_analytics(text) from public, anon, authenticated;
grant execute on function admin_analytics(text) to service_role;
