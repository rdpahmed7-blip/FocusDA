create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  organization text not null default '',
  job_role text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  plan text not null default 'free' check (plan in ('free', 'premium')),
  premium_until timestamptz,
  status text not null default 'active' check (status in ('active', 'suspended')),
  must_change_password boolean not null default false,
  password_changed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  status text not null default 'ready' check (status in ('ready', 'training', 'trained', 'failed')),
  columns jsonb not null default '[]'::jsonb,
  cleaning_report jsonb not null default '{}'::jsonb,
  label text,
  inputs jsonb not null default '[]'::jsonb,
  ranges jsonb,
  task text check (task is null or task in ('regression', 'classification')),
  model_name text,
  metrics jsonb,
  skipped_models jsonb not null default '[]'::jsonb,
  data_path text,
  model_path text,
  chart_options jsonb not null default '{}'::jsonb,
  training_started_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  deleted_at timestamptz
);

create table if not exists lookup_tables (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references analyses (id) on delete cascade,
  name text not null check (name ~ '^[A-Za-z_][A-Za-z0-9_]*$'),
  file_path text not null,
  columns jsonb not null default '[]'::jsonb,
  row_count integer not null check (row_count >= 0 and row_count <= 50000),
  expires_at timestamptz not null,
  unique (analysis_id, name)
);

create table if not exists token_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null,
  analysis_id uuid references analyses (id) on delete set null,
  refund_of uuid references token_ledger (id) on delete restrict,
  idempotency_key text not null,
  created_by uuid references profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  check (refund_of is null or delta > 0)
);

create table if not exists saved_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  label text not null,
  task text not null check (task in ('regression', 'classification')),
  headline_metric jsonb not null default '{}'::jsonb,
  report_text text not null
);

create table if not exists payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  name text not null,
  amount numeric(12, 2) not null check (amount > 0),
  transaction_id text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  reviewed_by uuid references profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, transaction_id)
);

create table if not exists admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references profiles (id) on delete set null,
  action text not null,
  target_user uuid references profiles (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists email_outbox (
  id uuid primary key default gen_random_uuid(),
  template text not null,
  recipient text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  next_attempt_at timestamptz not null default now(),
  provider_message_id text,
  error text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- Keep deleted_at rows indexed too so the rolling 24-hour analysis count remains accurate.
create index if not exists idx_analyses_user_created_at
  on analyses (user_id, created_at desc);

create index if not exists idx_analyses_expires_at
  on analyses (expires_at)
  where deleted_at is null;

create index if not exists idx_lookup_tables_analysis_id
  on lookup_tables (analysis_id);

create index if not exists idx_lookup_tables_expires_at
  on lookup_tables (expires_at);

create index if not exists idx_token_ledger_user_created_at
  on token_ledger (user_id, created_at desc);

-- Database-level guarantee that a debit row can be refunded at most once.
create unique index if not exists idx_token_ledger_refund_of_unique
  on token_ledger (refund_of)
  where refund_of is not null;

create index if not exists idx_saved_reports_user_created_at
  on saved_reports (user_id, created_at desc);

create index if not exists idx_payment_requests_status_created_at
  on payment_requests (status, created_at desc);

create index if not exists idx_payment_requests_transaction_id
  on payment_requests (transaction_id);

create index if not exists idx_admin_audit_log_created_at
  on admin_audit_log (created_at desc);

create index if not exists idx_email_outbox_pending
  on email_outbox (status, next_attempt_at)
  where status = 'pending';
