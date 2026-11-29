import { describe, expect, it } from "vitest";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { itemTitle } from "@/core/items/title";

// Sample data only (OSS-3).
const def = (d: Partial<AttributeDefinition> & Pick<AttributeDefinition, "key" | "label" | "dataType">): AttributeDefinition => ({
  isMultiValue: false,
  listKey: null,
  allowedUnits: null,
  config: {},
  ...d,
});

const fabric = [
  def({ key: "fiber", label: "Fiber", dataType: "list", listKey: "fiber", isMultiValue: true, config: { title: 2 } }),
  def({ key: "fabric_type", label: "Fabric type", dataType: "list", listKey: "fabric_type", config: { title: 3 } }),
  def({ key: "color", label: "Color", dataType: "list", listKey: "color", isMultiValue: true, config: { title: 1 } }),
  def({ key: "yardage", label: "Yardage", dataType: "measurement", allowedUnits: ["yd"] }),
];
const pattern = [
  def({ key: "brand", label: "Brand", dataType: "text", config: { title: 1 } }),
  def({ key: "pattern_name", label: "Pattern name", dataType: "text", config: { title: 3 } }),
  def({ key: "pattern_number", label: "Pattern number", dataType: "text", config: { title: 2 } }),
];
const otherNotion = [
  def({ key: "notion_type", label: "Notion type", dataType: "list", listKey: "notion_type", config: { title: 2, title_names_type: true } }),
  def({ key: "color", label: "Color", dataType: "list", listKey: "color", isMultiValue: true, config: { title: 1 } }),
];
const v = (listKey: string, value: string, label: string) => ({ id: value, listKey, value, label, isOwn: false });
const lists: Lists = {
  fiber: [v("fiber", "wool", "Wool"), v("fiber", "cotton", "Cotton")],
  fabric_type: [v("fabric_type", "lawn", "Lawn")],
  color: [v("color", "brown", "Brown"), v("color", "navy", "Navy"), v("color", "white", "White"), v("color", "red", "Red")],
  notion_type: [v("notion_type", "elastic", "Elastic")],
};

describe("itemTitle (requirements Section 6)", () => {
  it("builds a title from the details marked for titles, in their order", () => {
    expect(itemTitle({ name: null, attributes: { fiber: ["wool"], color: ["brown"] } }, "Fabric", fabric, lists)).toBe("Brown wool fabric");
    expect(
      itemTitle({ name: null, attributes: { fiber: ["cotton"], color: ["navy"], fabric_type: "lawn", yardage: { amount: 2, unit: "yd", text: "2 yd" } } }, "Fabric", fabric, lists),
    ).toBe("Navy cotton lawn fabric");
  });

  it("keeps the case of typed text, such as a brand", () => {
    expect(itemTitle({ name: null, attributes: { brand: "McCall's", pattern_number: "M8137" } }, "Pattern", pattern, lists)).toBe("McCall's M8137 pattern");
  });

  it("joins up to two values of one detail", () => {
    expect(itemTitle({ name: null, attributes: { color: ["navy", "white", "red"] } }, "Fabric", fabric, lists)).toBe("Navy and white fabric");
  });

  it("leaves out the item type when a detail names the thing", () => {
    expect(itemTitle({ name: null, attributes: { notion_type: "elastic", color: ["white"] } }, "Other notion", otherNotion, lists)).toBe("White elastic");
    expect(itemTitle({ name: null, attributes: { color: ["white"] } }, "Other notion", otherNotion, lists)).toBe("White other notion");
  });

  it("uses the name when there is one", () => {
    expect(itemTitle({ name: "  Mum's tweed ", attributes: { fiber: ["wool"] } }, "Fabric", fabric, lists)).toBe("Mum's tweed");
  });

  it("falls back to the item type, never 'Rough'", () => {
    expect(itemTitle({ name: null, attributes: {} }, "Fabric", fabric, lists)).toBe("Fabric");
    expect(itemTitle({ name: "", attributes: { yardage: { amount: 2, unit: "yd", text: "2 yd" } } }, "Fabric", fabric, lists)).toBe("Fabric");
  });

  it("shows an unknown list value as stored", () => {
    expect(itemTitle({ name: null, attributes: { fiber: ["qiviut"] } }, "Fabric", fabric, lists)).toBe("Qiviut fabric");
  });
});
