# CLAUDE.md

Instructions for Claude Code in this repo. Read this file first in every session.

## What this is

An app for makers to track their stash of supplies, patterns, and tools. Sewing is the first craft. Other crafts come later, so craft-specific details live in data, not in code.

- Requirements: `docs/requirements.md` (IDs such as CAP-1 and MATCH-5)
- Architecture: `docs/architecture.md`
- Decisions: `docs/decisions/` (one short record per major choice)

When a request conflicts with these docs, stop and ask. Do not change scope on your own.

## Current milestone

**M2 Voice entry (core).** Goal: after taking a photo, or with no photo, say what the item is. The app turns the speech into text, proposes attribute values, and nothing is saved until the user reviews them. Covers VOICE-1 to VOICE-6, VOICE-8, MOB-7, and DATA-6 (`docs/architecture.md` Section 11).

- [x] AI service layer in `src/core/ai/`: one adapter each for OpenAI transcription and Claude, model names in one config file, calls on the server only, and the keys listed in `.env.example` (ARCH-6, OSS-2).
- [x] Record a spoken description from Add an item, with or without a photo, for every item type. A clear start and stop control. Microphone permission asked only when the first recording starts (VOICE-1, MOB-7, DATA-6).
- [x] Turn the recording into text and propose attribute values from it. Details that don't fit an attribute go to notes. Measurements keep the unit the user said, such as "two and a half yards" as 2.5 yd (VOICE-2, VOICE-4, VOICE-5).
- [x] Review screen: the text and the proposed values, each one correctable or removable before saving (VOICE-3, CAP-6).
- [x] Keep the text with the item and delete the audio once the text is saved, with no playback (VOICE-6). The text joins keyword search (SRCH-1).
- [ ] When a recording can't be processed: save the photo as a rough record and keep the audio only until the user retries or discards it. The user can try again, record a new description, or type the details (VOICE-8). The recording is kept on the phone with the saved photo. Trying again from the item screen comes next.

Update this checklist as items finish. Split an item into smaller pull requests when it is large. When M2 is done, replace this section with M3 from `docs/architecture.md` Section 11. VOICE-7 (voice and photo values that disagree) moved to M3, where photo reading arrives.

Notes:

- Voice entry is behind the switch `NEXT_PUBLIC_STASH_VOICE_ENTRY` (`src/config/features.ts`). It's on for Vercel previews only. Turn it on for Production when M2 is done, then remove the switch.
- M1 is done (2026-11-29). Start using the app on the real stash now (architecture Section 11). stash-live is in its own Supabase organization on the Pro plan, with daily backups, and stash-dev is in a free organization (architecture Section 10, DATA-1). Done 2026-11-29.
- Before the beta, after the product name is chosen: visual identity. Logo, app icon to replace the placeholder "M", brand colors, and the first-run welcome (BETA-2). Do it alongside buying the domain. Added by the product owner on 2026-11-28.
- M0 is done: the app is on Vercel at `https://maker-app-khayman.vercel.app` and installs and signs in from the iPhone home screen. Hosting settings are in `docs/vercel.md`.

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
  app/                  Routes, screens, and the app shell
    addons.ts           The one place that loads add-ons into the registry
  core/                 Core inventory: items, capture, voice, search, offline, units parsing
    extensions/         The extension registry
    addons/             Reads which add-ons the account has on
    ai/                 AI service layer. One adapter file per provider.
    units/              Units parsing (UNIT-1 to UNIT-3). Pure TypeScript, no UI.
    offline/            Dexie database and sync (M6)
  modules/
    projects/           Projects and Matching add-on
      index.ts          Registers the add-on with the extension registry
      config.ts         Add-on key and display name
      rules/            Conversion, size, and match modules. Pure TypeScript, no UI.
  components/           Shared UI components (core)
  config/brand.ts       Product name and tagline. The only place the name appears.
  lib/supabase/         Supabase clients and typed queries (core)
