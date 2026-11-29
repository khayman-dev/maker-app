import { describe, expect, it } from "vitest";
import { amountOnly, gridRows, sizeOrder, widthLabel } from "@/core/attributes/chartGrid";

const e = (size: string, row: string, text: string, unit: string | null = "yd") => ({ size, row, original_text: text, unit });

describe("amountOnly", () => {
  it("drops the unit and writes fractions like a sleeve", () => {
    expect(amountOnly("2 5/8 Yd")).toBe("2⅝");
    expect(amountOnly("1 7/8 yd")).toBe("1⅞");
    expect(amountOnly("3 Yd")).toBe("3");
    expect(amountOnly("17 1/4 In")).toBe("17¼");
    expect(amountOnly('45"')).toBe("45");
    expect(amountOnly("84-88 cm")).toBe("84-88");
    expect(amountOnly("2-1/2 yd")).toBe("2½");
    expect(amountOnly("1.6 m")).toBe("1.6");
  });

  it("keeps a fraction with no matching glyph as printed", () => {
    expect(amountOnly("1 3/16 in")).toBe("1 3/16");
  });
});

describe("gridRows", () => {
  it("puts sizes across, one row per key, with the unit once at the end", () => {
    const entries = [e("6", "45 in", "2 5/8 yd"), e("8", "45 in", "2 5/8 yd"), e("6", "60 in", "1 3/4 yd"), e("8", "60 in", "1 7/8 yd")];
    const sizes = sizeOrder(entries);
    expect(sizes).toEqual(["6", "8"]);
    expect(gridRows(entries, sizes, (x) => x.row)).toEqual([
      { label: "45 in", unit: "yd", cells: ["2⅝", "2⅝"] },
      { label: "60 in", unit: "yd", cells: ["1¾", "1⅞"] },
    ]);
  });

  it("leaves gaps empty, and keeps units in cells when a row mixes them", () => {
    const entries = [e("6", "Bust", "30 1/2 in", "in"), e("10", "Bust", "82 cm", "cm")];
    expect(gridRows(entries, ["6", "8", "10"], (x) => x.row)).toEqual([
      { label: "Bust", unit: null, cells: ["30 1/2 in", null, "82 cm"] },
    ]);
  });
});

describe("widthLabel", () => {
  it("writes widths like a sleeve", () => {
    expect(widthLabel({ text: "45 in" })).toBe('45"');
    expect(widthLabel({ text: '44/45"' })).toBe('44/45"');
    expect(widthLabel({ text: "115 cm" })).toBe("115 cm");
    expect(widthLabel(null)).toBe("No width");
  });
});
