-- Spoken descriptions (core): the text of each description recorded for an
-- item. Architecture Section 3, "Core stash". Part of M2 Voice entry.
--
-- Only the text is stored. The audio never reaches the database: the phone
-- sends it to the app's server to be turned into text, and drops it once the
-- item is saved. There is no playback (VOICE-6). The text is searchable
-- (SRCH-1).
--
-- Several rows per item are allowed, for adding details by voice later
-- (VOICE-9).
--
-- Covers VOICE-6, SRCH-1, ARCH-5.

create table public.spoken_descriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now(),
  constraint spoken_descriptions_text_not_blank check (btrim(text) <> '')
);

create index spoken_descriptions_item_id_idx on public.spoken_descriptions (item_id, created_at);
create index spoken_descriptions_user_id_idx on public.spoken_descriptions (user_id);

comment on table public.spoken_descriptions is
  'Text of each spoken description recorded for an item. The audio is not stored (VOICE-6).';

-- Row-level security (ARCH-5, DATA-4). A description must belong to one of
-- the user's own items.
alter table public.spoken_descriptions enable row level security;

create policy "Read own spoken descriptions" on public.spoken_descriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Add own spoken descriptions" on public.spoken_descriptions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "Delete own spoken descriptions" on public.spoken_descriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- The text is kept as it was heard, so there is no update. Signed-out
-- visitors (anon) get nothing.
grant select, insert, delete on public.spoken_descriptions to authenticated;
