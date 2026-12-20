-- Run ONLY after the new REVALIDATION_SECRET is set in the hosting env and deployed.
-- Replace NEW_SECRET below in the SQL Editor; never commit the real value.
-- Moves the secret from the URL to a header (the route accepts both).

drop trigger if exists "REVALIDATION" on public.jobs;

create trigger "REVALIDATION"
  after insert or delete or update on public.jobs
  for each row execute function supabase_functions.http_request(
    'https://seo-vacancy.eu/api/revalidate',
    'POST',
    '{"Content-Type":"application/json","x-revalidate-secret":"NEW_SECRET"}',
    '{}',
    '5000'
  );
