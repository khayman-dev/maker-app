# 0014. Pattern charts are spot-checked, with automatic consistency checks

**Status:** Accepted, extended by 0015
**Date:** 2026-11-29

## Context

CAP-6 and the AI rules said nothing an AI proposes is saved until the user reviews it. A pattern's yardage chart can have 20 or more sizes across several views and fabric widths, and the body measurement chart several measurements per size. Checking every entry for every pattern isn't practical on a phone, and the product owner doesn't want to do it.

## Decision

- Short pattern details, such as brand, name, number, garment type, sizes, views, and notions, are still reviewed one by one before saving.
- Each chart (yardage and body measurement) is spot-checked:
  - The app runs consistency checks. Examples: amounts don't drop as sizes go up, body measurements rise in a steady step, every size in the pattern's range has a row, units match, and values are in a believable range.
  - The app asks the user to confirm or correct one entry it chose, shown next to the sleeve photo, plus any entries the checks flagged.
  - The chart is saved marked as spot-checked. The user can view and edit the whole chart on the item at any time.
- One spot check per chart, since each chart is read separately and can fail on its own.
- The early sleeve test at the start of M3 checks whether this is enough. If Claude gets many chart entries wrong, revisit this decision.

## Why

- The likeliest reading mistakes affect a whole chart, such as columns shifted by one, the wrong unit, or sizes out of order. Any single entry shows them.
- A single misread entry is what a spot check misses. The consistency checks catch most of those, because a wrong amount usually breaks the pattern of its neighbors.

## Consequences

- CAP-6 now describes the spot check, with two Section 8 examples. The AI rule in CLAUDE.md and architecture Section 6 say the same.
- Charts need a "spot-checked" mark when saved, so a later fully checked chart can be told apart.
- Added 2026-11-29: a chart has one of three marks: not checked yet, spot-checked, or checked. "Checked" is set only when the user edits the whole chart on a computer and ticks "I've checked every entry in this chart against the sleeve". Saving an edit without the tick keeps the chart's mark, so a quick fix doesn't claim a full check. Whole charts are edited on a computer only (product owner, 2026-11-29).
- An unnoticed wrong entry can still reach matching and size suggestions (add-on). When those show a chart value, they should make it easy to see the source and correct it.
