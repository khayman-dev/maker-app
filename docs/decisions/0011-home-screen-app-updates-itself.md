# 0011. The home screen app checks for a newer version and reloads

**Status:** Accepted
**Date:** 2026-11-29

## Context
iOS keeps the home screen app in memory for days. After a deployment, the copy on the phone still runs the old screen code but gets new screens from the server. On 2026-11-29 this drew an Add an item screen with no Done, Cancel, or Back, so there was no way out until the app was closed and reopened.

## Decision
- Each build gets an ID (`STASH_BUILD_ID`, from Vercel's deployment ID), built into both the server and the phone's copy.
- `/api/version` returns the live build's ID. It needs no sign-in and shows nothing else.
- When you come back to the app (at most once a minute), `UpdateCheck` asks for it. If it differs:
  - Home, sign-in, Stash, and item pages reload straight away. Nothing typed can be lost there.
  - Add an item and Edit show "A new version of the app is ready" with a Reload button, and reload when you next move to a screen with nothing to lose.
- Vercel's Skew Protection setting was the other option. Not chosen: it's a hosting setting that may depend on the plan, and it doesn't cover a copy kept in memory for days.

## Why
- Fixes broken mixed screens without asking you to close the app after each update.
- Never throws away photos or typed values without asking.
- No new dependency and no hosting setting change.

## Consequences
- One small request each time you return to the app, at most once a minute.
- The first update after this ships still needs one manual close and reopen, because the copy in memory doesn't have this code yet.
- Offline, the check fails quietly and tries again next time (M6 offline work should keep it that way).
