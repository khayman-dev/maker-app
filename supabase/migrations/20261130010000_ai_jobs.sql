-- AI use: one row for every call to an AI provider (core).
-- Architecture Sections 3 and 6. Part of M3.
--
-- Every voice recording and sleeve read adds a row, so one query counts a
-- user's use for the month (BETA-5). Background sleeve reads (CAP-10) will
-- use the same rows to hold their proposed values until review.
--
-- Users can read their own rows. They can add rows and record how a call
-- ended, but can't change when a row was made, what kind it is, or delete
-- rows, so the monthly count can't be undone from the app.
--
-- Covers BETA-5 (counting; the limit stays off for the alpha), ARCH-5.

create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  status text not null default 'running',
  item_id uuid references public.items (id) on delete set null,
  result jsonb,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint ai_jobs_kind_valid check (kind in ('voice', 'voice_text', 'sleeve')),
  constraint ai_jobs_status_valid check (status in ('waiting', 'running', 'done', 'failed'))
);

create index ai_jobs_user_month_idx on public.ai_jobs (user_id, created_at);

comment on table public.ai_jobs is
  'One row per call to an AI provider. Counts monthly use (BETA-5) and will hold background reads (CAP-10).';
comment on column public.ai_jobs.kind is
  'voice: a recording turned into text and details. voice_text: the same text read again for another item type. sleeve: a pattern sleeve read.';

-- Row-level security (ARCH-5, DATA-4).
alter table public.ai_jobs enable row level security;

create policy "Read own AI jobs" on public.ai_jobs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Add own AI jobs" on public.ai_jobs for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (item_id is null or exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid())))
  );
create policy "Finish own AI jobs" on public.ai_jobs for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Only these columns can be set or changed from the app. created_at and kind
-- can't be changed after the fact, and there's no delete. Signed-out
-- visitors (anon) get nothing.
grant select on public.ai_jobs to authenticated;
grant insert (kind, status, item_id) on public.ai_jobs to authenticated;
grant update (status, result, error, finished_at) on public.ai_jobs to authenticated;
