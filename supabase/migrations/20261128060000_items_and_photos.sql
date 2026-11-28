-- Items and photos (core), plus private photo storage.
-- Architecture Section 3, "Core stash". First part of M1 Fast capture.
--
-- Covers STASH-1, STASH-2, STASH-5, CAP-1 to CAP-3, INV-1, INV-5, ARCH-1,
-- ARCH-5, ARCH-8, UNIT-1, MOB-2.

-- ---------------------------------------------------------------------------
-- Shared helper: keep updated_at current on every change.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Lets items check that the item type belongs to the item's collection type.
alter table public.item_types
  add constraint item_types_id_collection_type_unique unique (id, collection_type_id);

-- ---------------------------------------------------------------------------
-- items: one row per stash or wishlist item. Each cut of fabric is its own
-- item (STASH-5). A rough record may have only an item type and a photo
-- (STASH-2). The app checks that a saved item has a name or a photo.
-- ---------------------------------------------------------------------------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection_type_id uuid not null references public.collection_types (id) on delete restrict,
  item_type_id uuid not null,
  name text,
  -- allocated is allowed here, but only add-on code sets it (decision 0008).
  status text not null default 'available',
  storage_location text,
  -- Date acquired, with how much of it is known (full date, month, or year).
  -- Month and year precision store the first day of the month or year.
  date_acquired date,
  date_acquired_precision text,
  -- Remaining amount as a measurement: amount, unit, and the text the user
  -- entered (UNIT-1 to UNIT-3, INV-4).
  remaining_amount numeric,
  remaining_unit text,
  remaining_text text,
  notes text,
  -- Item-type-specific attributes, checked against attribute_definitions (ARCH-1).
  attributes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_type_id, collection_type_id)
    references public.item_types (id, collection_type_id) on delete restrict,
  constraint items_status_valid check (
    status in ('wishlist', 'available', 'allocated', 'used', 'removed')
  ),
  constraint items_date_precision_valid check (
    (date_acquired is null and date_acquired_precision is null)
    or (date_acquired is not null and date_acquired_precision is not null
        and date_acquired_precision in ('day', 'month', 'year'))
  ),
  constraint items_attributes_is_object check (jsonb_typeof(attributes) = 'object')
);

create index items_user_id_idx on public.items (user_id);
create index items_user_type_idx on public.items (user_id, item_type_id);

comment on table public.items is
  'Stash and wishlist items. Shared fields are columns; type-specific attributes are in attributes.';

create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.set_updated_at();

-- An item's status must be one its item type allows. Patterns can't be
-- "used" (INV-5).
create function public.items_check_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.item_types t
    where t.id = new.item_type_id and new.status = any (t.allowed_statuses)
  ) then
    raise exception 'Status % is not allowed for this item type', new.status
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger items_check_status
  before insert or update of status, item_type_id on public.items
  for each row execute function public.items_check_status();

-- ---------------------------------------------------------------------------
-- photos: one or more per item, in order. A pattern's front and back sleeve
-- photos belong to one item (CAP-3). Files live in the private "photos"
-- storage bucket under <user_id>/<item_id>/.
-- ---------------------------------------------------------------------------
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  -- Resized photo, about 1600 px on the long side (decision 0004).
  storage_path text not null,
  -- Small thumbnail, about 30 KB, for the photo grid and offline copy.
  thumbnail_path text not null,
  position integer not null default 0,
  width integer,
  height integer,
  created_at timestamptz not null default now()
);

create index photos_item_id_idx on public.photos (item_id, position);
create index photos_user_id_idx on public.photos (user_id);

comment on table public.photos is
  'Item photos in order. Files are in the private photos bucket under <user_id>/<item_id>/.';

-- ---------------------------------------------------------------------------
-- Row-level security (ARCH-5, DATA-4). Users see and change only their own.
-- ---------------------------------------------------------------------------
alter table public.items enable row level security;
alter table public.photos enable row level security;

create policy "Read own items" on public.items for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Add own items" on public.items for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Change own items" on public.items for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Delete own items" on public.items for delete to authenticated
  using (user_id = (select auth.uid()));

-- A photo must belong to one of the user's own items.
create policy "Read own photos" on public.photos for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Add own photos" on public.photos for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "Change own photos" on public.photos for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.items i where i.id = item_id and i.user_id = (select auth.uid()))
  );
create policy "Delete own photos" on public.photos for delete to authenticated
  using (user_id = (select auth.uid()));

-- Signed-out visitors (anon) get nothing.
grant select, insert, update, delete on public.items, public.photos to authenticated;

-- ---------------------------------------------------------------------------
-- Photo storage: a private bucket. Files are read through signed URLs.
-- Each user's files sit under a folder named with their user id.
-- JPEG only, since the phone converts before upload (decision 0004).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Read own photo files" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Add own photo files" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Change own photo files" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Delete own photo files" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
