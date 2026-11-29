import { describe, expect, it } from "vitest";
import type { BodyMeasurementEntry, YardageEntry } from "@/core/ai/readPatternSleeve";
import { applyChartDraft, setCell, startChartDraft } from "@/core/capture/chartEdit";
import { parseChartAmount } from "@/core/units/parse";

// Sample data only (OSS-3).
const sizes = ["8", "10", "12"];
const yard = (size: string, text: string, width = 45): YardageEntry => {
  const p = parseChartAmount(text)!;
  return { size, view: "A", material: "Fabric", nap: null, fabric_width: { amount: width, unit: "in", text: `${width} in` }, amount: p.amount, unit: p.unit, original_text: text };
};
const body = (size: string, text: string): BodyMeasurementEntry => {
  const p = parseChartAmount(text)!;
  return { size, measurement_type: "bust", amount: p.amount, amount_min: p.amount_min, unit: p.unit, original_text: text };
};
// Size 12 missing from the 60" row.
const yardage = [yard("8", "2 5/8 yd"), yard("10", "2 3/4 yd"), yard("12", "3 yd"), yard("8", "1 7/8 yd", 60), yard("10", "2 yd", 60)];

describe("startChartDraft", () => {
  it("lays the chart out as rows of cells, one per size, empty where there's no entry", () => {
    const draft = startChartDraft("yardage_chart", yardage, sizes);
    expect(draft.rows).toHaveLength(2);
    expect(draft.rows[0].cells).toEqual({ "8": "2 5/8 yd", "10": "2 3/4 yd", "12": "3 yd" });
    expect(draft.rows[1].cells).toEqual({ "8": "1 7/8 yd", "10": "2 yd", "12": "" });
    expect(draft.rows[1].unit).toBe("yd");
  });
});

describe("applyChartDraft (CAP-6, UNIT-1)", () => {
  const draft = startChartDraft("yardage_chart", yardage, sizes);
  const row45 = draft.rows[0].key;
  const row60 = draft.rows[1].key;

  it("leaves the chart as it was when nothing changed", () => {
    expect(applyChartDraft(draft, yardage)).toEqual({ entries: yardage, errors: [], changed: false });
  });

  it("replaces a changed amount's amount, unit, and text", () => {
    const result = applyChartDraft(setCell(draft, row45, "10", "2 7/8 yd"), yardage);
    expect(result.changed).toBe(true);
    expect(result.entries[1]).toMatchObject({ size: "10", amount: 2.875, unit: "yd", original_text: "2 7/8 yd", material: "Fabric" });
  });

  it("gives an amount typed without a unit its row's unit, keeping the text as typed", () => {
    const result = applyChartDraft(setCell(draft, row45, "10", "2 7/8"), yardage);
    expect(result.entries[1]).toMatchObject({ amount: 2.875, unit: "yd", original_text: "2 7/8" });
  });

  it("removes a cleared entry", () => {
    const result = applyChartDraft(setCell(draft, row45, "12", " "), yardage);
    expect(result.entries.map((e) => e.original_text)).toEqual(["2 5/8 yd", "2 3/4 yd", "1 7/8 yd", "2 yd"]);
  });

  it("adds a filled-in missing size like the rest of its row", () => {
    const result = applyChartDraft(setCell(draft, row60, "12", "2 1/4 yd"), yardage);
    expect(result.entries).toHaveLength(6);
    expect(result.entries[5]).toEqual(yard("12", "2 1/4 yd", 60));
  });

  it("refuses a cell that isn't an amount and keeps the entry as it was", () => {
    const result = applyChartDraft(setCell(draft, row45, "8", "lots"), yardage);
    expect(result.errors).toEqual([{ row: row45, size: "8", message: "Enter an amount, such as 2 3/8 yd or 84-88 cm." }]);
    expect(result.entries[0]).toEqual(yardage[0]);
  });

  it("keeps ranges in body measurements", () => {
    const chart = [body("8", "30 1/2 in"), body("10", "31 1/2 in")];
    const d = startChartDraft("body_measurement_chart", chart, ["8", "10"]);
    const result = applyChartDraft(setCell(d, d.rows[0].key, "10", "80-84 cm"), chart);
    expect(result.entries[1]).toMatchObject({ amount: 84, amount_min: 80, unit: "cm", original_text: "80-84 cm" });
  });
});
