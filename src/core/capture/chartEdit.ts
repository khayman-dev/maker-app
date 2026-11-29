import { parseChartAmount } from "@/core/units/parse";
import { rowKey, type AnyEntry, type ChartKey } from "./spotCheck";

/**
 * Editing a saved pattern's whole chart on a computer (CAP-6, decision 0014,
 * step 3 of the M3 review item). The chart is laid out as a grid, one row per
 * width or measurement and one column per size, and the user can change any
 * cell's amount, clear it, or fill in a missing one. Rows and sizes stay as
 * read for now. Pure functions, so the screen only shows the state.
 */

export type DraftRow = {
  /** The row's key, the same grouping the consistency checks use. */
  key: string;
  /** An entry from the row, for its label and to copy into a new cell. */
  template: AnyEntry;
  /** The row's usual unit, given to an amount typed without one. */
  unit: string | null;
  /** The text in each size's cell. Empty for no entry. */
  cells: Record<string, string>;
};

export type ChartDraft = { chart: ChartKey; sizes: string[]; rows: DraftRow[] };

export type CellError = { row: string; size: string; message: string };

/** The chart as a grid of cells, each holding its entry's text as printed. */
export function startChartDraft(chart: ChartKey, entries: AnyEntry[], sizes: string[]): ChartDraft {
  const rows = new Map<string, DraftRow>();
  const units = new Map<string, Map<string | null, number>>();
  for (const e of entries) {
    const key = rowKey(chart, e);
    const row = rows.get(key) ?? { key, template: e, unit: null, cells: {} };
    // A size read twice in a row keeps its first entry, as the charts show it.
    if (!(e.size in row.cells)) row.cells[e.size] = e.original_text;
    rows.set(key, row);
    const counts = units.get(key) ?? new Map<string | null, number>();
    counts.set(e.unit, (counts.get(e.unit) ?? 0) + 1);
    units.set(key, counts);
  }
  for (const row of rows.values()) {
    row.unit = [...units.get(row.key)!.entries()].sort((a, b) => b[1] - a[1])[0][0];
    for (const size of sizes) row.cells[size] ??= "";
  }
  return { chart, sizes, rows: [...rows.values()] };
}

/** The user typed in a cell. */
export function setCell(draft: ChartDraft, row: string, size: string, text: string): ChartDraft {
  return {
    ...draft,
    rows: draft.rows.map((r) => (r.key === row ? { ...r, cells: { ...r.cells, [size]: text } } : r)),
  };
}

/**
 * The chart's entries with the grid's changes. A changed cell is read like
 * any chart amount and replaces its entry's amount, unit, and text (UNIT-1);
 * typed without a unit, it takes its row's. A cleared cell removes its
 * entry. A filled-in empty cell adds an entry like the rest of its row.
 * Cells that aren't amounts are listed as errors and left as they were.
 */
export function applyChartDraft(draft: ChartDraft, entries: AnyEntry[]): { entries: AnyEntry[]; errors: CellError[]; changed: boolean } {
  const errors: CellError[] = [];
  let changed = false;
  const rows = new Map(draft.rows.map((r) => [r.key, r]));
  const seen = new Set<string>();

  const read = (row: DraftRow, size: string, text: string) => {
    const parsed = parseChartAmount(text);
    if (!parsed) {
      errors.push({ row: row.key, size, message: "Enter an amount, such as 2 3/8 yd or 84-88 cm." });
      return null;
    }
    const unit = parsed.unit ?? row.unit;
    return draft.chart === "yardage_chart"
      ? { amount: parsed.amount, unit, original_text: text }
      : { amount: parsed.amount, amount_min: parsed.amount_min, unit, original_text: text };
  };

  const next: AnyEntry[] = [];
  for (const e of entries) {
    const row = rows.get(rowKey(draft.chart, e));
    const cell = `${row?.key}\u0000${e.size}`;
    if (!row || seen.has(cell)) {
      next.push(e); // Not in the grid, or a second entry for the same cell: kept as it was.
      continue;
    }
    seen.add(cell);
    const text = (row.cells[e.size] ?? e.original_text).trim();
    if (text === e.original_text.trim()) {
      next.push(e);
    } else if (text === "") {
      changed = true; // Cleared: the entry goes.
    } else {
      const fixed = read(row, e.size, text);
      if (fixed) changed = true;
      next.push(fixed ? ({ ...e, ...fixed } as AnyEntry) : e);
    }
  }

  // Empty cells the user filled in become new entries, like the rest of their row.
  for (const row of draft.rows) {
    for (const size of draft.sizes) {
      const text = (row.cells[size] ?? "").trim();
      if (text === "" || seen.has(`${row.key}\u0000${size}`)) continue;
      const fixed = read(row, size, text);
      if (!fixed) continue;
      changed = true;
      next.push({ ...row.template, size, ...fixed } as AnyEntry);
    }
  }
  return { entries: next, errors, changed };
}
