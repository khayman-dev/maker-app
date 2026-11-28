-- Projects and Matching add-on: matching and size rules per collection type.
-- Moved out of the core configuration tables (decision 0008).
-- Run after the core migrations up to 20261128020000. Then run
-- supabase/seed-projects.sql for the sewing rules.
--
-- user_id null = default rules, visible to every signed-in user.
-- user_id set = that user's changes to them.
--
-- Covers ARCH-3, ARCH-5, MOD-3, MOD-4.

create table public.rule_sets (
  id uuid primary key default gen_random_uuid(),
  collection_type_id uuid not null references public.collection_types (id) on delete cascade,
  key text not null,
  rules jsonb not null,
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rule_sets_unique unique nulls not distinct (collection_type_id, key, user_id)
);

create index rule_sets_user_id_idx on public.rule_sets (user_id);

comment on table public.rule_sets is
  'Projects add-on. Matching and size rules per collection type. user_id null = defaults; set = that user''s changes.';

-- ---------------------------------------------------------------------------
-- Row-level security (ARCH-5, DATA-4). Defaults plus the user's own rows.
-- Users change only their own rows.
-- ---------------------------------------------------------------------------
alter table public.rule_sets enable row level security;

create policy "Read default and own rule sets"
  on public.rule_sets for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy "Add own rule sets"
  on public.rule_sets for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Change own rule sets"
  on public.rule_sets for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Delete own rule sets"
  on public.rule_sets for delete to authenticated
  using (user_id = (select auth.uid()));

-- Signed-out visitors (anon) get nothing.
grant select, insert, update, delete on public.rule_sets to authenticated;
