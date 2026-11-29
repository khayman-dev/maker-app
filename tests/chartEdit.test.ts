import { describe, expect, it } from "vitest";
import type { BodyMeasurementEntry, YardageEntry } from "@/core/ai/readPatternSleeve";
import { sizeOrder } from "@/core/attributes/chartGrid";
import {
  addRow,
  addSize,
  applyChartDraft,
  removeRow,
  removeSize,
  setCell,
  setField,
  sizeError,
  startChartDraft,
  type MeasurementNames,
} from "@/core/capture/chartEdit";
import { parseChartAmount } from "@/core/units/parse";

// Sample data only (OSS-3).
const sizes = ["8", "10", "12"];
const yard = (size: string, text: string, width = 45, material = "Fabric"): YardageEntry => {
  const p = parseChartAmount(text)!;
  return { size, view: "A", material, nap: null, fabric_width: { amount: width, unit: "in", text: `${width} in` }, amount: p.amount, unit: p.unit, original_text: text };
};
const body = (size: string, text: string, type = "bust"): BodyMeasurementEntry => {
  const p = parseChartAmount(text)!;
  return { size, measurement_type: type, amount: p.amount, amount_min: p.amount_min, unit: p.unit, original_text: text };
};
// Size 12 missing from the 60" row.
const yardage = [yard("8", "2 5/8 yd"), yard("10", "2 3/4 yd"), yard("12", "3 yd"), yard("8", "1 7/8 yd", 60), yard("10", "2 yd", 60)];
const draft = startChartDraft("yardage_chart", yardage, sizes);
const [row45, row60] = draft.rows.map((r) => r.id);

describe("startChartDraft", () => {
  it("lays the chart out as rows of cells, one per size, empty where there's no entry", () => {
    expect(draft.rows).toHaveLength(2);
    expect(draft.rows[0].cells).toEqual({ "8": "2 5/8 yd", "10": "2 3/4 yd", "12": "3 yd" });
    expect(draft.rows[1].cells).toEqual({ "8": "1 7/8 yd", "10": "2 yd", "12": "" });
    expect(draft.rows[1]).toMatchObject({ unit: "yd", fields: { material: "Fabric", view: "A", width: "60 in", nap: "" } });
  });
});