supabase/
  migrations/           Core SQL migrations, one per change
  migrations-projects/  Add-on SQL migrations
  seed.sql              Sewing item types, attributes, and starting lists (core)
  seed-projects.sql     Sewing matching and size rules (add-on)
  alpha-addons.sql      Turns the add-on on for the alpha
tests/                  Tests, including rules tests from requirements Section 8
docs/                   Requirements, architecture, decisions
```

`src/components`, `src/config`, and `src/lib` count as core. Folders under `src/core` and `src/modules` are created when their milestone starts.

## Rules

### Modules

The app is a core inventory app plus a Projects and Matching add-on, turned on per account (architecture Section 4, decision 0008, ARCH-11, ARCH-12).

- Core code lives in `src/core` and never imports from `src/modules`.
- Add-on code lives in `src/modules/<key>`. It may use core code and connects to core screens only through the extension registry.
- Core tables never reference add-on tables. Add-on migrations stay separate from core migrations.
- Every add-on server route checks the account's add-on flag.

ESLint enforces the import rules, so `npm run lint` fails on a wrong import.

### Naming

- Never hard-code the product name. Use `brand.ts`.
- Use the code name `stash` for internal identifiers: the offline database (`stash-db`), service worker cache names, and the app's own environment variables (`STASH_` prefix).
- Provider keys keep the names their SDKs expect, such as `NEXT_PUBLIC_SUPABASE_URL`, `ANTHROPIC_API_KEY`, and `OPENAI_API_KEY`.
- Keep the brand name out of tables, columns, folders, environment variables, and Supabase and Vercel project names.

### Open source

The repo will go public (architecture Section 13, decision 0009). Keep these true from now on:

- Every key and setting the app reads is an environment variable listed in `.env.example` with a placeholder value (OSS-2).
- Only sample data goes in the repo. No real stash items, personal photos, or tester data in seeds, tests, fixtures, docs, or screenshots (OSS-3).

### Data model

- Shared item fields are columns. Collection-type-specific attributes go in the `attributes` JSONB field and are checked against `attribute_definitions` (ARCH-1, ARCH-2).
- Store every measurement as amount, unit, and original text. Never overwrite what the user entered (UNIT-1 to UNIT-4).
- Every user-owned table has `user_id` and row-level security from the first migration (ARCH-5).
- Schema changes go in a new migration file. Never edit a migration that has run on the live project.

### AI service layer

- Only `src/core/ai/` knows which providers are used (ARCH-6). Screens call functions such as `transcribe`, `readPatternSleeve`, and `extractAttributes`.
- AI calls run on the server. API keys never reach the browser.
- Model names live in one config file inside `src/core/ai/`.
- AI output is a proposal. Nothing is saved until the user reviews it (CAP-6, VOICE-3).
- Never send people or body measurement data to an AI provider (DATA-3). The AI layer is core, so it has no access to add-on tables.

### Photos

- Resize on the phone to about 1600 px on the long side, as JPEG, before upload. Make a thumbnail of about 30 KB for the offline copy.

### Rules engine

- Units parsing (amount, unit, and original text) is core and lives in `src/core/units/`.
- Unit conversion, tolerances, size, and match logic belong to the add-on and live in `src/modules/projects/rules/`. They read settings from the collection type's `rule_sets` row (ARCH-3).
- None of this code touches the UI or the database.
- Each requirements Section 8 example becomes a test. Keep one test that runs the core with every add-on off.

## Working style

- The product owner reviews each change and tests on her iPhone. Keep changes small and focused on one task.
- Work on a branch and open a pull request for each change. Do not push to `main`.
- Explain changes in plain language in the pull request, with the requirement IDs covered.
- Run lint, type check, and tests before each pull request.
- When a choice affects the architecture, add a decision record in `docs/decisions/` using the template there.
- Ask before deleting data, changing the live Supabase project, or changing Vercel settings.
