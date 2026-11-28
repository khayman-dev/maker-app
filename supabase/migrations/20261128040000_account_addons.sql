-- Core account settings: which add-ons each account has turned on
-- (architecture Draft 3, Section 3 and Section 4).
--
-- One row per user and add-on. No row means the add-on is off. Users can
-- read their own rows but not change them, so later plan rules can control
-- them (GA-6). For the alpha, supabase/alpha-addons.sql turns the add-on on.
--
-- The core stores add-on keys as plain text and never references add-on
-- tables (decision 0008).
--
-- Covers MOD-1, MOD-4, ARCH-5, ARCH-11, GA-6.

create table public.account_addons (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Stable internal key, such as projects. The display name lives in the
  -- add-on's own config (architecture Section 12).
  addon_key text not null,
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, addon_key),
  constraint account_addons_key_format check (addon_key ~ '^[a-z][a-z0-9_]*$')
);

comment on table public.account_addons is
  'Which add-ons each account has on. No row = off. Turning one off keeps its data (MOD-4).';

-- ---------------------------------------------------------------------------
-- Row-level security (ARCH-5). Users read only their own rows. No write
-- policies, so only SQL run by the owner (and later, plan rules) changes them.
-- ---------------------------------------------------------------------------
alter table public.account_addons enable row level security;

create policy "Read own add-ons"
  on public.account_addons for select to authenticated
  using (user_id = (select auth.uid()));

-- Signed-out visitors (anon) get nothing.
grant select on public.account_addons to authenticated;
