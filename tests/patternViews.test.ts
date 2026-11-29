import { describe, expect, it } from "vitest";
import { viewCaption } from "@/core/attributes/patternViews";

const views = [
  { label: "A", name: "Jacket" },
  { label: "B", name: "Top" },
  { label: "E", name: "Pants" },
];

describe("viewCaption", () => {
  it("adds the view's description to its letter", () => {
    expect(viewCaption("A", views)).toBe("View A (Jacket)");
    expect(viewCaption("e", views)).toBe("View e (Pants)");
  });

  it("names each view when a chart row covers several", () => {
    expect(viewCaption("A, B", views)).toBe("Views A (Jacket), B (Top)");
    expect(viewCaption("A & E", views)).toBe("Views A (Jacket), E (Pants)");
  });

  it("shows an unknown letter alone, and nothing for no view", () => {
    expect(viewCaption("C", views)).toBe("View C");
    expect(viewCaption(null, views)).toBeNull();
    expect(viewCaption("", views)).toBeNull();
  });
});
