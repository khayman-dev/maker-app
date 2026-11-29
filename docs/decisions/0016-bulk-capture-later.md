# 0016. Bulk capture moves to Later

**Status:** Accepted
**Date:** 2026-11-29

## Context

M3 planned bulk capture (CAP-8 to CAP-10, VOICE-10): photograph many items in a row, read pattern sleeves in the background, and review the proposed values later from a review list.

Since then, decision 0014 made pattern charts spot-checked. Each pattern's charts get consistency checks and a spot check of one entry per chart, plus any flagged entries, compared with the sleeve photos. That check works best right after the photos are taken, with the sleeve in hand.

## Decision

- Bulk capture, background reads with a review list, and spoken descriptions in bulk capture move from P1 and P2 to Later. They're taken out of M3.
- Items, including patterns, are added one at a time on Add an item, which reads the sleeve and spot-checks its charts before saving. That's enough for the alpha.

## Why

- Capturing many sleeves first and spot-checking them all later would undo the time bulk capture saves. The product owner judged it impractical (2026-11-29).
- The one-at-a-time flow already covers reading, the spot check, retaking unreadable photos, and reads that keep going while the phone sleeps.

## Consequences

- CAP-8, CAP-9, CAP-10, and VOICE-10 are marked Later in the requirements, and the Section 8 bulk capture example is marked Later too.
- Architecture Section 11 drops bulk capture from M3. The plan for background reads stays in Section 6, marked Later, in case bulk capture is built.
- If bulk capture comes back, it needs a way to spot-check charts in the review list, next to each pattern's photos.
