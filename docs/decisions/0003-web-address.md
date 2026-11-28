# 0003. Free Vercel address for the alpha, own domain before the beta

**Status:** Accepted
**Date:** 2026-11-27

## Context

The app needs a web address. Vercel gives each project a free address. A custom domain costs about $12 a year.

## Decision

- The alpha uses the free Vercel address.
- The app gets its own domain before the beta, when other people start using it.

## Why

The alpha has one user, so a custom domain adds cost with no benefit. Beta testers need a clear, trusted address. The domain should follow the final product name, which is not chosen yet.

## Consequences

Before the beta:

- Settle the product name and buy the matching domain.
- Add the domain in Vercel.
- Update the Supabase sign-in redirect addresses.
- Reinstall the home screen app from the new address, since the offline copy is stored per address.
