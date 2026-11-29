"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { ErrorText } from "@/components/Field";
import type { BodyMeasurementEntry, FinishedMeasurementEntry, SleeveCharts, YardageEntry } from "@/core/ai/readPatternSleeve";
import { sizeOrder, widthLabel } from "@/core/attributes/chartGrid";
import { viewCaption } from "@/core/attributes/patternViews";
import type { Lists } from "@/core/attributes/types";
import type { Attributes } from "@/core/attributes/values";
import { applyChartDraft, setCell, startChartDraft, type ChartDraft } from "@/core/capture/chartEdit";
import type { ChartCheck, SavedChart } from "@/core/capture/patternRead";
import { checkedCharts, consistencyFlags, rowKey, type AnyEntry, type ChartKey } from "@/core/capture/spotCheck";
import { units, type UnitCode } from "@/core/units/units";
import { createClient } from "@/lib/supabase/client";

const chartNames: Record<ChartKey, string> = {
  yardage_chart: "Yardage chart",
  body_measurement_chart: "Body measurements",
  finished_measurements: "Finished garment measurements",
};

const markNames: Record<ChartCheck, string> = {
  not_checked: "Saved as read, not checked yet.",
  spot_checked: "Spot-checked.",
  checked: "Checked against the sleeve.",
};

/**
 * Editing a pattern's whole charts, on a computer (CAP-6, decision 0014).
 * Each chart is a grid of amounts, sizes across and one row per width or
 * measurement, with the sleeve photos beside it. Any amount can be changed,
 * cleared, or filled in. The consistency checks mark cells that need a look
 * as the user types. Ticking "checked every entry" saves the chart marked
 * checked; otherwise it keeps its mark.
 */
