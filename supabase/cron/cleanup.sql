-- Schedule FocusDA retention cleanup every 10 minutes via pg_cron + pg_net.
-- Prerequisites (run once in the Supabase SQL Editor with your project values;
-- never commit real secrets to this repository):
--   create extension if not exists pg_cron;
--   create extension if not exists pg_net;
--   select vault.create_secret('https://<your-render-api>.onrender.com', 'focusda_api_base_url');
--   select vault.create_secret('<64-plus-char-random-cleanup-secret>', 'focusda_cleanup_secret');

select cron.unschedule('focusda-cleanup-every-10m')
where exists (
  select 1 from cron.job where jobname = 'focusda-cleanup-every-10m'
);

select cron.schedule(
  'focusda-cleanup-every-10m',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'focusda_api_base_url'
      limit 1
    ) || '/api/v1/internal/cleanup',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cleanup-Secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'focusda_cleanup_secret'
        limit 1
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
