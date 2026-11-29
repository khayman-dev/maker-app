/**
 * Lays out a pattern chart the way most sleeves print it: sizes across the
 * top, one row per width or measurement, and the unit once at the end of
 * the row. Pure functions, so the test page, the review screen, and the
 * item screen all show charts the same way.
 */

export type GridRow = {
  label: string;
  /** One cell per size, in the same order as the sizes. Null for no entry. */
  cells: (string | null)[];
  /** The row's unit, shown once at its end, such as "yd". Null when cells differ or have none. */
  unit: string | null;
};

type Entry = { size: string; original_text: string; unit: string | null };

/** Sizes in the order first read, which is the sleeve's order. */
export function sizeOrder(...charts: { size: string }[][]): string[] {
  return [...new Set(charts.flat().map((e) => e.size))];
}

const vulgar: Record<string, string> = {
  "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾", "1/5": "⅕", "2/5": "⅖", "3/5": "⅗", "4/5": "⅘",
  "1/6": "⅙", "5/6": "⅚", "1/8": "⅛", "3/8": "⅜", "5/8": "⅝", "7/8": "⅞",
};

/**
 * The amount as printed, without its unit, written like a sleeve: "2 5/8 Yd"
 * → "2⅝", "84-88 cm" → "84-88". What's stored is unchanged (UNIT-1).
 */
export function amountOnly(text: string): string {
  const amount = text
    .trim()
    .replace(/\s*[A-Za-z"”″][A-Za-z.]*\s*$/, "") // A unit at the end, such as "yd", "In", or ".
    .trim();
  return amount.replace(/(\d+)?[\s-]*\b(\d)\s*\/\s*(\d)\b/g, (whole, w: string | undefined, top: string, bottom: string) => {
    const glyph = vulgar[`${top}/${bottom}`];
    if (!glyph) return whole;
    return `${w ?? ""}${glyph}`;
  });
}

/**
 * Rows of a chart, one per row key in the order first read, with a cell per
 * size. The unit goes at the end of the row when every entry in it shares one.
 */
export function gridRows<T extends Entry>(entries: T[], sizes: string[], rowLabel: (entry: T) => string): GridRow[] {
  const rows = new Map<string, T[]>();
  for (const e of entries) rows.set(rowLabel(e), [...(rows.get(rowLabel(e)) ?? []), e]);
  return [...rows.entries()].map(([label, items]) => {
    const unitsInRow = new Set(items.map((e) => e.unit));
    const unit = unitsInRow.size === 1 ? [...unitsInRow][0] : null;
    return {
      label,
      unit,
      cells: sizes.map((size) => {
        const e = items.find((x) => x.size === size);
        if (!e) return null;
        // With one unit for the row, cells show only the amount.
        return unit ? amountOnly(e.original_text) : e.original_text;
      }),
    };
  });
}

/** A fabric width as printed, written like a sleeve: "45 in" → 45", "44/45"" stays, "115 cm" stays. */
export function widthLabel(width: { text: string } | null): string {
  if (!width) return "No width";
  return width.text.trim().replace(/\s*(?:in|inch|inches)\.?$/i, '"');
}
