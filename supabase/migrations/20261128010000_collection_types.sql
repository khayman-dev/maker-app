-- Rename crafts to collection_types (architecture Draft 3, Section 3).
-- A craft is one kind of collection type. Later collection types can cover
-- non-craft inventories, such as a home inventory (ARCH-13).
--
-- Only stash-dev has data, so this renames in place. Grants, row-level
-- security, and existing rows carry over with the rename.
--
-- Covers ARCH-2, ARCH-8, ARCH-13. Decision 0008.

-- ---------------------------------------------------------------------------
-- crafts -> collection_types
-- ---------------------------------------------------------------------------
alter table public.crafts rename to collection_types;
alter table public.collection_types rename constraint crafts_pkey to collection_types_pkey;
alter table public.collection_types rename constraint crafts_key_key to collection_types_key_key;

-- kind: craft (sewing, knitting) or other (a personal collection, a home
-- inventory). Existing rows are crafts. New rows must state their kind.
alter table public.collection_types
  add column kind text not null default 'craft',
  add constraint collection_types_kind_valid check (kind in ('craft', 'other'));
alter table public.collection_types alter column kind drop default;

comment on table public.collection_types is
  'A kind of inventory, such as sewing. Crafts are one kind. Shared configuration.';
comment on column public.collection_types.label is
  'Display label shown to users, such as Sewing.';
comment on column public.collection_types.kind is
  'craft or other. Only crafts can define matching and size rules for an add-on (MOD-3).';

alter policy "Signed-in users read crafts" on public.collection_types
  rename to "Signed-in users read collection types";

-- ---------------------------------------------------------------------------
-- item_types.craft_id -> collection_type_id
-- ---------------------------------------------------------------------------
alter table public.item_types rename column craft_id to collection_type_id;
alter table public.item_types
  rename constraint item_types_craft_id_fkey to item_types_collection_type_id_fkey;
alter table public.item_types
  rename constraint item_types_craft_id_key_key to item_types_collection_type_id_key_key;

comment on table public.item_types is
  'Kinds of item for a collection type. Shared configuration.';

-- ---------------------------------------------------------------------------
-- list_values.craft_id -> collection_type_id
-- Null still means the list is shared across collection types (ARCH-9).
-- ---------------------------------------------------------------------------
alter table public.list_values rename column craft_id to collection_type_id;
alter table public.list_values
  rename constraint list_values_craft_id_fkey to list_values_collection_type_id_fkey;

-- rule_sets.craft_id is not renamed here. The next migration removes
-- rule_sets from core, and the add-on migration recreates it.