describe("applyChartDraft: amounts (CAP-6, UNIT-1)", () => {
  it("leaves the chart as it was when nothing changed", () => {
    expect(applyChartDraft(draft, yardage)).toMatchObject({ entries: yardage, errors: [], rowErrors: [], changed: false });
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

  it("adds a filled-in missing size like the rest of its row, in size order", () => {
    const result = applyChartDraft(setCell(draft, row60, "12", "2 1/4 yd"), yardage);
    expect(result.entries).toHaveLength(6);
    expect(result.entries[5]).toEqual(yard("12", "2 1/4 yd", 60));
    expect(result.rowOf).toEqual([row45, row45, row45, row60, row60, row60]);
  });

  it("refuses a cell that isn't an amount and keeps the entry as it was", () => {
    const result = applyChartDraft(setCell(draft, row45, "8", "lots"), yardage);
    expect(result.errors).toEqual([{ row: row45, size: "8", message: "Enter an amount, such as 2 3/8 yd or 84-88 cm." }]);
    expect(result.entries[0]).toEqual(yardage[0]);
  });

  it("keeps ranges in body measurements", () => {
    const chart = [body("8", "30 1/2 in"), body("10", "31 1/2 in")];
    const d = startChartDraft("body_measurement_chart", chart, ["8", "10"]);
    const result = applyChartDraft(setCell(d, d.rows[0].id, "10", "80-84 cm"), chart);
    expect(result.entries[1]).toMatchObject({ amount: 84, amount_min: 80, unit: "cm", original_text: "80-84 cm" });
  });
});

describe("applyChartDraft: rows", () => {
  it("renames every entry in a renamed row, reading the width as printed", () => {
    const result = applyChartDraft(setField(setField(draft, row60, "width", '58/60"'), row60, "nap", "with nap"), yardage);
    expect(result.rowErrors).toEqual([]);
    expect(result.entries.slice(3)).toMatchObject([
      { size: "8", nap: "with nap", fabric_width: { amount: 58, unit: "in", text: '58/60"' }, original_text: "1 7/8 yd" },
      { size: "10", nap: "with nap", fabric_width: { amount: 58, unit: "in", text: '58/60"' } },
    ]);
  });

  it("refuses a row with no material, a width that isn't one, or the same name as another row", () => {
    expect(applyChartDraft(setField(draft, row60, "material", " "), yardage).rowErrors).toEqual([
      { row: row60, message: "Name what the amounts are for, such as Fabric or Lining." },
    ]);
    expect(applyChartDraft(setField(draft, row60, "width", "wide"), yardage).rowErrors[0].message).toMatch(/Enter a width/);
    expect(applyChartDraft(setField(draft, row60, "width", "45 in"), yardage).rowErrors[0].message).toMatch(/same name/);
  });

  it("removes a row's entries", () => {
    const result = applyChartDraft(removeRow(draft, row45), yardage);
    expect(result.entries).toEqual(yardage.slice(3));
  });

  it("adds a row like the last one, with a new width, taking the chart's unit", () => {
    const added = addRow(draft);
    expect(added.draft.rows[2]).toMatchObject({ id: added.id, readKey: null, unit: "yd", fields: { material: "Fabric", view: "A", width: "" } });
    const filled = setCell(setField(added.draft, added.id, "width", '54"'), added.id, "8", "2 1/4");
    const result = applyChartDraft(filled, yardage);
    expect(result.entries.at(-1)).toEqual({
      size: "8",
      material: "Fabric",
      view: "A",
      nap: null,
      fabric_width: { amount: 54, unit: "in", text: '54"' },
      amount: 2.25,
      unit: "yd",
      original_text: "2 1/4",
    });
  });

  it("leaves out an added row with no amounts, without an error", () => {
    const added = addRow(draft);
    const result = applyChartDraft(setField(added.draft, added.id, "material", ""), yardage);
    expect(result).toMatchObject({ entries: yardage, rowErrors: [], changed: false });
  });

  it("stores a body measurement typed as its list label under the list value", () => {
    const names: MeasurementNames = {
      label: (v) => (v === "high_bust" ? "High bust" : v),
      value: (t) => (t.toLowerCase() === "high bust" ? "high_bust" : t),
    };
    const chart = [body("8", "30 in", "Upper chest")];
    const d = startChartDraft("body_measurement_chart", chart, ["8"], names);
    const result = applyChartDraft(setField(d, d.rows[0].id, "measurement", "High bust"), chart, names);
    expect((result.entries[0] as BodyMeasurementEntry).measurement_type).toBe("high_bust");
  });
});

describe("applyChartDraft: sizes", () => {
  it("removes a size's entries", () => {
    const result = applyChartDraft(removeSize(draft, "8"), yardage);
    expect(result.entries.map((e) => e.size)).toEqual(["10", "12", "10"]);
  });

  it("adds a size where asked, and charts then show it there", () => {
    const withSize = addSize(draft, "9", "10");
    expect(withSize.sizes).toEqual(["8", "9", "10", "12"]);
    const result = applyChartDraft(setCell(withSize, row60, "9", "1 7/8 yd"), yardage);
    expect(sizeOrder(result.entries)).toEqual(["8", "9", "10", "12"]);
  });

  it("checks a new size's name", () => {
    expect(sizeError(sizes, " ")).toBe("Enter a size, such as 14 or XL.");
    expect(sizeError(sizes, "10")).toBe("There's already a size 10.");
    expect(sizeError(sizes, "14")).toBeNull();
  });
});

describe("sizeOrder", () => {
  it("places a size only some rows or charts have where its row puts it", () => {
    const e = (size: string) => ({ size });
    const r = (row: string) => (size: string) => ({ size, row });
    expect(sizeOrder([...["8", "10"].map(r("45 in")), ...["6", "8", "10"].map(r("60 in"))])).toEqual(["6", "8", "10"]);
    expect(sizeOrder(["8", "10", "16"].map(e), ["8", "10", "14", "16"].map(e))).toEqual(["8", "10", "14", "16"]);
    expect(sizeOrder(["6", "8", "6", "8"].map(e))).toEqual(["6", "8"]);
  });
});
