# CLAUDE.md

Instructions for Claude Code in this repo. Read this file first in every session.

## What this is

An app for makers to track their stash of supplies, patterns, and tools. Sewing is the first craft. Other crafts come later, so craft-specific details live in data, not in code.

- Requirements: `docs/requirements.md` (IDs such as CAP-1 and MATCH-5)
- Architecture: `docs/architecture.md`
- Decisions: `docs/decisions/` (one short record per major choice)

When a request conflicts with these docs, stop and ask. Do not change scope on your own.

## Current milestone

**M0 Setup.** Goal: an empty app that signs in, runs on Vercel, and installs on the iPhone home screen.

- [x] Scaffold Next.js (App Router) with TypeScript, Tailwind CSS, and ESLint. `create-next-app` refuses a folder that holds `CLAUDE.md` and `README.md`, so scaffold into a temporary folder and move the files in. Keep the existing `README.md`, `CLAUDE.md`, and `docs/`.
- [x] Add `src/config/brand.ts` with the display name, short name, and tagline.
- [x] Add the PWA manifest, built from `brand.ts`, plus app icons.
- [x] Add a service worker that caches the app's screens. Offline data comes in M6.
- [x] Set up Supabase: a dev project and a live project. Add the Supabase client for browser and server.
- [x] Add email sign-in with Supabase Auth. Sign-in emails read the name from `brand.ts` and the address from the current domain.
- [ ] Create the first migration with the configuration tables (`crafts`, `item_types`, `attribute_definitions`, `list_values`, `rule_sets`) and seed sewing. Every user-owned table gets `user_id` and row-level security.
- [ ] Set up Vitest. Add one passing test so the test command works.
- [ ] Deploy to Vercel at the free Vercel address. Add environment variables in Vercel.
- [ ] Confirm the app installs on the iPhone home screen and signs in from there.

Update this checklist as items finish. When M0 is done, replace this section with M1 from `docs/architecture.md` Section 10.

## Stack

- Next.js (App Router), React, TypeScript (strict mode)
- Tailwind CSS
- Supabase: Postgres, Auth, Storage
- Vercel hosting
- Claude API for photo reading and attribute extraction
- OpenAI transcription API for speech to text (the Claude API does not accept audio)
- Dexie (IndexedDB) for the offline copy, from M6
- Vitest for tests

Ask before adding any other dependency.

## Folder layout

```
src/
  app/              Routes and screens
  components/       Shared UI components
  config/brand.ts   Product name and tagline. The only place the name appears.
  lib/
    supabase/       Supabase clients and typed queries
    ai/             AI service layer. One adapter file per provider.
    rules/          Units, size, and match modules. Pure TypeScript, no UI.
    offline/        Dexie database and sync (M6)
supabase/
  migrations/       SQL migrations, one per change
  seed.sql          Sewing item types, attributes, and starting lists
tests/              Rules tests built from requirements Section 8
docs/               Requirements, architecture, decisions
```

## Rules

### Naming

- Never hard-code the product name. Use `brand.ts`.
- Use the code name `stash` for internal identifiers: the offline database (`stash-db`), service worker cache names, and the app's own environment variables (`STASH_` prefix).
- Provider keys keep the names their SDKs expect, such as `NEXT_PUBLIC_SUPABASE_URL`, `ANTHROPIC_API_KEY`, and `OPENAI_API_KEY`.
- Keep the brand name out of tables, columns, folders, environment variables, and Supabase and Vercel project names.

### Data model

- Shared item fields are columns. Craft-specific attributes go in the `attributes` JSONB field and are checked against `attribute_definitions` (ARCH-1, ARCH-2).
- Store every measurement as amount, unit, and original text. Never overwrite what the user entered (UNIT-1 to UNIT-4).
- Every user-owned table has `user_id` and row-level security from the first migration (ARCH-5).
- Schema changes go in a new migration file. Never edit a migration that has run on the live project.

### AI service layer

- Only `src/lib/ai/` knows which providers are used (ARCH-6). Screens call functions such as `transcribe`, `readPatternSleeve`, and `extractAttributes`.
- AI calls run on the server. API keys never reach the browser.
- Model names live in one config file inside `src/lib/ai/`.
- AI output is a proposal. Nothing is saved until the user reviews it (CAP-6, VOICE-3).
- Never send people or body measurement data to an AI provider (DATA-3).

### Photos

- Resize on the phone to about 1600 px on the long side, as JPEG, before upload. Make a thumbnail of about 30 KB for the offline copy.

### Rules engine

- Units, size, and match logic lives in `src/lib/rules/` with no UI or database code.
- Each requirements Section 8 example becomes a test.

## Working style

- The product owner reviews each change and tests on her iPhone. Keep changes small and focused on one task.
- Work on a branch and open a pull request for each change. Do not push to `main`.
- Explain changes in plain language in the pull request, with the requirement IDs covered.
- Run lint, type check, and tests before each pull request.
- When a choice affects the architecture, add a decision record in `docs/decisions/` using the template there.
- Ask before deleting data, changing the live Supabase project, or changing Vercel settings.
