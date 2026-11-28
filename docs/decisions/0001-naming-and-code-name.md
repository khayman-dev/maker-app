# 0001. Product name in one config file, code name `stash`

**Status:** Accepted
**Date:** 2026-11-27

## Context

The product name is not final. Candidates are Benchwork and Benchstock. Building starts before the name is chosen.

## Decision

- The display name, short name, and tagline live only in `src/config/brand.ts`. Screens, page titles, the PWA manifest, and sign-in emails read from it.
- Internal identifiers use the code name `stash`: the offline database (`stash-db`), service worker cache names, and the app's own environment variables (`STASH_` prefix).
- The brand name stays out of tables, columns, folders, environment variables, and Supabase and Vercel project names.

## Why

A rename should need no code changes. Internal names must never change, because renaming the offline database or caches would wipe the offline copy on every phone.

## Consequences

- A rename means editing `brand.ts`, swapping icons and logos, adding the new domain in Vercel with a redirect, and renaming the repo.
- Later native apps need neutral app IDs, since those can't change after release.
