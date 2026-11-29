import { describe, expect, it } from "vitest";
import { findByLabel, valueFromLabel } from "@/core/attributes/ownValues";
import type { AttributeDefinition, ListValue, Lists } from "@/core/attributes/types";
import {
  editableDefinitions,
  formatAttribute,
  fromFormValue,
  mergeAttributes,
  toFormValue,
  validateAttributes,
} from "@/core/attributes/values";

const def = (key: string, dataType: AttributeDefinition["dataType"], more: Partial<AttributeDefinition> = {}): AttributeDefinition => ({
  key,
  label: key,
  dataType,
  isMultiValue: false,
  listKey: null,
  allowedUnits: null,
  config: {},
  ...more,
});
const lv = (listKey: string, value: string, label: string, isOwn = false): ListValue => ({ id: `${listKey}-${value}`, listKey, value, label, isOwn });

const lists: Lists = {
  fiber: [lv("fiber", "cotton", "Cotton"), lv("fiber", "linen", "Linen"), lv("fiber", "tencel", "Tencel", true)],
  fabric_type: [lv("fabric_type", "lawn", "Lawn"), lv("fabric_type", "voile", "Voile")],
  fabric_weight: [lv("fabric_weight", "light", "Light"), lv("fabric_weight", "medium", "Medium"), lv("fabric_weight", "heavy", "Heavy")],
};

// Fabric attributes as in supabase/seed.sql.
const fiber = def("fiber", "list", { isMultiValue: true, listKey: "fiber" });
const fabricType = def("fabric_type", "list", { listKey: "fabric_type" });
const yardage = def("yardage", "measurement", { allowedUnits: ["yd", "m", "in", "cm"] });
const width = def("width", "measurement", { allowedUnits: ["in", "cm"] });
const stretch = def("stretch_percent", "number", { config: { min: 0 } });
const weight = def("weight", "measurement", { listKey: "fabric_weight", allowedUnits: ["oz", "gsm"], config: { accepts_label: true } });
const link = def("purchase_link", "url");
const sizes = def("sizes", "text", { isMultiValue: true });
const quantity = def("quantity", "number", { config: { min: 0, integer: true } });
const chart = def("yardage_chart", "structured", { isMultiValue: true });
const fabric = [fiber, fabricType, yardage, width, stretch, weight, link];

describe("attributes come from their definitions (ARCH-1, ARCH-2)", () => {
  it("leaves pattern charts for M3", () => {
    expect(editableDefinitions([...fabric, chart]).map((d) => d.key)).not.toContain("yardage_chart");
  });
});

describe("reading a field into its stored value", () => {
  const read = (d: AttributeDefinition, input: string | string[]) => fromFormValue(d, input, lists);

  it("stores list values, one or several (STASH-3)", () => {
    expect(read(fiber, ["cotton", "tencel"])).toEqual({ ok: true, value: ["cotton", "tencel"] });
    expect(read(fabricType, "lawn")).toEqual({ ok: true, value: "lawn" });
    expect(read(fabricType, "denim")).toEqual({ ok: false, error: "Choose from the list." });
  });

  it("stores measurements as amount, unit, and text (UNIT-1 to UNIT-3)", () => {
    expect(read(yardage, "2 1/2 yd")).toEqual({ ok: true, value: { amount: 2.5, unit: "yd", text: "2 1/2 yd" } });
    expect(read(width, "150 cm")).toEqual({ ok: true, value: { amount: 150, unit: "cm", text: "150 cm" } });
  });

  it("checks each attribute's allowed units", () => {
    expect(read(width, "2 yd")).toEqual({ ok: false, error: "Use in or cm here." });
  });

  it("takes fabric weight as a label or an amount (requirements Section 6)", () => {
    expect(read(weight, "Medium")).toEqual({ ok: true, value: { label: "medium", text: "Medium" } });
    expect(read(weight, "200 gsm")).toEqual({ ok: true, value: { amount: 200, unit: "gsm", text: "200 gsm" } });
    const wrong = read(weight, "fluffy");
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.error).toMatch(/Or enter light, medium, heavy/);
  });

  it("stores numbers, with each attribute's limits", () => {
    expect(read(stretch, "25")).toEqual({ ok: true, value: 25 });
    expect(read(stretch, "-5").ok).toBe(false);
    expect(read(quantity, "2.5")).toEqual({ ok: false, error: "Enter a whole number." });
  });

  it("adds https:// to a web address without one", () => {
    expect(read(link, "example.com/navy-lawn")).toEqual({ ok: true, value: "https://example.com/navy-lawn" });
    expect(read(link, "not a link").ok).toBe(false);
  });

  it("splits several typed values on commas", () => {
    expect(read(sizes, "6, 8, 10 , 12")).toEqual({ ok: true, value: ["6", "8", "10", "12"] });
  });

  it("treats blank as nothing to store", () => {
    expect(read(yardage, "  ")).toEqual({ ok: true, value: null });
    expect(read(fiber, [])).toEqual({ ok: true, value: null });
  });
});

