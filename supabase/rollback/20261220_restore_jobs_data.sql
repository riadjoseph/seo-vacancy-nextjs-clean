-- ONLY if job data itself is damaged. Run 20261220_undo_jobs_hardening.sql FIRST.
-- Puts all jobs back exactly as they were on 2026-12-20 (1592 rows).
-- Jobs added after the backup are lost.

begin;
alter table public.jobs disable trigger user;  -- no slug rewrite, no 1592 webhooks to Google
delete from public.jobs;
insert into public.jobs select * from backup.jobs_20261220;
alter table public.jobs enable trigger user;
commit;

select count(*) as jobs_after_restore from public.jobs;  -- expect 1592
