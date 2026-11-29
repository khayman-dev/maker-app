# CLAUDE.md

Instructions for Claude Code in this repo. Read this file first in every session.

## What this is

An app for makers to track their stash of supplies, patterns, and tools. Sewing is the first craft. Other crafts come later, so craft-specific details live in data, not in code.

- Requirements: `docs/requirements.md` (IDs such as CAP-1 and MATCH-5)
- Architecture: `docs/architecture.md`
- Decisions: `docs/decisions/` (one short record per major choice)

When a request conflicts with these docs, stop and ask. Do not change scope on your own.

## Current milestone

**M3 Pattern reading (core).** Goal: photograph a pattern sleeve, front and back, and the app proposes its details, including the whole yardage and body measurement charts. Many sleeves can be captured in a row and read in the background, then reviewed later. Nothing is saved until the user reviews it. Covers CAP-4, CAP-6 to CAP-10, and VOICE-7 (`docs/architecture.md` Section 11).

- [x] Early test: before building sleeve reading, try Claude on photos of five real pattern sleeves and check how well it reads the yardage and body measurement charts (architecture Sections 11 and 15). The photos are personal, so they stay out of the repo (OSS-3). Use the preview-only page `/test/sleeve`, which shows everything read and saves nothing. Done 2026-11-29 with five patterns. It led to fabric widths per yardage row, materials and nap notes, up to six photos, finished garment measurements, ranges, measurement names kept as printed, and sleeve-style tables (#44 to #48).
- [x] AI use count: an `ai_jobs` table, with a row for every photo read and voice recording, and the monthly count in the AI layer. `STASH_AI_MONTHLY_LIMIT` stays unset for the alpha (BETA-5, architecture Section 6). This was planned for M2 and M3, so voice recordings start counting too.
- [x] Sleeve reading: `readPatternSleeve` in `src/core/ai/` proposes pattern details from up to six photos of the sleeve and/or instructions, including views, fabric recommendations, the yardage chart, the body measurement chart, finished garment measurements, notions, and sizes (CAP-4, decision 0015). Done 2026-11-29 (#50, #51).
- [x] Review a sleeve read on Add an item before saving. Each short detail is correctable or removable. Each chart (yardage, body measurements, finished measurements) gets consistency checks and a spot check of one entry plus any flagged entries, and is saved marked as spot-checked. The whole chart can be viewed and edited on the item later (CAP-6, decision 0014). Wherever charts are shown, name each view with its description, such as "View A (Jacket)" (`viewCaption` in `src/core/attributes/patternViews.ts`). Asked for by the product owner on 2026-11-29. Built in steps: (1) read and review the short details on Add an item, with charts saved as read and marked "not checked yet", and charts shown read-only on the item screen; (2) the spot check before saving on Add an item, then for patterns already saved as not checked, from the item screen; (3) editing charts on a computer only, not on the phone (product owner, 2026-11-29). Steps 1 and 2 are done (2026-11-29). Step 3 is split in two: (3a) change, clear, or fill in any amount in the grid, with a tick box that marks a chart "checked" (product owner, 2026-11-29); (3b) add or remove rows and sizes, and rename row labels such as widths and measurement names. Done 2026-11-29 (#50 to #54).
- [ ] When a photo can't be read: keep the photos and ask the user to retake them, with tips on background and lighting. Charts are never typed in by hand; short details can still be typed on the item (CAP-7, product owner, 2026-11-29). In review.
- [ ] Bulk capture: choose an item type and take photos one after another. Each is saved as a rough record. For patterns, the front and back of each sleeve make one item (CAP-8, CAP-9).
- [ ] Background reads and a review list: bulk-captured sleeves are read in the background, and the proposed values wait in a review list. The photos stay saved until then (CAP-10).
- [ ] When a spoken description and a photo read propose different values for the same detail, show both and let the user choose (VOICE-7).

- [ ] Before M3 is done: decide whether to move the sewing-specific reading rules out of `readPatternSleeve.ts` into the collection type's data, so a fork for another craft changes data, not code (architecture Section 13, "Reading is tuned per craft"). Otherwise plan it for M8.

Update this checklist as items finish. Split an item into smaller pull requests when it is large. When M3 is done, replace this section with M4 from `docs/architecture.md` Section 11.

Notes:

- M2 is done (2026-11-29). Voice entry is live. To test a recording that can't be processed, add `?test-voice-failure` to the Add an item address on a preview. It's always off on the live app.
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
- AI output is a proposal. Nothing is saved until the user reviews it (CAP-6, VOICE-3). Pattern charts are the exception: the user spot-checks them, confirming one entry per chart plus any the app's consistency checks flag, and they're saved marked as spot-checked (decision 0014).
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
