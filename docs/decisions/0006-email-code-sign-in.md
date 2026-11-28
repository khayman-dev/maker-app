# 0006. Sign in with an emailed code, not a link

**Status:** Accepted
**Date:** 2026-11-28

## Context

M0 adds email sign-in with Supabase Auth. Supabase can email either a sign-in link or a one-time code. The app is used mostly as an iPhone home screen app. On iPhone, a link in an email opens in Safari, and the home screen app keeps its own storage, separate from Safari (architecture Section 6).

## Decision

- Sign in with an emailed one-time code typed into the app (`signInWithOtp`, then `verifyOtp`).
- The sign-in email is built from `brand.ts` by `npm run email-templates` and pasted into each Supabase project's email templates. The email's link uses `{{ .RedirectTo }}`, which the app sets to the address it is running on.
- A Next.js proxy (`src/proxy.ts`) refreshes the session on each request and sends signed-out visitors to `/sign-in`.

## Why

- A link would sign in Safari, not the home screen app, so the app would stay signed out.
- Typing a code works the same on phone and computer. iPhone can also fill in the code from Mail.
- Supabase keeps email templates in its dashboard, not in code. Generating them from `brand.ts` keeps the product name in one place.

## Consequences

- After a change to `brand.ts`, run `npm run email-templates` and paste the result into both Supabase projects. See `supabase/templates/README.md`.
- Supabase's built-in email service sends only to members of the Supabase organization, a few emails per hour. That's enough for the alpha. The beta needs custom email (SMTP), which also sets the sender name.
- Anyone with an address that Supabase will email can create an account. Row-level security keeps each account's data separate. Turn off new sign-ups in Supabase if needed.
