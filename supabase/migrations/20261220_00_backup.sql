-- STEP 0: run this FIRST, on its own, and check the counts before running 01.
-- Snapshot of the jobs data, policies, slug function and triggers.
-- The backup schema is not exposed through the API.

create schema if not exists backup;
revoke all on schema backup from anon, authenticated;

create table backup.jobs_20261220 as table public.jobs;

create table backup.jobs_policies_20261220 as
  select * from pg_policies where schemaname = 'public' and tablename = 'jobs';

create table backup.jobs_functions_20261220 as
  select p.proname, pg_get_functiondef(p.oid) as definition
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname in ('generate_slug');

create table backup.jobs_triggers_20261220 as
  select tgname, pg_get_triggerdef(oid) as definition
  from pg_trigger where tgrelid = 'public.jobs'::regclass and not tgisinternal;

-- Verify: both counts must match, policies = 7, triggers = 2.
select (select count(*) from public.jobs)                 as live_jobs,
       (select count(*) from backup.jobs_20261220)         as backup_jobs,
       (select count(*) from backup.jobs_policies_20261220) as policies,
       (select count(*) from backup.jobs_triggers_20261220) as triggers;
