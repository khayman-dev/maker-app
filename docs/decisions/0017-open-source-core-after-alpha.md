# 0017. Open-source the core after the alpha, and the add-on after the beta

**Status:** Accepted
**Date:** 2026-11-29

## Context

The plan was alpha, then beta, then the open-source release (M8), with an open question on whether the repo goes public after the alpha or after the beta. The core inventory app is done with M3: fast capture, voice entry, and pattern reading with spot-checked charts. The Projects and Matching add-on (M4 and M5) hasn't been started. The project is also a portfolio piece (decision 0009), and the product owner wants to show it now.

## Decision

- Release the core as open source now, right after the alpha (M8a). The add-on's started code is included and described as work in progress.
- Then build the add-on (M4, M5), beta test it with friends (M7), and add it to the open-source release (M8b).
- The license is MIT.
- Before the repo goes public, the live app refuses new sign-ups and has a monthly AI limit set, since its address is in the repo. Beta accounts are added later from the Supabase dashboard.
- The product name is **OnHand**, set in `src/config/brand.ts` (decision 0001). The logo, app icon, brand colors, and domain still come before the beta.
- The repo's history stays as it is. It was checked for secrets and personal photos and has none. Commit author emails stay visible.

## Why

- The core works on its own (ARCH-11), so it's a complete, usable release.
- A public repo can be shown now, with its docs, decision records, and tests.
- Testing the add-on with friends before it goes public keeps the beta's purpose.

## Consequences

- The requirements' phases table and architecture Section 11 show the new order. M8 is split into M8a (core) and M8b (add-on).
- The sample-data seed and moving the sewing reading rules into their own file move to M8b.
- From the release on, `main` is protected, and every change to the database must keep existing data safe for anyone running a copy.
