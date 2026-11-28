# Maker App Architecture

**Status:** Draft 2, approved for the M0 build
**Covers:** Alpha (one user, iPhone and computer), with clear paths to the beta and GA
**Based on:** Maker App Requirements, Draft 6
**Changes from Draft 1:** Added Section 11, Naming (brand config file and the `stash` code name). Added a Product name row to Section 1. Added the product name to the open questions. Decided the domain question: the alpha uses the free Vercel address, and the app gets its own domain before the beta. Decided photo compression: the phone resizes photos to about 1600 px on the long side before upload.

---

## 1. Decisions at a glance

| Area | Proposed choice | Why |
|---|---|---|
| App type | Installable web app (PWA), added to the iPhone home screen | Meets MOB-1. One codebase for phone and computer. |
| Front end | Next.js (React) with TypeScript and Tailwind CSS | Popular, well documented, and recognizable on a resume. Claude Code works well with it. |
| Hosting | Vercel | Free for personal projects. Automatic preview builds for each change. |
| Web address | Free Vercel address for the alpha. Own domain before the beta. | The alpha has one user, so a custom domain adds cost with no benefit. Beta testers get a clear, trusted address. |
| Database, sign-in, photos | Supabase (Postgres, Auth, Storage) | One service covers data, accounts, and photo files. Row-level security keeps each user's data separate from day one. |
| Photo uploads | Resized on the phone to about 1600 px on the long side before upload | Saves storage, upload time, and AI cost. 1600 px keeps sleeve text and charts readable. |
| Photo and text reading | Claude API (vision and structured output) | Reads pattern sleeves and turns spoken descriptions into attribute values. |
| Speech to text | OpenAI transcription API (gpt-4o-mini-transcribe to start) | Low cost, accurate, and accepts the audio format iPhone Safari records. The Claude API does not accept audio, so a separate speech-to-text step is needed. |
| Offline data | IndexedDB on the phone (via the Dexie library), plus a service worker | Meets MOB-5 and MOB-6. |
| Code and workflow | GitHub repo, built with Claude Code | Commit history, decision records, and a live link for the resume. |
| Product name | Kept in one brand config file. Internal code name `stash`. | The product name can change later with no code changes. See Section 11. |

## 2. How the pieces fit

```
iPhone (home screen app)            Computer (browser)
  - Camera and microphone             - Full editing
  - Offline copy of stash
         \                            /
          \                          /
           Next.js app on Vercel
           - Screens
           - Server routes (hold API keys)
           - AI service layer
             |            |              \
             v            v               v
        Supabase       Claude API     OpenAI transcription
        - Postgres     (photos and    (audio to text)
        - Auth          text to
        - Photo files   attributes)
```

- The phone and computer talk only to the Next.js app and Supabase.
- AI calls run on the server, so API keys never reach the phone.
- The AI service layer is the only code that knows which AI providers are used (ARCH-6).

## 3. Data model

The model follows ARCH-1, ARCH-2, ARCH-5, and ARCH-8. Every table holds a `user_id`, so the beta can add accounts without a data migration.

### Configuration (defines each craft)

| Table | Holds |
|---|---|
| crafts | Sewing now. Knitting, quilting, and others later. |
| item_types | Fabric, pattern, interfacing, thread, zipper, buttons, other notion. Each belongs to a craft. |
| attribute_definitions | Each attribute's key, label, data type (text, list, number, measurement, date), allowed units, and which item types use it. |
| list_values | Starting lists, plus values each user adds (STASH-3). |
| rule_sets | Matching and size rules per craft, such as which measurements a dress uses (ARCH-3). |

Voice entry and photo reading build their AI prompts from `attribute_definitions`. A new craft's attributes then work with voice entry with no extra setup (ARCH-7).

### Stash

| Table | Holds |
|---|---|
| items | Shared attributes: craft, item type, name, status, storage location, date acquired (with precision: day, month, or year), notes. Craft-specific attributes sit in one flexible `attributes` field (JSONB), checked against `attribute_definitions`. |
| photos | Photo file location, thumbnail location, and order. A pattern's front and back sleeve photos belong to one item. |
| spoken_descriptions | Text of each spoken description. Audio is deleted once the text is saved (VOICE-6). |
| ai_jobs | Background photo and voice reads, their status, and the proposed values waiting for review (CAP-10). |

Pattern charts (yardage, body measurements, views, fabric recommendations, notions) are stored as structured lists inside the pattern's attributes. The matching and size code reads them directly.

