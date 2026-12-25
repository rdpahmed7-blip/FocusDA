create or replace function get_token_balance(
  p_user_id uuid,
  p_free_allowance integer default 40,
  p_premium_allowance integer default 300,
  p_window_hours integer default 24
)
returns table (
  effective_plan text,
  allowance integer,
  tokens_left integer,
  resets_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window_start timestamptz := v_now - make_interval(hours => p_window_hours);
  v_plan text;
  v_premium_until timestamptz;
  v_effective_plan text;
  v_allowance integer;
  v_net_delta integer;
  v_oldest_debit timestamptz;
begin
  select p.plan, p.premium_until
  into v_plan, v_premium_until
  from profiles p
  where p.id = p_user_id;

  if not found then
    return;
  end if;

  if v_plan = 'premium' and v_premium_until is not null and v_premium_until > v_now then
    v_effective_plan := 'premium';
    v_allowance := p_premium_allowance;
  else
    v_effective_plan := 'free';
    v_allowance := p_free_allowance;
  end if;

  -- Ignore refunds whose original debit has already rolled out of the 24-hour window.
  select
    coalesce(sum(tl.delta), 0)::integer,
    min(tl.created_at) filter (
      where tl.delta < 0
        and not exists (
          select 1
          from token_ledger rf
          where rf.refund_of = tl.id
        )
    )
  into v_net_delta, v_oldest_debit
  from token_ledger tl
  left join token_ledger orig on orig.id = tl.refund_of
  where tl.user_id = p_user_id
    and tl.created_at >= v_window_start
    and (tl.refund_of is null or orig.created_at >= v_window_start);

  return query
  select
    v_effective_plan,
    v_allowance,
    greatest(0, v_allowance + v_net_delta),
    case
      when v_oldest_debit is not null
        then v_oldest_debit + make_interval(hours => p_window_hours)
      else null
    end;
end;
$$;

create or replace function consume_tokens(
  p_user_id uuid,
  p_cost integer,
  p_idempotency_key text,
  p_reason text,
  p_analysis_id uuid default null,
  p_free_allowance integer default 40,
  p_premium_allowance integer default 300,
  p_window_hours integer default 24
)
returns table (
  ok boolean,
  charged boolean,
  duplicate boolean,
  ledger_id uuid,
  tokens_left integer,
  resets_at timestamptz,
  error_code text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
  v_existing_id uuid;
  v_balance record;
  v_new_id uuid;
begin
  if p_cost is null or p_cost <= 0 then
    raise exception 'p_cost must be positive' using errcode = '22023';
  end if;

  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'p_idempotency_key must not be empty' using errcode = '22023';
  end if;

  -- Lock the profile row so concurrent spends for the same user execute serially.
  select p.status
  into v_status
  from profiles p
  where p.id = p_user_id
  for update;

  if not found then
    return query select false, false, false, null::uuid, 0, null::timestamptz, 'USER_NOT_FOUND';
    return;
  end if;

  if v_status = 'suspended' then
    return query select false, false, false, null::uuid, 0, null::timestamptz, 'SUSPENDED_ACCOUNT';
    return;
  end if;

  select tl.id
  into v_existing_id
  from token_ledger tl
  where tl.user_id = p_user_id
    and tl.idempotency_key = p_idempotency_key;

  if found then
    select * into v_balance
    from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);
    return query
    select true, false, true, v_existing_id, v_balance.tokens_left, v_balance.resets_at, null::text;
    return;
  end if;

  select * into v_balance
  from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);

  if v_balance.tokens_left < p_cost then
    return query
    select
      false,
      false,
      false,
      null::uuid,
      v_balance.tokens_left,
      v_balance.resets_at,
      'TOKENS_EXHAUSTED';
    return;
  end if;

  insert into token_ledger (user_id, delta, reason, analysis_id, idempotency_key)
  values (p_user_id, -p_cost, p_reason, p_analysis_id, p_idempotency_key)
  returning id into v_new_id;

  select * into v_balance
  from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);

  return query
  select true, true, false, v_new_id, v_balance.tokens_left, v_balance.resets_at, null::text;
