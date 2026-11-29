# OnHand

**Know what you have. Make what you love.**

AI-powered inventory and matching app for makers: photo and voice capture, with rule-based matching and offline search on the way.

OnHand is an installable web app for makers to keep track of their supplies, patterns, and tools: what they have, where it is, and what's in it. Sewing is the first craft.

Take a photo, say a few words, and the item is saved. Photograph a sewing pattern's envelope, and the app reads its details and its whole yardage and measurement charts, then asks you to check just enough of them to trust the rest.

> OnHand is a personal project, shared as is. It's built for its author's own sewing stash and as a portfolio piece. You're welcome to fork it and adapt it to your own craft; see [Adapt it to your craft](#adapt-it-to-your-craft). There's no support or hosted version.

## Screenshots

<!-- Screenshots use sample data only (OSS-3). -->

| Stash | A pattern read from its photos | Spot-checking its charts |
|---|---|---|
| ![The stash photo grid](docs/screenshots/stash.png) | ![A pattern with details read from its photos](docs/screenshots/item.png) | ![The spot check](docs/screenshots/spot-check.png) |

**Editing a whole chart on a computer**, with the pattern's photos alongside:

![The chart editor](docs/screenshots/chart-editor.png)

## What it does

**The core inventory app** (done): *snap it, say it, find it.*

- **Fast capture.** Take or choose photos, pick an item type, and save. Details can wait: a photo alone is a valid record.
- **Describe it out loud.** Record a few sentences, such as "about two and a half yards of navy cotton lawn, 44 inches wide, in the blue bin". The app transcribes it and proposes the details: fiber, fabric type, color, yardage, width, storage location. Nothing is saved until you review it.
- **Read a pattern from its photos.** Up to six photos of a pattern's envelope and instructions. The app proposes the brand, number, sizes, views, fabric suggestions, and notions, plus the whole yardage chart, body measurement chart, and finished garment measurements.
- **Spot-check the charts, don't proofread them.** A yardage chart can have hundreds of entries. Instead of reviewing each one, the app runs consistency checks (amounts that drop as sizes go up, mixed units, unlikely values, missing sizes) and asks you to confirm one entry per chart, plus anything flagged, next to the photos. Whole charts can be edited later on a computer.
- **When the photos and your words disagree**, the app shows both and asks which to keep.
- **When a photo can't be read**, the photos are kept and the app explains how to retake them.
- **Measurements keep what you wrote.** Every amount is stored as amount, unit, and the original text, so "2 5/8 yd" is never silently rounded or converted.
- **Browse and search** your stash as a photo grid, with keyword search and filters.
- **Installs on an iPhone home screen**, and updates itself when a new version is live.

**The Projects and Matching add-on** (in progress)

Projects, people and their dated body measurements, size suggestions, and matching a pattern's yardage needs against the fabric you already have. It's built as a separate add-on that can be turned on per account; its structure and rules tables are in place, and the features come next.

## How it's built

- **Next.js** (App Router), **React**, **TypeScript** in strict mode, **Tailwind CSS**
- **Supabase**: Postgres with row-level security on every user-owned table, Auth with emailed sign-in codes, and Storage for photos
- **Vercel** hosting, with a preview for every pull request
- **Claude API** for reading photos and turning descriptions into details; **OpenAI** for speech to text
- **Vitest** for tests

### Design choices worth a look

