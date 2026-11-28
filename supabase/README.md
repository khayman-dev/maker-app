# Supabase

Two projects: `stash-dev` for testing and `stash-live` for the real stash.

## Applying database changes

Migrations are applied by hand in the Supabase SQL Editor for now.

1. Open the project, then **SQL Editor**, then **New query**.
2. Paste the whole migration file from `migrations/` and click **Run**. Run files in name order. The name starts with the date.
3. If the change comes with seed data, paste and run `seed.sql` next. It is safe to run more than once.
4. Record the run in the table below, in the same pull request or the next one.

Always run on `stash-dev` first. Run on `stash-live` only after the change is merged and checked on dev. Never edit a migration that has run on `stash-live`. Write a new one instead.

## Applied migrations

| Migration | stash-dev | stash-live |
|---|---|---|
| `20261128000000_configuration_tables.sql` + `seed.sql` | 2026-11-28 | Not yet |

## Email

See `templates/README.md` for the sign-in email, custom SMTP, and sign-in addresses.
