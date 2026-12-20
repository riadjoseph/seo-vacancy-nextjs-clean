-- Undo 20261220_01_jobs_hardening.sql. Restores the exact previous setup.
-- (The migration changes no existing data, only adds the status column.)

begin;

drop trigger if exists protect_job_columns on public.jobs;
drop function if exists public.protect_job_columns();

alter table public.jobs drop constraint if exists jobs_slug_key;

create or replace function public.generate_slug()
returns trigger language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
BEGIN
    NEW.slug := TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(
        CONCAT_WS('-', NEW.title, NEW.company_name, NEW.city),
        '[^a-z0-9]+',
        '-',
        'gi'
    )));
    RETURN NEW;
END;
$function$;

drop policy if exists "jobs_read_published_or_own" on public.jobs;
drop policy if exists "jobs_insert_own" on public.jobs;
drop policy if exists "jobs_update_own" on public.jobs;
drop policy if exists "jobs_delete_own" on public.jobs;

create policy "Allow public read access" on public.jobs for select to public using (true);
create policy "Users can delete their own jobs" on public.jobs for delete to public using (auth.uid() = user_id);
create policy "Users can delete their own posts" on public.jobs for delete to public using ((select auth.uid()) = user_id);
create policy "Users can insert posts" on public.jobs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can insert their own jobs" on public.jobs for insert to public with check (auth.uid() = user_id);
create policy "Users can update their own jobs" on public.jobs for update to public using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can update their own posts" on public.jobs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop index if exists public.jobs_user_id_status_idx;
alter table public.jobs drop column if exists status;

commit;

-- Full data restore, only if ever needed:
-- truncate public.jobs; insert into public.jobs select * from backup.jobs_20261220;
