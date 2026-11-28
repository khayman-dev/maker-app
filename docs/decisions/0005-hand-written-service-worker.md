# 0005. Hand-written service worker, no library

**Status:** Accepted
**Date:** 2026-11-28

## Context

M0 needs a service worker that caches the app's screens so the home screen app opens with no connection (MOB-5, architecture Section 7). Libraries such as Serwist generate one, but each adds a dependency and build setup.

## Decision

- Write the service worker by hand in `public/sw.js`, with no new dependency.
- Screens use network first, then the saved copy when offline. Built files in `/_next/static/` and icons use the saved copy first, since their names change with each build.
- Requests to other sites (such as Supabase) and to `/api/` and `/auth/` routes always go to the network.
- Cache names start with `stash-` and carry a version. Bumping the version clears old copies.
- The service worker is registered in production builds only.

## Why

- The M0 job is small: about 100 lines, easy to read and review.
- No new dependency to approve, update, or keep working with each Next.js release.
- Offline data in M6 uses Dexie (IndexedDB), not the service worker cache, so the service worker stays simple.

## Consequences

- Changes to `public/sw.js` need a version bump to clear old caches on phones.
- Offline behavior can't be checked in `npm run dev`. Use `npm run build` and `npm run start`.
- If offline needs grow beyond screens, such as background sync, revisit a library in a new record.
