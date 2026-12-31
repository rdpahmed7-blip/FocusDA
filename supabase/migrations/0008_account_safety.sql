-- Sign-up details come straight from the browser, so their length is limited here as well.
-- 100 matches profile_field_max_length in shared/config/plans.json.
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
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 100),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 100),
    left(coalesce(new.raw_user_meta_data ->> 'organization', ''), 100),
    left(coalesce(new.raw_user_meta_data ->> 'job_role', ''), 100)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- A password reset never reaches the API, so the database notes the time of every change.
-- The API refuses sessions that are older.
create or replace function note_password_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update profiles set password_changed_at = now() where id = new.id;
  return new;
end;
$$;

revoke all on function note_password_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_password_changed on auth.users;
create trigger on_auth_user_password_changed
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function note_password_change();
