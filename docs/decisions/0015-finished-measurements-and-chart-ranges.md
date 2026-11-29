# 0015. Finished garment measurements chart, chart ranges, and printed measurement names

**Status:** Accepted
**Date:** 2026-11-29

## Context

The early sleeve test (M3) showed three gaps:

- Some patterns print finished garment measurements, such as finished bust and back length by size and view. The reader put them in notes, where they can't be compared by size.
- European and indie size guides often give a range per size, such as bust 84-88 cm. The units parser reads one amount, so these entries were dropped.
- One size guide listed "Seat" with values very different from a hip measurement. Matching it to hip would have been wrong.

Patterns also vary: some charts are on the instruction sheet, not the sleeve.

## Decision

- Patterns get a **Finished garment measurements** chart: size, view, measurement as printed, amount or range, and unit. It's spot-checked like the other charts (extends decision 0014).
- Body and finished measurement entries can hold a **range**. `amount` is the top, `amount_min` the bottom, and the original text is kept (UNIT-1). `parseChartAmount` in `src/core/units/parse.ts` reads both forms.
- A body measurement name is matched to the measurement list only when it's exactly a list value or label. Any other name is kept **as printed** and listed for the user to check. It's never matched to a similar measurement.
- A read takes up to **six photos** of the sleeve and/or instructions, in any mix.
- Size conversion tables (EUR, UK, US) aren't captured.

## Why

- Finished measurements help choose a size, and only a chart keeps them comparable.
- Keeping both ends of a range loses nothing. How a range is used for size suggestions is left to M4.
- A wrong measurement match would silently give wrong size suggestions. Asking costs one look.

## Consequences

- Size suggestions (M4) must decide how to treat a range, such as fitting up to the top plus the tolerance.
- Measurement names kept as printed need a way to be matched by the user later, if they're to be used for size suggestions.
- More photos per read cost a little more, roughly 1 to 2 cents per extra photo.
