import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { editableDefinitions } from "@/core/attributes/values";
import { parseMeasurement, type Measurement } from "@/core/units/parse";
import { answerSchema, checkAnswer, type ProposedValue } from "./extractAttributes";
import type { JsonRequest } from "./claude";

/**
 * Reads a paper pattern sleeve from its photos, front and back, and proposes
 * the pattern's details, including the whole yardage chart and body
 * measurement chart (CAP-4). Provider-neutral: the caller passes in the
 * function that asks the model, so this file can be tested without a network.
 *
 * The result is only a proposal. Short details are reviewed one by one; the
 * charts are spot-checked (CAP-6, decision 0014). Nothing here saves anything.
 *
 * Amounts are read as the text printed on the sleeve, such as "2 3/8" and
 * "yd", then parsed by the app's own units parser, so every entry keeps its
 * amount, unit, and original text (UNIT-1).
 */

export type YardageEntry = {
  size: string;
  view: string | null;
  /** What the amount is for, as printed, such as "Fabric", "Contrast", "Lining", or "Fusible interfacing". */
  material: string;
  /** A nap note for the row, such as "with nap", from the chart's asterisks. Null if none. */
  nap: string | null;
  fabric_width: Measurement | null;
  amount: number;
  unit: string | null;
  original_text: string;
};

export type BodyMeasurementEntry = {
  size: string;
  /** A value from the measurement_type list, such as "hip", or the text printed if it isn't on the list. */
  measurement_type: string;
  amount: number;
  unit: string | null;
  original_text: string;
};

export type SleeveCharts = {
  views: { label: string; name: string }[];
  yardage_chart: YardageEntry[];
  body_measurement_chart: BodyMeasurementEntry[];
  fabric_recommendations: { view: string | null; note: string }[];
  notions_required: { view: string | null; note: string }[];
};

export type SleeveProposal = {
  /** Short details, such as brand and pattern number, checked like typed values. */
  values: ProposedValue[];
  notes: string;
  charts: SleeveCharts;
  /**
   * Chart entries to check: amounts that couldn't be read as an amount and
   * unit, and rows the read couldn't place, such as two amounts for one size
   * with no fabric width.
   */
  toCheck: string[];
};

export type SleeveInput = {
  /** JPEG photos of the sleeve, front first. */
  photos: Uint8Array[];
  definitions: AttributeDefinition[];
  lists: Lists;
};

const chartKeys = ["views", "yardage_chart", "body_measurement_chart", "fabric_recommendations", "notions_required"] as const;

export async function readPatternSleeveWith(
  readJson: (request: JsonRequest) => Promise<unknown>,
  input: SleeveInput,
): Promise<SleeveProposal> {
  const simple = editableDefinitions(input.definitions);
  const answer = await readJson({
    kind: "sleeve",
    images: input.photos,
    system: sleevePrompt(simple, input.lists),
    input: "Read this pattern sleeve. The photos are its front, then its back.",
    schema: sleeveSchema(simple),
  });
  return checkSleeve(answer, input.definitions, input.lists);
}

const text = { type: "string" };
const entry = (properties: Record<string, unknown>) => ({
  type: "array",
  items: { type: "object", properties, required: Object.keys(properties), additionalProperties: false },
});

/** The answer's shape: the short details as in voice entry, plus each chart as rows of printed text. */
export function sleeveSchema(simple: AttributeDefinition[]): Record<string, unknown> {
  const base = answerSchema(simple) as { properties: Record<string, unknown>; required: string[] };
  const charts = {
    views: entry({ label: text, name: text }),
    yardage_chart: entry({ material: text, view: text, fabric_width: text, nap: text, size: text, amount: text, unit: text }),
    body_measurement_chart: entry({ size: text, measurement: text, amount: text, unit: text }),
    fabric_recommendations: entry({ view: text, note: text }),
    notions_required: entry({ view: text, note: text }),
  };
  return {
    type: "object",
    properties: { ...base.properties, ...charts },
    required: [...base.required, ...Object.keys(charts)],
    additionalProperties: false,
  };
}

export function sleevePrompt(simple: AttributeDefinition[], lists: Lists): string {
  const options = (listKey: string | null) =>
    (lists[listKey ?? ""] ?? []).map((v) => `${v.value} (${v.label})`).join(", ");
  const lines = simple.map((d) =>
    d.dataType === "list" ? `- ${d.key} (${d.label}): one of ${options(d.listKey)}` : `- ${d.key} (${d.label})`,
  );
  return [
    "You are reading a paper sewing pattern sleeve from photos of its front and back.",
    "Copy what is printed. Don't guess, convert, or fill in anything that isn't printed. Leave out anything you can't read clearly.",
    "",
    "Short details (the values list), using only these keys:",
    ...lines,
    "For a list detail, use the option code. For sizes, write the sizes printed, separated by commas, such as \"6, 8, 10, 12\".",
    "",
    "Charts. Read every row and every column, for every size:",
    "- views: each view or version, with its label (such as \"A\") and a short name or description.",
    "- yardage_chart: one entry per material, view, fabric width, and size.",
    "  - How these charts are laid out: the sizes run across the top. Under each view there is one row of amounts per fabric width, and the width is printed once at the start of its row, such as 45\" or 60\". Every amount in that row belongs to that width. A view usually has two or more rows, one per width, so most sizes have two or more amounts. Give each its own entry with its row's width. Never leave fabric_width empty when the row starts with a width.",
    "  - If a later view's rows have no width printed, they use the widths of the rows above, in the same order.",
    "  - material: what the rows are for, as printed in the chart's headings, such as \"Fabric\", \"Contrast\", \"Lining\", or \"Fusible interfacing\". Use \"Fabric\" for the main fabric.",
    "  - view: only the view's label, such as \"A\" or \"A, B\". Never put the material in view. Use an empty string if the chart has no views.",
    "  - nap: if this row's width has a mark such as * or **, write only the short explanation for that one mark, such as \"with nap\" or \"without nap\". Never copy the whole legend. If the row has no mark, use an empty string.",
    "  - Write amount exactly as printed, such as \"2 3/8\" or \"1.6\", and unit as printed, such as \"yd\" or \"m\". Write fabric_width as printed without its marks, such as 45\" or 115 cm. Use an empty string for an empty cell.",
    "- body_measurement_chart: one entry per size and measurement, such as bust, waist, and hip. Write amount and unit as printed. If the chart gives both inches and centimeters, use inches.",
    "- fabric_recommendations: the suggested fabrics, with the view they're for, or an empty string.",
    "- notions_required: the notions listed, such as \"7 in zipper\", with the view, or an empty string.",
    "",
    "Put anything else worth keeping, such as the pattern's difficulty, in notes. Leave notes blank otherwise.",
  ].join("\n");
}