describe("round trip: stored → form → stored", () => {
  it.each([
    [fiber, ["cotton", "linen"]],
    [fabricType, "voile"],
    [yardage, { amount: 2.5, unit: "yd", text: "2 1/2 yd" }],
    [weight, { label: "medium", text: "Medium" }],
    [stretch, 25],
    [sizes, ["6", "8"]],
  ] as const)("%o", (d, stored) => {
    const back = fromFormValue(d, toFormValue(d, stored), lists);
    expect(back).toEqual({ ok: true, value: stored });
  });
});

describe("saving changes", () => {
  it("returns only the fields that changed", () => {
    const original = { fiber: ["cotton"], yardage: "2 yd", width: "" };
    const form = { fiber: ["cotton"], yardage: "3 yd", width: "45 in" };
    expect(validateAttributes([fiber, yardage, width], form, original, lists)).toEqual({
      ok: true,
      changes: {
        yardage: { amount: 3, unit: "yd", text: "3 yd" },
        width: { amount: 45, unit: "in", text: "45 in" },
      },
    });
  });

  it("reports every field with a problem", () => {
    const result = validateAttributes([width, stretch], { width: "2 yd", stretch_percent: "lots" }, {}, lists);
    expect(result).toEqual({ ok: false, errors: { width: "Use in or cm here.", stretch_percent: "Enter a number." } });
  });

  it("keeps attributes this screen doesn't edit, such as charts, and removes cleared ones", () => {
    const saved = { yardage_chart: [{ size: "12" }], fiber: ["cotton"], yardage: { amount: 2, unit: "yd", text: "2 yd" } };
    expect(mergeAttributes(saved, { yardage: null, fiber: ["linen"] })).toEqual({
      yardage_chart: [{ size: "12" }],
      fiber: ["linen"],
    });
  });
});

describe("showing attributes on the item screen", () => {
  it("shows list labels, measurement text as typed, and short links", () => {
    expect(formatAttribute(fiber, ["cotton", "tencel"], lists)).toBe("Cotton, Tencel");
    expect(formatAttribute(yardage, { amount: 2.5, unit: "yd", text: "2 1/2 yd" }, lists)).toBe("2 1/2 yd");
    expect(formatAttribute(weight, { label: "medium", text: "medium" }, lists)).toBe("Medium");
    expect(formatAttribute(link, "https://www.example.com/lawn/", lists)).toBe("example.com/lawn");
    expect(formatAttribute(stretch, 25, lists)).toBe("25");
  });

  it("shows nothing for a blank attribute", () => {
    expect(formatAttribute(fiber, undefined, lists)).toBeNull();
    expect(formatAttribute(fiber, [], lists)).toBeNull();
  });
});

describe("adding your own list values (STASH-3)", () => {
  it("makes a stable value from the label", () => {
    expect(valueFromLabel("Double gauze", new Set())).toBe("double_gauze");
    expect(valueFromLabel("Crêpe de chine", new Set())).toBe("crepe_de_chine");
    expect(valueFromLabel("Lawn", new Set(["lawn"]))).toBe("lawn_2");
  });

  it("finds an existing value with the same label, so there are no duplicates", () => {
    expect(findByLabel(lists.fiber, "  cotton ")?.value).toBe("cotton");
    expect(findByLabel(lists.fiber, "Hemp")).toBeUndefined();
  });
});