Every measurement is stored as an amount, a unit, and the original text. For example, "2 1/2 yd" is stored as amount 2.5, unit yd, text "2 1/2 yd" (UNIT-1 to UNIT-3).

Wishlist items are items with a status of wishlist (WISH-1).

### People and projects

| Table | Holds |
|---|---|
| people | Name, relationship, notes. Shared across crafts (ARCH-9). |
| measurement_records | One dated measurement per row. New values add rows, so history is kept (MEAS-3). |
| projects | Name, status, notes, photos. |
| project_items | Items in a project, with role and planned flag (PROJ-3 to PROJ-5). |
| project_patterns | Pattern, person, selected sizes and views, and the measurement snapshot (PROJ-12 to PROJ-15). |

## 4. Rules engine

Matching, size suggestions, and unit conversion run in TypeScript code, separate from the screens.

- **Units module:** parses fractions and decimals, converts between yards, meters, inches, centimeters, millimeters, oz, and gsm, and applies the tolerances. Saved values never change (UNIT-4).
- **Size module:** compares a person's measurements to a pattern's chart using the size rules.
- **Match module:** returns Match, Possible match, or Left out, with a reason for each result.

Each module reads its settings from the craft's rule set. The Section 8 acceptance examples in the requirements become automated tests. This proves the rules work and is a strong point to show on a resume.

The match module has a simple interface, so AI matching can be added beside it later (ARCH-4).

## 5. AI service layer

| Function | Input | Output | Provider to start |
|---|---|---|---|
| transcribe | Audio recording | Text | OpenAI gpt-4o-mini-transcribe |
| readPatternSleeve | Front and back photos | Proposed pattern attributes, including whole charts | Claude API |
| extractAttributes | Transcript and item type | Proposed attribute values and notes | Claude API |

- Each function returns proposed values in a fixed format built from `attribute_definitions`. The review screen shows them before anything is saved (CAP-6, VOICE-3).
- When a photo read and a voice description disagree, the review screen shows both values (VOICE-7).
- Only item photos, audio, and transcripts go to AI providers. The AI layer has no access to people or measurement tables (DATA-3).
- Swapping a provider means changing one adapter file. This matters because OpenAI has announced a retirement date for gpt-4o-mini-transcribe.

**Background reads (CAP-10):** bulk capture saves photos first and adds a row to `ai_jobs`. A server job processes the queue and stores proposed values for the review list. The user can keep capturing while reads run.

## 6. iPhone specifics

- **Install to the home screen.** Safari can clear stored data for websites after seven days without a visit. Home screen web apps are exempt from that limit. The home screen app also keeps its own storage, separate from Safari, so the alpha should always be opened from the home screen icon.
- **Ask for persistent storage.** The app calls the browser's persistent storage request on start.
- **Keep the offline copy small.** The phone stores item records and small thumbnails (about 30 KB each), not full photos.
- **Camera:** a standard photo input that opens the rear camera (MOB-2).
- **Photo resizing:** before upload, the phone resizes each photo to about 1600 px on the long side and saves it as JPEG. It also makes the thumbnail. The full-size original stays only on the phone.
- **Microphone:** the browser's recording feature. Permission is requested on the first recording (DATA-6). Test early how often iPhone asks again in a home screen app.

## 7. Offline search

- The service worker caches the app's screens so it opens with no connection.
- After each sync, the phone saves a copy of the active stash and thumbnails in IndexedDB, with the sync date.
- Search and the photo grid run on that local copy, both online and offline. This also makes search fast in a store.
- Capture, voice entry, matching, and edits need a connection (MOB-6).

## 8. Security and data protection

- Supabase Auth sign-in, even for the alpha.
- Row-level security on every table: users see only rows with their own `user_id` (DATA-4, BETA-1).
- API keys stay in server settings on Vercel.
- Backups: Supabase Pro includes daily backups (DATA-1). CSV export (CSV-5) gives a second copy you control.
- Delete confirmations for items, projects, people, and measurements (DATA-2).

## 9. Costs for the alpha

| Item | Monthly cost | Notes |
|---|---|---|
| Vercel | $0 | Hobby plan covers personal use. Move to a paid plan before GA. |
| Supabase | $0 while building, then $25 | Free plan pauses after a week without use and has no backups. Move to Pro before entering the real stash. |
| Claude API | About $2 to $15 | Roughly a few cents per sleeve read. A first bulk capture of 200 to 300 patterns costs the most. |
| OpenAI transcription | Under $1 | About 0.3 cents per minute of audio. |
| Domain name | $0 for the alpha | The alpha uses the free Vercel address. A domain costs about $1 a month, billed yearly, and is added before the beta. |
| **Total** | **About $25 to $40** | Within the $50 budget. |