- **Craft details live in data, not code.** Item types, attributes, and starting lists for sewing are rows in configuration tables (`supabase/seed.sql`). Each item's type-specific details are a JSONB field checked against those definitions. A fork for knitting changes data more than screens. ([decision 0007](docs/decisions/0007-configuration-tables.md))
- **A core app plus an add-on, kept apart.** Core code never imports add-on code, and ESLint fails the build if it does. The add-on connects to core screens only through an extension registry. ([decision 0008](docs/decisions/0008-core-and-projects-add-on.md))
- **One AI service layer.** Only `src/core/ai/` knows which providers are used. Screens call functions such as `readPatternSleeve` and get back proposals, never saved data. Body measurements are never sent to an AI provider. ([decision 0012](docs/decisions/0012-ai-service-layer.md))
- **Trusting AI-read charts with little effort.** The spot check and its consistency checks are pure, tested functions. ([decision 0014](docs/decisions/0014-spot-check-pattern-charts.md))
- **Reads that survive a sleeping phone.** A pattern read runs on the server and keeps its result in a jobs table, so the phone can lock and pick it up afterwards. The same table counts AI use for a monthly limit.
- **Photos are resized on the phone** before upload, with a small thumbnail for the grid. ([decision 0004](docs/decisions/0004-photo-resizing.md))

### How it was made

OnHand was planned in writing first, then built in small, reviewed pull requests with [Claude Code](https://claude.com/claude-code):

- [Requirements](docs/requirements.md), each with an ID such as CAP-6, and acceptance examples that become tests
- [Architecture](docs/architecture.md), including milestones, costs, and open questions
- [Decision records](docs/decisions/), one per major choice
- [`CLAUDE.md`](CLAUDE.md), the working rules Claude Code follows in this repo

Each pull request names the requirements it covers, and the author tried each change on an iPhone before merging it.

## Run your own copy

You'll need accounts with these services. All have free tiers that cover one person's use, except the AI APIs, which are pay as you go (a pattern read costs a few cents).

| Service | Used for |
|---|---|
| [Supabase](https://supabase.com) | Database, sign-in, and photo storage |
| [Vercel](https://vercel.com) | Hosting |
| [Resend](https://resend.com) | Sending the sign-in email |
| [Anthropic](https://console.anthropic.com) | Reading photos and descriptions (Claude API) |
| [OpenAI](https://platform.openai.com) | Speech to text |

### 1. Get the code

```bash
git clone https://github.com/<you>/<your-fork>.git
cd <your-fork>
npm install
```

### 2. Set up Supabase

Two projects are recommended: one for development and one for your real data.

1. **Run the migrations** in the SQL Editor, from `supabase/migrations/` and `supabase/migrations-projects/` together, in file name order.
2. **Run the seeds:** `supabase/seed.sql` (sewing item types, attributes, and lists), then `supabase/seed-projects.sql` (the add-on's rules).
3. **Set up email:** custom SMTP with Resend, the sign-in email template, and the sign-in addresses. See [supabase/templates/README.md](supabase/templates/README.md).
4. **Add your account.** The app doesn't create accounts: under Authentication, turn off **Allow new users to sign up**, then add yourself under **Users**. Sign in once, then run `supabase/alpha-addons.sql` to turn the add-on on.

More detail is in [supabase/README.md](supabase/README.md).

### 3. Run it locally

```bash
cp .env.example .env.local
```

Fill in `.env.local`. Each setting is explained in [`.env.example`](.env.example). Then:

```bash
npm run dev
```

Open http://localhost:3000 and sign in with the code emailed to you.

### 4. Deploy

Import the repo into Vercel and add the same settings as environment variables, with your live Supabase project's values for production. [docs/vercel.md](docs/vercel.md) lists each one. To install it on an iPhone, open the address in Safari, tap Share, then **Add to Home Screen**.

### Checks

```bash
npm run lint
npm run typecheck
npm test
```

## Adapt it to your craft

See the [build-your-own guide](docs/build-your-own.md): adding a craft's item types, attributes, and lists, working with Claude Code, and tuning the AI reading for your craft's documents.

## Status and what's next

- **Done:** the core inventory app: capture, voice entry, pattern reading with spot-checked and editable charts.
- **Next:** the Projects and Matching add-on, then a small beta with sewing friends, then the add-on joins this repo's release. Offline search is planned before the beta.
- **Later:** bulk capture, other crafts.

The plan and its order are in [architecture Section 11](docs/architecture.md#11-build-plan).

## License

[MIT](LICENSE)
