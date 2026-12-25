-- Run in the Supabase SQL Editor AFTER the site is online (not a migration:
-- it holds the site's address and secret). Replace both values. After a typo,
-- just run it again.
--
-- Every 2 minutes, Supabase asks the site to take snapshots. On a laptop,
-- `npm run snapshots` does the same job.

create extension if not exists pg_cron;
create extension if not exists pg_net;

delete from vault.secrets where name in ('site_url', 'cron_secret');
select vault.create_secret('https://YOUR-SITE.vercel.app', 'site_url');
select vault.create_secret('YOUR-CRON-SECRET', 'cron_secret');

select cron.schedule(
  'take-snapshots',
  '*/2 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'site_url') || '/api/jobs/snapshots',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);
