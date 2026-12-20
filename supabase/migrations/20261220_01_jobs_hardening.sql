-- Harden the jobs table before adding MCP posting.
-- Run in the Supabase SQL Editor. Runs as one transaction: all or nothing.
-- Imports run as postgres / service_role and are NOT affected by the new trigger.

begin;

-- 1. Moderation status ------------------------------------------------------
alter table public.jobs
  add column if not exists status text not null default 'published'
  check (status in ('pending_review', 'published', 'rejected'));

create index if not exists jobs_user_id_status_idx on public.jobs (user_id, status);

-- 2. Policies: drop the duplicate pairs, keep one per command ----------------
drop policy if exists "Allow public read access"        on public.jobs;
drop policy if exists "Users can delete their own jobs"  on public.jobs;
drop policy if exists "Users can delete their own posts" on public.jobs;
drop policy if exists "Users can insert posts"           on public.jobs;
drop policy if exists "Users can insert their own jobs"  on public.jobs;
drop policy if exists "Users can update their own jobs"  on public.jobs;
drop policy if exists "Users can update their own posts" on public.jobs;

create policy "jobs_read_published_or_own" on public.jobs
  for select to anon, authenticated
  using (status = 'published' or (select auth.uid()) = user_id);

create policy "jobs_insert_own" on public.jobs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "jobs_update_own" on public.jobs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "jobs_delete_own" on public.jobs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Protect columns users must not set ------------------------------------
create or replace function public.protect_job_columns()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller text := coalesce(auth.role(), 'postgres');
begin
  -- Admin / import / service role: no restrictions.
  if caller not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.featured         := false;
    new.created_at       := now();
    new.posted_date      := now();
    new.bookmarks        := 0;
    new.reviews          := 0;
    new.rating           := null;
    new.removal_notified := false;
    new.expires_at       := least(coalesce(new.expires_at, now() + interval '30 days'),
                                  now() + interval '120 days');
    -- First post of an account waits for review; later posts go live.
    new.status := case
      when exists (select 1 from public.jobs
                   where user_id = new.user_id and status = 'published')
      then 'published' else 'pending_review' end;
  else -- UPDATE
    new.id               := old.id;
    new.user_id          := old.user_id;
    new.slug             := old.slug;
    new.status           := old.status;
    new.featured         := old.featured;
    new.created_at       := old.created_at;
    new.posted_date      := old.posted_date;
    new.bookmarks        := old.bookmarks;
    new.reviews          := old.reviews;
    new.rating           := old.rating;
    new.removal_notified := old.removal_notified;
    new.expires_at       := least(new.expires_at, now() + interval '120 days');
  end if;
  return new;
end;
$$;

drop trigger if exists protect_job_columns on public.jobs;
-- Name sorts before set_slug, so it runs first.
create trigger protect_job_columns
  before insert or update on public.jobs
  for each row execute function public.protect_job_columns();

-- 4. Unique slugs --------------------------------------------------------------
create or replace function public.generate_slug()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  base text;
  candidate text;
  n int := 1;
begin
  base := trim(both '-' from lower(regexp_replace(
            concat_ws('-', new.title, new.company_name, new.city),
            '[^a-z0-9]+', '-', 'gi')));
  if base = '' then base := 'job'; end if;
  candidate := base;
  while exists (select 1 from public.jobs where slug = candidate) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

alter table public.jobs add constraint jobs_slug_key unique (slug);

commit;

-- Check afterwards:
-- select status, count(*) from public.jobs group by status;   -- all 'published'
-- select policyname, cmd from pg_policies where tablename = 'jobs';  -- 4 rows
