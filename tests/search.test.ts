import { describe, expect, it } from "vitest";
import type { AttributeDefinition, ListValue } from "@/core/attributes/types";
import {
  emptyFilters,
  keyDetails,
  matchesQuery,
  normalize,
  searchItems,
  searchText,
  type Filters,
  type SearchContext,
  type SearchItem,
} from "@/core/search/search";

const def = (key: string, label: string, dataType: AttributeDefinition["dataType"], more: Partial<AttributeDefinition> = {}): AttributeDefinition => ({
  key, label, dataType, isMultiValue: false, listKey: null, allowedUnits: null, config: {}, ...more,
});
const lv = (listKey: string, value: string, label: string): ListValue => ({ id: value, listKey, value, label, isOwn: false });

const context: SearchContext = {
  typeLabels: { fabric: "Fabric", pattern: "Pattern" },
  definitions: {
    fabric: [
      def("fiber", "Fiber", "list", { isMultiValue: true, listKey: "fiber" }),
      def("color", "Color", "list", { isMultiValue: true, listKey: "color" }),
      def("print", "Print", "list", { listKey: "print" }),
      def("yardage", "Yardage", "measurement"),
    ],
    pattern: [
      def("brand", "Brand", "text"),
      def("garment_type", "Garment type", "list", { isMultiValue: true, listKey: "garment_type" }),
      def("garment_description", "Other garment description", "text", { isMultiValue: true }),
    ],
  },
  lists: {
    fiber: [lv("fiber", "cotton", "Cotton"), lv("fiber", "linen", "Linen")],
    color: [lv("color", "blue", "Blue"), lv("color", "navy", "Navy"), lv("color", "red", "Red")],
    print: [lv("print", "solid", "Solid"), lv("print", "floral", "Floral")],
    garment_type: [lv("garment_type", "dress", "Dress"), lv("garment_type", "top", "Top")],
  },
};

const item = (id: string, more: Partial<SearchItem>): SearchItem => ({
  id, name: null, itemTypeId: "fabric", status: "available", storageLocation: null, dateAcquired: null,
  dateAcquiredPrecision: null, notes: null, spokenTexts: [], attributes: {}, createdAt: "2026-11-28", thumbnailUrl: null, ...more,
});

const blueCottonFloral = item("blue-cotton-floral", {
  attributes: { fiber: ["cotton"], color: ["blue"], print: "floral", yardage: { amount: 2, unit: "yd", text: "2 yd" } },
  storageLocation: "Blue bin",
  dateAcquired: "2019-01-01",
  dateAcquiredPrecision: "year",
});
const redLinen = item("red-linen", { attributes: { fiber: ["linen"], color: ["red"] }, dateAcquired: "2025-06-01", dateAcquiredPrecision: "month" });
const noDetails = item("rough-fabric", {});
const midiPattern = item("midi-pattern", {
  itemTypeId: "pattern",
  name: "Dress",
  notes: "Summer dress",
  attributes: { brand: "Simplicity", garment_type: ["dress"], garment_description: ["midi-length"] },
});
const usedFabric = item("used", { status: "used", attributes: { fiber: ["cotton"] } });
const all = [blueCottonFloral, redLinen, noDetails, midiPattern, usedFabric];

const active = ["available", "allocated"];
const today = new Date("2026-11-29T12:00:00Z");
const ids = (query: string, changes: Partial<Filters> = {}) =>
  searchItems(all, query, { ...emptyFilters(active), ...changes }, context, today).map((i) => i.id);

