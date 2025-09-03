-- =============================
-- 1) SQL: jobs table + RLS
-- Save as: supabase/migrations/xxxxx_add_jobs_table.sql
-- =============================
/*
Creates a minimal jobs table to track audio processing.
Each job belongs to a user (auth.uid()).
*/

-- Table
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  created_at timestamptz not null default now(),
  status text not null default 'queued', -- queued | uploaded | processing | done | error
  model text default 'uvr-mdx',         -- model choice
  stems text[] default '{vocals,drums,bass,other}',
  object_key text not null,             -- storage path of the original upload
  progress int default 0,               -- 0..100
  result jsonb                         -- will hold URLs/keys when done
);

-- RLS
alter table public.jobs enable row level security;

-- Policies: users can manage their own jobs
create policy "jobs_select_own"
  on public.jobs for select
  using (auth.uid() = user_id);

create policy "jobs_insert_own"
  on public.jobs for insert
  with check (auth.uid() = user_id);

create policy "jobs_update_own"
  on public.jobs for update
  using (auth.uid() = user_id);

-- Helper index
create index if not exists jobs_user_id_idx on public.jobs(user_id);