end;
$$;

create or replace function refund_tokens(
  p_user_id uuid,
  p_debit_id uuid,
  p_idempotency_key text,
  p_reason text default 'refund',
  p_note text default null,
  p_free_allowance integer default 40,
  p_premium_allowance integer default 300,
  p_window_hours integer default 24
)
returns table (
  ok boolean,
  refunded boolean,
  duplicate boolean,
  ledger_id uuid,
  tokens_left integer,
  resets_at timestamptz,
  error_code text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_existing_id uuid;
  v_debit record;
  v_balance record;
  v_new_id uuid;
begin
  if p_idempotency_key is null or btrim(p_idempotency_key) = '' then
    raise exception 'p_idempotency_key must not be empty' using errcode = '22023';
  end if;

  perform 1
  from profiles p
  where p.id = p_user_id
  for update;

  if not found then
    return query select false, false, false, null::uuid, 0, null::timestamptz, 'USER_NOT_FOUND';
    return;
  end if;

  select tl.id
  into v_existing_id
  from token_ledger tl
  where tl.user_id = p_user_id
    and tl.idempotency_key = p_idempotency_key;

  if found then
    select * into v_balance
    from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);
    return query
    select true, false, true, v_existing_id, v_balance.tokens_left, v_balance.resets_at, null::text;
    return;
  end if;

  select tl.id, tl.delta, tl.analysis_id
  into v_debit
  from token_ledger tl
  where tl.id = p_debit_id
    and tl.user_id = p_user_id;

  if not found or v_debit.delta >= 0 then
    select * into v_balance
    from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);
    return query
    select
      false,
      false,
      false,
      null::uuid,
      v_balance.tokens_left,
      v_balance.resets_at,
      'INVALID_DEBIT';
    return;
  end if;

  select tl.id
  into v_existing_id
  from token_ledger tl
  where tl.refund_of = p_debit_id;

  if found then
    select * into v_balance
    from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);
    return query
    select true, false, true, v_existing_id, v_balance.tokens_left, v_balance.resets_at, null::text;
    return;
  end if;

  insert into token_ledger (user_id, delta, reason, analysis_id, refund_of, idempotency_key, note)
  values (
    p_user_id,
    -v_debit.delta,
    p_reason,
    v_debit.analysis_id,
    p_debit_id,
    p_idempotency_key,
    p_note
  )
  returning id into v_new_id;

  select * into v_balance
  from get_token_balance(p_user_id, p_free_allowance, p_premium_allowance, p_window_hours);

  return query
  select true, true, false, v_new_id, v_balance.tokens_left, v_balance.resets_at, null::text;
end;
$$;

create or replace function count_recent_analyses(
  p_user_id uuid,
  p_window_hours integer default 24
)
returns table (
  analysis_count integer,
  oldest_created_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    count(*)::integer,
    min(created_at)
  from analyses
  where user_id = p_user_id
    and created_at >= now() - make_interval(hours => p_window_hours);
$$;

revoke all on function get_token_balance(uuid, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function consume_tokens(uuid, integer, text, text, uuid, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function refund_tokens(uuid, uuid, text, text, text, integer, integer, integer)
  from public, anon, authenticated;
revoke all on function count_recent_analyses(uuid, integer)
  from public, anon, authenticated;

grant execute on function get_token_balance(uuid, integer, integer, integer)
  to service_role;
grant execute on function consume_tokens(uuid, integer, text, text, uuid, integer, integer, integer)
  to service_role;
grant execute on function refund_tokens(uuid, uuid, text, text, text, integer, integer, integer)
  to service_role;
grant execute on function count_recent_analyses(uuid, integer)
  to service_role;
