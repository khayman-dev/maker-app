-- Configuration tables: what each craft is made of (architecture Section 3).
-- Crafts, item types, and attribute definitions are shared configuration,
-- changed only by migrations. List values and rule sets hold the starting
-- values (user_id is null) plus each user's own additions (user_id set).
--
-- Covers ARCH-1, ARCH-2, ARCH-3, ARCH-5, ARCH-8, STASH-3, MEAS-2.
-- The "grant API access to new tables automatically" setting is off,
-- so each table grants access explicitly below.

-- ---------------------------------------------------------------------------
-- crafts: sewing now; knitting, quilting, and others later.
-- ---------------------------------------------------------------------------
create table public.crafts (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

comment on table public.crafts is 'A type of making, such as sewing. Shared configuration.';

-- ---------------------------------------------------------------------------
-- item_types: fabric, pattern, interfacing, and so on. Each belongs to a craft.
-- ---------------------------------------------------------------------------
create table public.item_types (
  id uuid primary key default gen_random_uuid(),
  craft_id uuid not null references public.crafts (id) on delete restrict,
  key text not null,
  label text not null,
  -- Consumables are used up by projects (fabric, thread). Patterns are reusable.
  is_consumable boolean not null default true,
  -- Inventory statuses this type may use (INV-1). Patterns have no "used".
  allowed_statuses text[] not null
    default array['wishlist', 'available', 'allocated', 'used', 'removed'],
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (craft_id, key),
  constraint item_types_statuses_valid check (
    allowed_statuses <@ array['wishlist', 'available', 'allocated', 'used', 'removed']
  )
);

comment on table public.item_types is 'Kinds of stash item for a craft. Shared configuration.';

-- ---------------------------------------------------------------------------
-- attribute_definitions: the craft-specific attributes of each item type.
-- Item values live in items.attributes (JSONB) and are checked against these.
-- Shared item fields (name, status, location, date acquired, notes) are
-- columns on items, not definitions here (ARCH-1).
-- ---------------------------------------------------------------------------
create table public.attribute_definitions (
  id uuid primary key default gen_random_uuid(),
  item_type_id uuid not null references public.item_types (id) on delete cascade,
  key text not null,
  label text not null,
  -- text: free text. list: values from list_values. number: plain number.
  -- measurement: amount, unit, and original text (UNIT-1 to UNIT-3).
  -- date: full date, month and year, or year. url: web address.
  -- structured: a nested record, such as a yardage chart. config.shape names it.
  data_type text not null,
  is_multi_value boolean not null default false,
  -- For list attributes, and for measurements that also accept a label
  -- (fabric weight: light, medium, heavy, or oz/gsm).
  list_key text,
  -- Units offered for measurements. Null means any unit, or none (UNIT-5).
  allowed_units text[],
  -- Extra settings, such as the shape of a structured attribute.
  config jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (item_type_id, key),
  constraint attribute_definitions_data_type_valid check (
    data_type in ('text', 'list', 'number', 'measurement', 'date', 'url', 'structured')
  ),
  constraint attribute_definitions_list_has_key check (
    data_type <> 'list' or list_key is not null
  )
);

comment on table public.attribute_definitions is
  'Craft-specific attributes per item type. Voice entry and photo reading build prompts from these (ARCH-7). Shared configuration.';

-- ---------------------------------------------------------------------------
-- list_values: starting lists, plus values each user adds (STASH-3).
-- user_id null = starting value, visible to everyone.
-- craft_id null = shared across crafts, such as measurement types (ARCH-9).
-- ---------------------------------------------------------------------------
create table public.list_values (
  id uuid primary key default gen_random_uuid(),
  list_key text not null,
  craft_id uuid references public.crafts (id) on delete cascade,
  -- Stored on items. Stays stable if the label changes.
  value text not null,
  -- Shown to the user.
  label text not null,
  sort_order integer not null default 0,
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint list_values_unique unique nulls not distinct (list_key, value, user_id)
);

create index list_values_user_id_idx on public.list_values (user_id);
create index list_values_list_key_idx on public.list_values (list_key);

comment on table public.list_values is
  'Values for list attributes. user_id null = starting value for everyone; set = added by that user.';

-- ---------------------------------------------------------------------------
-- rule_sets: matching and size rules per craft (ARCH-3).
-- user_id null = default rules; set = that user's changes to them.
-- ---------------------------------------------------------------------------
create table public.rule_sets (
  id uuid primary key default gen_random_uuid(),
  craft_id uuid not null references public.crafts (id) on delete cascade,
  key text not null,
  rules jsonb not null,
  user_id uuid default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rule_sets_unique unique nulls not distinct (craft_id, key, user_id)
);

create index rule_sets_user_id_idx on public.rule_sets (user_id);

comment on table public.rule_sets is
  'Matching and size rules per craft. user_id null = defaults; set = that user''s changes.';

-- ---------------------------------------------------------------------------
-- Row-level security (ARCH-5, DATA-4).
-- ---------------------------------------------------------------------------
alter table public.crafts enable row level security;
alter table public.item_types enable row level security;
alter table public.attribute_definitions enable row level security;
alter table public.list_values enable row level security;
alter table public.rule_sets enable row level security;

-- Shared configuration: any signed-in user can read. No write policies,
-- so only migrations change it.
create policy "Signed-in users read crafts"
  on public.crafts for select to authenticated using (true);

create policy "Signed-in users read item types"
  on public.item_types for select to authenticated using (true);

create policy "Signed-in users read attribute definitions"
  on public.attribute_definitions for select to authenticated using (true);

-- Starting values plus the user's own. Users change only their own rows.
create policy "Read starting and own list values"
  on public.list_values for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));

create policy "Add own list values"
  on public.list_values for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Change own list values"
  on public.list_values for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Delete own list values"
  on public.list_values for delete to authenticated
  using (user_id = (select auth.uid()));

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

-- ---------------------------------------------------------------------------
-- API access. Signed-out visitors (anon) get nothing.
-- ---------------------------------------------------------------------------
grant select on public.crafts, public.item_types, public.attribute_definitions
  to authenticated;

grant select, insert, update, delete on public.list_values, public.rule_sets
  to authenticated;
