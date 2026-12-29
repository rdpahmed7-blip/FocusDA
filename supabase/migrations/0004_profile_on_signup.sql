-- Sign-up happens in the browser against Supabase Auth, so the matching profile row
-- must be created by the database. Role, plan and status always take their safe
-- defaults: the metadata is supplied by the browser and cannot be trusted with them.
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into profiles (id, name, phone, organization, job_role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'organization', ''),
    coalesce(new.raw_user_meta_data ->> 'job_role', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Accounts created before this migration have no profile yet.
insert into profiles (id, name, phone, organization, job_role)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'name', ''),
  coalesce(u.raw_user_meta_data ->> 'phone', ''),
  coalesce(u.raw_user_meta_data ->> 'organization', ''),
  coalesce(u.raw_user_meta_data ->> 'job_role', '')
from auth.users u
on conflict (id) do nothing;
