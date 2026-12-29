-- Newer Supabase projects give API roles no access to new tables, so the backend's role
-- needs it explicitly. The browser reads no table directly and is granted nothing here.
grant usage on schema public to service_role;
grant select, insert, update, delete on
  profiles,
  analyses,
  lookup_tables,
  token_ledger,
  saved_reports,
  payment_requests,
  admin_audit_log,
  email_outbox
to service_role;
