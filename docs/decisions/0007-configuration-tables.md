# 0007. Shared configuration tables, with per-user list values and rules

**Status:** Accepted, partly replaced by 0008 (`crafts` renamed to `collection_types`, `rule_sets` moved to the add-on)
**Date:** 2026-11-28

## Context

The first migration creates the configuration tables (architecture Section 3): `crafts`, `item_types`, `attribute_definitions`, `list_values`, and `rule_sets`. Users can add their own list values (STASH-3) and change the size rules (Section 7). Every user-owned table needs `user_id` and row-level security (ARCH-5).

## Decision

- `crafts`, `item_types`, and `attribute_definitions` are shared configuration with no `user_id`. Signed-in users can read them. Only migrations change them.
- `list_values` and `rule_sets` hold the starting values with no `user_id`, plus each user's additions and changes with their `user_id`. Users see both, and can change only their own rows.
- Attribute definitions belong to an item type, not to the craft. The same attribute can differ between types, such as fabric construction (woven or knit) and interfacing construction (woven, knit, or nonwoven).
- Pattern charts, fabric recommendations, views, and required notions are `structured` attributes. Their fields are listed in `config`.
- Measurement types and person relationships are lists with no craft, so all crafts share them (ARCH-9).
- Default size and match rules, including the proposed tolerances, are JSON in `rule_sets`, so they can change without a code change (ARCH-3).
- Signed-out visitors get no access. Grants are explicit, since new tables are not exposed to the API automatically.
- For now, migrations are pasted into the Supabase SQL Editor by hand, and `supabase/README.md` records where each one has run.

## Why

- One set of starting values serves every user, and personal additions stay private.
- Shared configuration can't be changed from the app, only through reviewed migrations.
- Per-item-type definitions keep voice entry and photo reading prompts specific to each type (ARCH-7).

## Consequences

- When the app reads a list, it gets the starting values and the user's own values together. Duplicates between them are prevented in the app.
- A new craft needs a migration that adds its craft, item types, attributes, lists, and rules.
- Applying migrations by hand means keeping the table in `supabase/README.md` up to date. Switch to the Supabase CLI if that becomes error-prone.
