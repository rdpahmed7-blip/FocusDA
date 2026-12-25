alter table profiles enable row level security;
alter table analyses enable row level security;
alter table lookup_tables enable row level security;
alter table token_ledger enable row level security;
alter table saved_reports enable row level security;
alter table payment_requests enable row level security;
alter table admin_audit_log enable row level security;
alter table email_outbox enable row level security;

-- Browser clients may only read their own rows; all writes go through FastAPI.
drop policy if exists profiles_select_own on profiles;
create policy profiles_select_own
  on profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists analyses_select_own_active on analyses;
create policy analyses_select_own_active
  on analyses
  for select
  to authenticated
  using (
    auth.uid() = user_id
    and deleted_at is null
    and expires_at > now()
  );

drop policy if exists lookup_tables_select_own_active on lookup_tables;
create policy lookup_tables_select_own_active
  on lookup_tables
  for select
  to authenticated
  using (
    expires_at > now()
    and exists (
      select 1
      from analyses
      where analyses.id = lookup_tables.analysis_id
        and analyses.user_id = auth.uid()
        and analyses.deleted_at is null
        and analyses.expires_at > now()
    )
  );

drop policy if exists token_ledger_select_own on token_ledger;
create policy token_ledger_select_own
  on token_ledger
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists saved_reports_select_own on saved_reports;
create policy saved_reports_select_own
  on saved_reports
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists payment_requests_select_own on payment_requests;
create policy payment_requests_select_own
  on payment_requests
  for select
  to authenticated
  using (auth.uid() = user_id);

insert into storage.buckets (id, name, public)
values ('focusda-temp', 'focusda-temp', false)
on conflict (id) do update set public = false;
