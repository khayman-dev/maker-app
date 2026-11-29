# 0008. Core inventory app plus a Projects and Matching add-on

**Status:** Accepted, partly replaced by 0009 (the add-on flag is no longer tied to paid plans, since GA-6 is removed)
**Date:** 2026-11-28

## Context

Requirements Draft 7 splits the product in two. The core captures, describes, finds, and tracks items for any inventory. The Projects and Matching add-on adds projects, people, measurements, size suggestions, and matching for makers. The add-on is turned on or off per account (MOD-1) and may become part of a paid plan (GA-6). The core must work fully with every add-on off (ARCH-11), and core code must not depend on add-on code (ARCH-12).

Later collection types may describe non-craft inventories, such as a home inventory (ARCH-13), so "craft" is too narrow a name for the top-level configuration table.

This replaces the parts of 0007 that put `rule_sets` in the core configuration tables and named the top table `crafts`.

## Decision

- Code is split into `src/core` and `src/modules/<key>`. The first add-on key is `projects`.
- `src/core` never imports from `src/modules`. Add-ons may import from core. The app shell in `src/app` is the one place that loads add-ons. An ESLint `no-restricted-imports` rule enforces this.
- Add-ons connect to core screens only through an extension registry in `src/core/extensions`. It holds navigation entries, item detail panels, extra statuses, search filters, item actions, and export sections. With no add-on registered, the core looks complete on its own.
- The `crafts` table becomes `collection_types`, with a `kind` (`craft` or `other`). Foreign keys `craft_id` become `collection_type_id`.
- `rule_sets` moves out of core into the add-on's own migrations in `supabase/migrations-projects/`.
- A core `account_addons` table records which add-ons each account has on. Users can read their own rows but not change them, so later plan rules can control them (GA-6).
- Core tables never reference add-on tables. Add-on tables may reference core tables.
- `items.status` keeps `allocated` as an allowed value, but only add-on code sets it. With the add-on off, core screens show allocated items as available (MOD-5).

## Why

- The core can serve other markets later without carrying maker-only features.
- A lint rule catches a wrong import before review, which is cheaper than finding it later.
- Keeping add-on tables and migrations separate means turning the add-on off never breaks the core, and its data stays in place (MOD-4).
- Making users unable to change their own add-on flag keeps paid plans possible without a schema change.

## Consequences

- New features need a clear home. If a core screen needs add-on behavior, it goes through the registry, not a direct import.
- Migrations now live in two folders. When applying by hand, run files from both folders in timestamp order. If the project moves to the Supabase CLI, which reads one folder, switch to a `projects_` name prefix instead.
- Every add-on server route must check the account's add-on flag, so a hidden screen can't be reached by URL.
- For the alpha, the add-on is turned on with a short SQL script, not from a screen.
