import type { GridRow } from "@/core/attributes/chartGrid";
import { units, type UnitCode } from "@/core/units/units";

/**
 * A pattern chart laid out like a sleeve: sizes across the top, one row per
 * width or measurement, and the unit once at the end of each row. The first
 * column stays in place while the sizes scroll sideways on a phone.
 */
export function SizeChart({ title, sizes, rows }: { title?: string | null; sizes: string[]; rows: GridRow[] }) {
  const unitLabel = (u: string | null) => (u && u in units ? units[u as UnitCode].label : (u ?? ""));
  const sticky = "sticky left-0 z-10 bg-background pr-2";
  return (
    // min-w-0 lets the table scroll inside its box instead of widening the page.
    <div className="flex min-w-0 max-w-full flex-col gap-1">
      {/* Above the table, so a long title wraps instead of widening the table. */}
      {title && <p className="text-small font-medium">{title}</p>}
      {/* relative keeps the hidden "Unit" label inside the scrolling box. */}
      <div className="relative overflow-x-auto">
        <table className="text-small tabular-nums">
          <thead>
            <tr className="text-muted">
              <th scope="col" className={`${sticky} py-1 text-left font-normal`}>
                Size
              </th>
              {sizes.map((s) => (
                <th key={s} scope="col" className="px-1.5 py-1 text-right font-normal">
                  {s}
                </th>
              ))}
              <th scope="col" className="py-1 pl-2">
                <span className="sr-only">Unit</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line-soft">
                {/* Wide enough for most names on one or two lines. */}
                <th scope="row" className={`${sticky} min-w-24 max-w-36 py-1 text-left font-normal leading-snug`}>
                  {row.label}
                </th>
                {row.cells.map((c, i) => (
                  <td key={sizes[i]} className="whitespace-nowrap px-1.5 py-1 text-right">
                    {c ?? <span className="text-subtle">–</span>}
                  </td>
                ))}
                <td className="whitespace-nowrap py-1 pl-2 text-subtle">{unitLabel(row.unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