describe("keyword search (SRCH-1)", () => {
  it("searches the text of spoken descriptions (VOICE-6)", () => {
    const spoken = item("spoken", { spokenTexts: ["Bought at the fabric market for a summer shirt."] });
    const found = searchItems([...all, spoken], "market shirt", emptyFilters(active), context, today).map((i) => i.id);
    expect(found).toEqual(["spoken"]);
  });

  it("finds a blue cotton fabric with a print (requirements Section 7A example)", () => {
    expect(ids("blue cotton print")).toEqual(["blue-cotton-floral"]);
  });

  it("finds a pattern for a midi-length dress", () => {
    expect(ids("midi-length dress")).toEqual(["midi-pattern"]);
    expect(ids("midi length")).toEqual(["midi-pattern"]);
  });

  it("searches names, notes, locations, and list labels, ignoring case", () => {
    expect(ids("SUMMER")).toEqual(["midi-pattern"]);
    expect(ids("blue bin")).toEqual(["blue-cotton-floral"]);
    expect(ids("simplicity")).toEqual(["midi-pattern"]);
    expect(ids("floral")).toEqual(["blue-cotton-floral"]);
  });

  it("searches measurements as typed", () => {
    expect(ids("2 yd")).toEqual(["blue-cotton-floral"]);
  });

  it("needs every word to match", () => {
    expect(ids("red cotton")).toEqual([]);
  });

  it("ignores accents and extra spaces", () => {
    expect(normalize("  Crêpe   de-Chine ")).toBe("crepe de chine");
    expect(matchesQuery("crepe de chine", "CRÊPE")).toBe(true);
  });

  it("matches the item type name", () => {
    expect(ids("pattern")).toEqual(["midi-pattern"]);
  });

  it("only counts an attribute's name when it has a value", () => {
    expect(searchText(noDetails, context)).toBe("fabric");
  });
});

describe("filters (SRCH-2)", () => {
  it("shows the active stash by default, leaving out used items (INV-2)", () => {
    expect(ids("")).toEqual(["blue-cotton-floral", "red-linen", "rough-fabric", "midi-pattern"]);
  });

  it("can show every status", () => {
    expect(ids("cotton", { statuses: [] })).toEqual(["blue-cotton-floral", "used"]);
  });

  it("filters by item type", () => {
    expect(ids("", { itemTypeId: "pattern" })).toEqual(["midi-pattern"]);
  });

  it("filters by an attribute: any chosen value matches", () => {
    expect(ids("", { itemTypeId: "fabric", attributes: { color: ["blue", "red"] } })).toEqual(["blue-cotton-floral", "red-linen"]);
  });

  it("filters by storage location", () => {
    expect(ids("", { location: "blue bin" })).toEqual(["blue-cotton-floral"]);
  });
});

describe("blank attributes (SRCH-5)", () => {
  it("leaves out items where the filtered attribute is blank, unless asked", () => {
    expect(ids("", { itemTypeId: "fabric", attributes: { fiber: ["cotton"] } })).toEqual(["blue-cotton-floral"]);
    expect(ids("", { itemTypeId: "fabric", attributes: { fiber: ["cotton"] }, includeBlank: ["fiber"] })).toEqual([
      "blue-cotton-floral",
      "rough-fabric",
    ]);
  });

  it("does the same for storage location", () => {
    expect(ids("", { itemTypeId: "fabric", location: "blue bin", includeBlank: ["location"] })).toEqual([
      "blue-cotton-floral",
      "red-linen",
      "rough-fabric",
    ]);
  });
});

describe("requirements Section 8: items acquired more than 5 years ago", () => {
  it("includes items with a matching date", () => {
    expect(ids("", { olderThanYears: 5 })).toEqual(["blue-cotton-floral"]);
  });

  it("includes items with no date only when the user chooses to", () => {
    expect(ids("", { olderThanYears: 5, includeBlank: ["dateAcquired"] })).toEqual([
      "blue-cotton-floral",
      "rough-fabric",
      "midi-pattern",
    ]);
  });

  it("leaves out a year that might be less than 5 years ago", () => {
    const edge = item("edge", { dateAcquired: "2021-01-01", dateAcquiredPrecision: "year" });
    expect(searchItems([edge], "", { ...emptyFilters(active), olderThanYears: 5 }, context, today)).toEqual([]);
  });
});

describe("result rows (SRCH-3)", () => {
  it("show the first few details with values", () => {
    expect(keyDetails(blueCottonFloral, context)).toEqual(["Cotton", "Blue", "Floral"]);
    expect(keyDetails(redLinen, context)).toEqual(["Linen", "Red", "Acquired Jun 2025"]);
    expect(keyDetails(noDetails, context)).toEqual([]);
  });
});