export function ChartEditor({
  itemId,
  attributes,
  charts,
  marks,
  lists,
  photos,
}: {
  itemId: string;
  attributes: Attributes;
  charts: SleeveCharts;
  marks: Partial<Record<ChartKey, ChartCheck>>;
  lists: Lists;
  photos: string[];
}) {
  const router = useRouter();
  const sizes = sizeOrder(charts.body_measurement_chart, charts.yardage_chart, charts.finished_measurements);
  const keys = checkedCharts.filter((key) => (charts[key] as AnyEntry[]).length > 0);
  const [drafts, setDrafts] = useState(
    () => Object.fromEntries(keys.map((key) => [key, startChartDraft(key, charts[key] as AnyEntry[], sizes)])) as Record<ChartKey, ChartDraft>,
  );
  const [ticked, setTicked] = useState<Partial<Record<ChartKey, boolean>>>(() =>
    Object.fromEntries(keys.map((key) => [key, marks[key] === "checked"])),
  );
  const [bigPhoto, setBigPhoto] = useState<number | null>(photos.length > 0 ? 0 : null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const results = Object.fromEntries(keys.map((key) => [key, applyChartDraft(drafts[key], charts[key] as AnyEntry[])]));
  const errorCount = keys.reduce((n, key) => n + results[key].errors.length, 0);

  async function save() {
    if (errorCount > 0) {
      setMessage(`Fix the ${errorCount === 1 ? "amount" : `${errorCount} amounts`} marked in red first.`);
      return;
    }
    const next: Attributes = { ...attributes };
    let anything = false;
    for (const key of keys) {
      const saved = attributes[key] as SavedChart<unknown> | undefined;
      const mark: ChartCheck = ticked[key] ? "checked" : marks[key] === "checked" ? "spot_checked" : (marks[key] ?? "not_checked");
      if (!saved || (!results[key].changed && mark === marks[key])) continue;
      next[key] = { check: mark, entries: results[key].entries } satisfies SavedChart<unknown>;
      anything = true;
    }
    if (!anything) {
      router.push(`/items/${itemId}`);
      return;
    }
    setSaving(true);
    setMessage(null);
    const { error } = await createClient().from("items").update({ attributes: next }).eq("id", itemId);
    if (error) {
      setSaving(false);
      setMessage(`The charts weren't saved: ${error.message}`);
      return;
    }
    router.push(`/items/${itemId}`);
    router.refresh();
  }

  const label = (key: ChartKey, e: AnyEntry) => rowLabel(key, e, charts, lists);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-8">
        <p className="text-small text-muted">
          Compare the charts with the sleeve. Type over an amount to fix it, clear a box to remove it, or fill in an
          empty one. An amount without a unit takes its row&apos;s. Boxes outlined in red need a look.
        </p>

        {keys.map((key) => {
          const draft = drafts[key];
          const result = results[key];
          // A missing size is shown on its empty box, not on the row's first entry as in the spot check.
          const flags = consistencyFlags(key, result.entries, sizes).filter((f) => !f.why.startsWith("This row has no amount"));
          const missing =
            key === "yardage_chart"
              ? draft.rows.flatMap((r) => {
                  const empty = sizes.filter((s) => (r.cells[s] ?? "").trim() === "");
                  return empty.length > 0 && empty.length < sizes.length ? [{ row: r.key, sizes: empty }] : [];
                })
              : [];
          const missingAt = new Set(missing.flatMap((m) => m.sizes.map((s) => `${m.row}\u0000${s}`)));
          const flagAt = new Map(flags.map((f) => [`${rowKey(key, result.entries[f.index])}\u0000${result.entries[f.index].size}`, f.why]));
          const errorAt = new Map(result.errors.map((e) => [`${e.row}\u0000${e.size}`, e.message]));
          const rowLabels = new Map(draft.rows.map((r) => [r.key, label(key, r.template)]));
          return (
            <section key={key} className="flex min-w-0 flex-col gap-2">
              <div>
                <h2 className="text-section">{chartNames[key]}</h2>
                <p className="text-small text-subtle">{markNames[marks[key] ?? "not_checked"]}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="text-small tabular-nums">
                  <thead>
                    <tr className="text-muted">
                      <th scope="col" className="sticky left-0 z-10 bg-background py-1 pr-2 text-left font-normal">
                        Size
                      </th>
                      {sizes.map((s) => (
                        <th key={s} scope="col" className="px-1 py-1 text-center font-normal">
                          {s}
                        </th>
                      ))}
                      <th scope="col" className="py-1 pl-2 text-left font-normal">
                        Unit
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.rows.map((row) => (
                      <tr key={row.key} className="border-t border-line-soft">
                        <th scope="row" className="sticky left-0 z-10 min-w-36 max-w-56 bg-background py-1 pr-2 text-left font-normal leading-snug">
                          {rowLabels.get(row.key)}
                        </th>
                        {sizes.map((size) => {
                          const cell = `${row.key}\u0000${size}`;
                          const problem = errorAt.get(cell) ?? flagAt.get(cell) ?? (missingAt.has(cell) ? "No amount for this size" : undefined);
                          return (
                            <td key={size} className="px-0.5 py-0.5">
                              <input
                                value={row.cells[size] ?? ""}
                                onChange={(e) => setDrafts({ ...drafts, [key]: setCell(draft, row.key, size, e.target.value) })}
                                aria-label={`${rowLabels.get(row.key)}, size ${size}`}
                                aria-invalid={errorAt.has(cell) || undefined}
                                title={problem}
                                autoComplete="off"
                                disabled={saving}
                                className={`w-20 rounded border bg-field px-1.5 py-1 text-right ${
                                  problem ? "border-danger ring-1 ring-danger" : "border-line"
                                }`}
                              />
                            </td>
                          );
                        })}
                        <td className="whitespace-nowrap py-1 pl-2 text-subtle">{unitLabel(row.unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(result.errors.length > 0 || flags.length > 0 || missing.length > 0) && (
                <ul className="flex flex-col gap-0.5 text-small">
                  {result.errors.map((e) => (
                    <li key={`e-${e.row}-${e.size}`} className="text-danger">
                      {rowLabels.get(e.row)}, size {e.size}: {e.message}
                    </li>
                  ))}
                  {missing.map((m) => (
                    <li key={`m-${m.row}`} className="text-danger">
                      {rowLabels.get(m.row)}: no amount for size {m.sizes.join(", ")}
                    </li>
                  ))}
                  {flags.map((f) => {
                    const entry = result.entries[f.index];
                    return (
                      <li key={`f-${f.index}`} className="text-danger">
                        {label(key, entry)}, size {entry.size}: {f.why}
                      </li>
                    );
                  })}
                </ul>
              )}

              <label className="flex items-center gap-2 text-body">
                <input
                  type="checkbox"
                  checked={ticked[key] ?? false}
                  onChange={(e) => setTicked({ ...ticked, [key]: e.target.checked })}
                  disabled={saving}
                  className="h-4 w-4"
                />
                I&apos;ve checked every entry in this chart against the sleeve
              </label>
            </section>
          );
        })}

        <div className="flex flex-col gap-2">
          <ErrorText>{message}</ErrorText>
          <div className="flex gap-2">
            <ButtonLink href={`/items/${itemId}`} variant="secondary">
              Cancel
            </ButtonLink>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save charts"}
            </Button>
          </div>
        </div>
      </div>

      {/* The sleeve photos, to compare with. Beside the charts on a wide screen. */}
      {photos.length > 0 && (
        <aside className="flex flex-col gap-2 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
          {bigPhoto !== null && (
            <a href={photos[bigPhoto]} target="_blank" rel="noopener noreferrer" title="Open full size">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos[bigPhoto]} alt={`Photo ${bigPhoto + 1}`} className="w-full rounded-lg" />
            </a>
          )}
          <div className="flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setBigPhoto(i)}
                className="rounded-lg ring-primary aria-pressed:ring-2"
                aria-pressed={bigPhoto === i}
                aria-label={`Show photo ${i + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-14 w-14 rounded-lg object-cover" />
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}

function unitLabel(u: string | null): string {
  return u && u in units ? units[u as UnitCode].label : (u ?? "");
}

/** A row's name, such as "Fabric, View A (Dress), 45" wide" or "Bust". */
function rowLabel(key: ChartKey, e: AnyEntry, charts: SleeveCharts, lists: Lists): string {
  if (key === "yardage_chart") {
    const y = e as YardageEntry;
    const width = y.fabric_width ? `${widthLabel(y.fabric_width)} wide` : "no width";
    return [y.material, viewCaption(y.view, charts.views, { maxNameLength: 24 }), width, y.nap].filter(Boolean).join(", ");
  }
  if (key === "body_measurement_chart") {
    const b = e as BodyMeasurementEntry;
    return (lists.measurement_type ?? []).find((v) => v.value === b.measurement_type)?.label ?? b.measurement_type;
  }
  const f = e as FinishedMeasurementEntry;
  return [f.view ? viewCaption(f.view, charts.views, { maxNameLength: 24 }) : null, f.measurement].filter(Boolean).join(", ");
}