/** Checks the answer: short details as typed values, and chart amounts through the units parser. */
export function checkSleeve(answer: unknown, definitions: AttributeDefinition[], lists: Lists): SleeveProposal {
  const short = checkAnswer(answer, definitions, lists);
  const a = (typeof answer === "object" && answer !== null ? answer : {}) as Record<string, unknown>;
  const rows = (key: string) => (Array.isArray(a[key]) ? (a[key] as unknown[]) : []).filter(isRecord);
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const orNull = (s: string) => (s === "" ? null : s);
  const toCheck: string[] = [];
  const has = new Set(definitions.map((d) => d.key));

  const amountOf = (amount: string, unit: string, where: string) => {
    // A dash or blank cell means the chart has no amount there.
    if (/^[-–—]?$/.test(amount)) return null;
    const original = [amount, unit].filter((s) => s !== "").join(" ");
    const parsed = parseMeasurement(original);
    if (parsed.ok && parsed.value) return parsed.value;
    if (original !== "") toCheck.push(`${where}: "${original}" couldn't be read as an amount.`);
    return null;
  };

  const measurementTypes = lists[measurementListKey(definitions)] ?? [];
  const measurementType = (printed: string) => {
    const lower = printed.toLowerCase();
    return measurementTypes.find((v) => v.value === lower || v.label.toLowerCase() === lower)?.value ?? lower;
  };

  const yardage: YardageEntry[] = [];
  for (const r of rows("yardage_chart")) {
    const size = str(r.size);
    const view = orNull(str(r.view));
    const material = str(r.material) || "Fabric";
    const where = `${material}, size ${size}${view ? `, view ${view}` : ""}`;
    const m = amountOf(str(r.amount), str(r.unit), where);
    if (!size || !m) continue;
    const width = parseMeasurement(str(r.fabric_width).replace(/[*]+/g, "").replace(/["”″]$/, " in"));
    yardage.push({
      size,
      view,
      material,
      nap: orNull(str(r.nap)),
      fabric_width: width.ok ? width.value : null,
      amount: m.amount,
      unit: m.unit,
      original_text: m.text,
    });
  }

  const body: BodyMeasurementEntry[] = [];
  for (const r of rows("body_measurement_chart")) {
    const size = str(r.size);
    const printed = str(r.measurement);
    const m = amountOf(str(r.amount), str(r.unit), `Body ${printed || "measurement"}, size ${size}`);
    if (!size || !printed || !m) continue;
    body.push({ size, measurement_type: measurementType(printed), amount: m.amount, unit: m.unit, original_text: m.text });
  }

  const charts: SleeveCharts = {
    views: rows("views")
      .map((r) => ({ label: str(r.label), name: str(r.name) }))
      .filter((v) => v.label !== "" || v.name !== ""),
    yardage_chart: yardage,
    body_measurement_chart: body,
    fabric_recommendations: rows("fabric_recommendations")
      .map((r) => ({ view: orNull(str(r.view)), note: str(r.note) }))
      .filter((f) => f.note !== ""),
    notions_required: rows("notions_required")
      .map((r) => ({ view: orNull(str(r.view)), note: str(r.note) }))
      .filter((n) => n.note !== ""),
  };
  // Only the charts this item type has.
  for (const key of chartKeys) if (!has.has(key)) charts[key] = [] as never;

  // Two amounts for the same size with no width to tell them apart can't be used.
  const seen = new Map<string, number>();
  for (const e of charts.yardage_chart) {
    if (e.fabric_width) continue;
    const key = `${e.material}|${e.view ?? ""}|${e.size}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const [key, count] of seen) {
    if (count < 2) continue;
    const [material, view, size] = key.split("|");
    toCheck.push(`${material}, size ${size}${view ? `, view ${view}` : ""}: ${count} amounts but no fabric width.`);
  }

  return { values: short.values, notes: short.notes, charts, toCheck };
}

function measurementListKey(definitions: AttributeDefinition[]): string {
  const chart = definitions.find((d) => d.key === "body_measurement_chart");
  const key = chart?.config.measurement_type_list;
  return typeof key === "string" ? key : "measurement_type";
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