The Claude and OpenAI API accounts are separate from Claude and ChatGPT subscriptions. Set a monthly spend limit on each.

## 10. Build plan

Each milestone ends with something usable on the iPhone.

| Milestone | Scope | Key requirements |
|---|---|---|
| M0 Setup | Repo, Next.js app, Supabase dev and live projects, sign-in, deploy to Vercel at the free Vercel address, install on iPhone home screen | ARCH-5, MOB-1 |
| M1 Fast capture | Rough records from a photo, item edit, units module, photo grid, keyword search and filters | STASH-1 to 3, STASH-5, CAP-1 to 3, SRCH-1 to 5, MOB-2, UNIT-1 to 3 |
| M2 Voice entry | Record, transcribe, propose values, review screen | VOICE-1 to 8, MOB-7, DATA-6 |
| M3 Pattern reading | Sleeve photo reading, bulk capture, background review list | CAP-4, CAP-6 to 10 |
| M4 People and sizes | People, dated measurements, size suggestions | MEAS-1 to 3, SIZE-1 to 4 |
| M5 Projects and matching | Projects, snapshots, inventory status, match module | PROJ P1 items, INV-1, INV-2, INV-4, INV-5, MATCH-1 to 8, UNIT-4, UNIT-5 |
| M6 Offline and export | Offline search, CSV export, backups confirmed | MOB-5, MOB-6, CSV-5, DATA-1 |

After M6, the P2 requirements, then the beta.

**Before the beta:** settle the product name, buy the matching domain, and add it in Vercel. Update the Supabase sign-in redirect addresses to the new domain. Reinstall the home screen app from the new address, since the offline copy is stored per address.

**Start using the app after M1.** Fast capture is the biggest adoption risk, so real use should begin as early as possible.

**Early test for M3:** before building sleeve reading, give Claude photos of five of your own pattern sleeves and check how well it reads the yardage and body measurement charts. The result shapes the review screen design.

## 11. Naming

The product name is not final. The code is built so a rename needs no code changes.

- **Brand config file:** `src/config/brand.ts` holds the display name, short name, and tagline. Every screen, page title, and email template reads from it.
- **Home screen install settings:** the app's name and short name in the PWA manifest are built from the brand config file.
- **Internal code name:** `stash`. Use it for every internal identifier, such as the offline database (`stash-db`), service worker cache names, and environment variables (`STASH_` prefix). These names never change, because renaming the offline database or caches would wipe the offline copy on every phone.
- **Leave the brand name out of:** database tables and columns, folder names, environment variables, and Supabase and Vercel project names.
- **Sign-in emails and redirect addresses:** read the name from the brand config file and the address from the current domain.
- **Repo name:** can follow the brand. GitHub renames repos and redirects old links.
- **Later native apps:** choose neutral app IDs, since they can't change after release.
- **A rename then means:** editing `brand.ts`, swapping the icon and logo files, adding the new domain in Vercel with a redirect from the old one, and renaming the repo.
- **CLAUDE.md rule:** "Never hard-code the product name. Use `brand.ts`. Use the code name `stash` for internal identifiers."

## 12. Ways of working

- **Repo:** a new GitHub repo, such as `khayman-dev/maker-app`. Rename it when the product name is final.
- **Docs in the repo:** `/docs/requirements.md`, `/docs/architecture.md`, and `/docs/decisions/`, with one short decision record per major choice. The first records cover naming, the speech-to-text provider, the web address, and photo resizing.
- **Claude Code instructions:** a `CLAUDE.md` file listing the stack, coding conventions, the naming rule, and the current milestone.
- **Your role:** you decide scope and design, review each change, and test on your phone. Claude Code writes most of the code.
- **Two environments:** a dev Supabase project for testing, and a live one for your real stash.
- **Tests:** automated tests for the units, size, and match modules, using the requirements' acceptance examples.

## 13. Open questions

- What is the product name? Current candidates: Benchwork and Benchstock. Check USPTO trademarks and domain availability before deciding. Needed before the beta, since the beta domain follows the name.
- How often does an iPhone home screen app ask again for microphone permission? Test in M2.
- How accurately does Claude read whole yardage charts from sleeve photos? Test before M3.

### Decided

- **Web address:** the alpha uses the free Vercel address. The app gets its own domain before the beta, when other people start using it.
- **Photo resizing:** the phone resizes photos to about 1600 px on the long side before upload, to save storage, upload time, and AI cost.
