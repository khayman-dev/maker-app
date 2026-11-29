import type { SleeveCharts } from "@/core/ai/readPatternSleeve";
import type { ChartKey } from "@/core/capture/spotCheck";
import type { Attributes } from "@/core/attributes/values";
import type { Review, ReviewedDetails } from "@/core/voice/review";

/**
 * Saving a pattern read with the item (CAP-4, CAP-6). Short details are
 * reviewed like voice entry. Charts are saved with a mark that says whether
 * they've been checked (decision 0014): "not_checked", "spot_checked", or
 * "checked" after a full check.
 */

/**
 * "checked" is a chart the user went through entry by entry on a computer
 * and said they checked against the sleeve.
 */
export type ChartCheck = "not_checked" | "spot_checked" | "checked";

/** How a chart is stored in the pattern's attributes: its entries and whether they've been checked. */
export type SavedChart<T> = { check: ChartCheck; entries: T[] };

const chartKeys = ["yardage_chart", "body_measurement_chart", "finished_measurements"] as const;
const listKeys = ["views", "fabric_recommendations", "notions_required"] as const;

/**
 * The read's charts and lists as pattern attributes. Empty ones are left out.
 * The check mark is one for all charts, or one per chart.
 */
export function chartAttributes(charts: SleeveCharts, check: ChartCheck | Partial<Record<(typeof chartKeys)[number], ChartCheck>>): Attributes {
  const attributes: Attributes = {};
  for (const key of chartKeys) {
    const entries = charts[key] as unknown[];
    const mark = typeof check === "string" ? check : (check[key] ?? "not_checked");
    if (entries.length > 0) attributes[key] = { check: mark, entries } satisfies SavedChart<unknown>;
  }
  for (const key of listKeys) {
    const entries = charts[key] as unknown[];
    if (entries.length > 0) attributes[key] = entries;
  }
  return attributes;
}

/** Which value the user chose for a detail the photos and the spoken description disagree on (VOICE-7). */
export type Choice = "photo" | "voice";

/** A detail the photos and the spoken description both give, with different values, as shown to the user. */
export type Conflict = { key: string; label: string; photo: string; voice: string };

/**
 * The photo read's details and the spoken description's, as one. Where both
 * give a detail, the user's choice is kept (VOICE-7); without one, what the
 * user said. The screen asks for a choice before saving, so that default
 * only applies when the two agree.
 */
export function combineDetails(
  photo: ReviewedDetails | null,
  voice: ReviewedDetails | null,
  choices: Record<string, Choice> = {},
): ReviewedDetails | null {
  if (!photo) return voice;
  if (!voice) return photo;
  const notes = [photo.notes, voice.notes].filter((n): n is string => !!n).join("\n\n");
  const attributes = { ...photo.attributes, ...voice.attributes };
  for (const [key, choice] of Object.entries(choices)) {
    if (choice === "photo" && key in photo.attributes) attributes[key] = photo.attributes[key];
  }
  return { attributes, notes: notes === "" ? null : notes, spokenText: voice.spokenText };
}

/** A review value in words: list values by their labels, several joined with commas. */
function shownValue(review: Review, key: string): string {
  const def = review.definitions.find((d) => d.key === key);
  const value = review.values[key];
  const labels = def?.listKey ? (review.lists[def.listKey] ?? []) : [];
  const one = (v: unknown) => labels.find((l) => l.value === v)?.label ?? String(v ?? "");
  return (Array.isArray(value) ? value.map(one).join(", ") : one(value)).trim();
}

/** Details the photos and the spoken description both give, with different values (VOICE-7). */
export function conflicts(photo: Review, voice: Review): Conflict[] {
  return photo.keys
    .filter((key) => voice.keys.includes(key))
    .map((key) => ({
      key,
      label: photo.definitions.find((d) => d.key === key)?.label ?? key,
      photo: shownValue(photo, key),
      voice: shownValue(voice, key),
    }))
    .filter((c) => c.photo.toLowerCase() !== c.voice.toLowerCase());
}

/**
 * A saved pattern's charts and lists, back in the shape the chart display
 * takes. Null when the pattern has none. Also says which charts are still
 * not checked.
 */
export function chartsFromAttributes(
  attributes: Attributes,
): {
  charts: SleeveCharts;
  notChecked: boolean;
  unchecked: ChartKey[];
  /** Each saved chart's mark. */
  marks: Partial<Record<ChartKey, ChartCheck>>;
} | null {
  const chart = (key: (typeof chartKeys)[number]) => {
    const saved = attributes[key] as SavedChart<unknown> | undefined;
    return saved && Array.isArray(saved.entries) ? saved : null;
  };
  const list = (key: (typeof listKeys)[number]) => (Array.isArray(attributes[key]) ? (attributes[key] as unknown[]) : []);
  const charts = {
    views: list("views"),
    fabric_recommendations: list("fabric_recommendations"),
    notions_required: list("notions_required"),
    yardage_chart: chart("yardage_chart")?.entries ?? [],
    body_measurement_chart: chart("body_measurement_chart")?.entries ?? [],
    finished_measurements: chart("finished_measurements")?.entries ?? [],
  } as SleeveCharts;
  if (Object.values(charts).every((entries) => entries.length === 0)) return null;
  const unchecked = chartKeys.filter((key) => chart(key)?.check === "not_checked");
  const marks: Partial<Record<ChartKey, ChartCheck>> = {};
  for (const key of chartKeys) {
    const saved = chart(key);
    if (saved) marks[key] = saved.check;
  }
  return { charts, notChecked: unchecked.length > 0, unchecked, marks };
}

/**
 * A saved pattern's attributes after a spot check from the item screen
 * (decision 0014). Each chart that was checked gets its entries, with any
 * fixes, and its new mark. Charts left out of the check, and everything
 * else, stay as they were.
 */
export function withSpotCheck(
  attributes: Attributes,
  charts: SleeveCharts,
  checked: ChartKey[],
  marks: Record<ChartKey, ChartCheck>,
): Attributes {
  const next: Attributes = { ...attributes };
  for (const key of checked) {
    const saved = attributes[key] as SavedChart<unknown> | undefined;
    if (!saved || !Array.isArray(saved.entries)) continue;
    next[key] = { check: marks[key], entries: charts[key] as unknown[] } satisfies SavedChart<unknown>;
  }
  return next;
}

/**
 * How much a read found, to tell the user when retaking the photos may help
 * (CAP-7): "nothing" when it found no details and no charts, "no_charts" when
 * it found details but none of the three charts, and "ok" otherwise.
 */
export function readFound(proposal: { values: unknown[]; charts: SleeveCharts }): "nothing" | "no_charts" | "ok" {
  const c = proposal.charts;
  const charts = c.yardage_chart.length + c.body_measurement_chart.length + c.finished_measurements.length;
  if (charts > 0) return "ok";
  return proposal.values.length === 0 ? "nothing" : "no_charts";
}
