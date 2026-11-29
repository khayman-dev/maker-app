# Build your own: adapt OnHand to your craft

OnHand starts with sewing, but most of what's sewing-specific is data. This guide explains how a fork can track knitting yarn, quilting fabric, 3D printing filament, or anything else, and how to tune the AI reading for your craft's documents (OSS-5, OSS-7).

It assumes you've set up your own copy (see the [README](../README.md#run-your-own-copy)).

## How craft details are organised

All of these are rows in configuration tables, seeded from [`supabase/seed.sql`](../supabase/seed.sql) ([decision 0007](decisions/0007-configuration-tables.md)):

| Table | What it holds | Sewing example |
|---|---|---|
| `collection_types` | A craft or kind of inventory | Sewing |
| `item_types` | The kinds of item in it, whether they get used up, and the statuses they allow | Fabric, Pattern, Thread, Zipper |
| `attribute_definitions` | Each item type's details: key, label, data type (text, number, list, measurement, date, URL, structured), units allowed, and settings | Fabric: fiber, color, yardage, width |
| `list_values` | Starting choices for list details. Users can add their own. | Fibers: cotton, linen, wool |

Each item stores its type-specific details in one JSONB field, `attributes`, checked against its definitions (ARCH-1, ARCH-2). Measurements are always stored as amount, unit, and the text as entered (UNIT-1).

Because the screens are built from these definitions, adding an attribute to the seed adds it to:

- the edit form
- the item screen
- search
- what voice entry proposes

An attribute's `config` can also give it a place in an unnamed item's title, such as "Navy cotton lawn fabric" ([decision 0013](decisions/0013-item-titles-from-details.md)).

The Projects and Matching add-on keeps its craft rules, such as unit conversions, size tolerances, and matching settings, in `rule_sets` ([`supabase/seed-projects.sql`](../supabase/seed-projects.sql)).

## Adding a craft with Claude Code

The repo is set up to be worked on with [Claude Code](https://claude.com/claude-code). [`CLAUDE.md`](../CLAUDE.md) holds the working rules, and `docs/` holds the requirements, architecture, and decisions it follows.

1. **Write down your craft's items and details** in the requirements, as [Section 6](requirements.md#6-item-and-person-attributes) does for sewing: each item type, its attributes, their units, and starting lists. Keep the requirement ID style, so changes can name what they cover.
2. **Ask Claude Code to add them to the seed**, as a new collection type alongside sewing or in place of it. For example: "Add a knitting collection type with yarn, needles, and patterns, following Section 6 of the requirements." Seeds are safe to run more than once.
3. **Run the seed** on your development Supabase project, then add a few items by photo and by voice. Voice entry proposes your new attributes without code changes, since it reads the definitions.
4. **Change the screens only where data can't express it.** For sewing, the pattern charts (yardage by fabric width and size, body measurements) needed their own screens and checks. Your craft may need similar ones, such as a knitting pattern's gauge and stitch counts.
5. **Record your choices** in `docs/decisions/` using the template there, so the next person, or Claude Code, knows why.

Keep the repo's rules as you go: only sample data in seeds, tests, and screenshots (OSS-3), and every key and setting in `.env.example` (OSS-2).

## Tuning AI reading for your craft

Reading a craft's documents well takes testing with real examples. Each craft prints things its own way: sewing patterns put a fabric width at the start of each yardage row and mark nap with asterisks. A fork should expect a few rounds of the loop below. It's how the sewing reader was tuned, starting from a test with five real pattern envelopes.

Today the sewing reading rules are in [`src/core/ai/readPatternSleeve.ts`](../src/core/ai/readPatternSleeve.ts):

- **`sleevePrompt`:** the instructions sent to Claude. General rules, such as "copy what is printed, don't guess or convert", sit next to sewing ones.
- **`sleeveSchema`:** the shape of the answer.
- **`checkSleeve`:** checks the answer, reads every amount with the app's own units parser, and lists anything to check.

Moving the sewing rules into their own file is planned (architecture Section 13).

### The loop

1. **Collect 10 to 20 real examples** of your craft's documents, such as pattern pages, labels, or spec sheets. Include the hard ones: small print, unusual layouts, and charts printed in two units. Keep them out of the repo (OSS-3).
2. **Run a reading test.** Deploy a preview and open the preview-only test page, `/test/sleeve` for sewing. It shows everything read and saves nothing, and it's turned off on the live app. Copy it for your craft's reader.
3. **Record what's right and wrong** for each example. Note whole-chart mistakes, such as columns shifted by one size or the wrong unit, separately from single wrong entries.
4. **Tune the rules.** Add a rule to the prompt for each kind of mistake, such as "the width printed at the start of a row applies to every amount in it". Add checks in code for what the AI can't be trusted with, such as fabric widths outside a believable range.
5. **Retest** on the same examples until the results are good enough to trust with a spot check.

### Why a spot check is enough

AI reading isn't perfect, and checking every entry of a big chart by hand isn't practical. OnHand's answer ([decision 0014](decisions/0014-spot-check-pattern-charts.md)):

- **Consistency checks** catch most single wrong entries, because a misread amount usually breaks the pattern of its neighbours. For example, an amount that drops as sizes go up, or a unit that differs from its row. They're in [`src/core/capture/spotCheck.ts`](../src/core/capture/spotCheck.ts).
- **A spot check of one entry per chart** catches whole-chart mistakes, which any single entry shows.
- **Each chart is saved with a mark:** not checked yet, spot-checked, or checked in full.

Write consistency checks that suit your craft's charts. They're pure functions, so each can be tested on its own.
