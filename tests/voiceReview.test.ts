import { describe, expect, it } from "vitest";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import type { DescribeResult } from "@/core/voice/describe";
import { readReview, removeReviewValue, reviewDefinitions, setReviewValue, startReview } from "@/core/voice/review";

// Sample data only (OSS-3).
const def = (d: Partial<AttributeDefinition> & Pick<AttributeDefinition, "key" | "label" | "dataType">): AttributeDefinition => ({
  isMultiValue: false,
  listKey: null,
  allowedUnits: null,
  config: {},
  ...d,
});
const definitions = [
  def({ key: "fiber", label: "Fiber", dataType: "list", listKey: "fibers", isMultiValue: true }),
  def({ key: "color", label: "Color", dataType: "text" }),
  def({ key: "length", label: "Length", dataType: "measurement", allowedUnits: ["yd", "m"] }),
  def({ key: "width", label: "Width", dataType: "measurement", allowedUnits: ["in", "cm"] }),
];
const lists: Lists = {
  fibers: [
    { id: "1", listKey: "fibers", value: "cotton", label: "Cotton", isOwn: false },
    { id: "2", listKey: "fibers", value: "linen", label: "Linen", isOwn: false },
  ],
};
const result: DescribeResult = {
  transcript: "Two and a half yards of navy cotton.",
  proposal: {
    values: [
      { key: "length", label: "Length", value: { amount: 2.5, unit: "yd", text: "2.5 yd" }, text: "2.5 yd" },
      { key: "fiber", label: "Fiber", value: ["cotton"], text: "cotton" },
      { key: "color", label: "Color", value: "navy", text: "navy" },
    ],
    notes: "For a summer shirt.",
  },
  definitions,
  lists,
};

describe("review", () => {
  it("shows only the proposed values, in the item type's order", () => {
    const review = startReview(result);
    expect(review.keys).toEqual(["fiber", "color", "length"]);
    expect(review.values).toEqual({ fiber: ["cotton"], color: "navy", length: "2.5 yd" });
    expect(review.notes).toBe("For a summer shirt.");
    expect(reviewDefinitions(review).map((d) => d.key)).toEqual(["fiber", "color", "length"]);
  });

  it("saves the values as reviewed, keeping the unit said (VOICE-5)", () => {
    const read = readReview(startReview(result));
    expect(read).toEqual({
      ok: true,
      details: {
        attributes: { fiber: ["cotton"], color: "navy", length: { amount: 2.5, unit: "yd", text: "2.5 yd" } },
        notes: "For a summer shirt.",
        spokenText: "Two and a half yards of navy cotton.",
      },
    });
  });

  it("saves a corrected value, and leaves out a removed or cleared one (VOICE-3)", () => {
    let review = startReview(result);
    review = setReviewValue(review, "length", "3 m");
    review = setReviewValue(review, "color", "  ");
    review = removeReviewValue(review, "fiber");
    review = { ...review, notes: "  " };
    const read = readReview(review);
    expect(read).toEqual({
      ok: true,
      details: { attributes: { length: { amount: 3, unit: "m", text: "3 m" } }, notes: null, spokenText: "Two and a half yards of navy cotton." },
    });
  });

  it("marks a value that can't be saved, and clears the mark once it changes", () => {
    let review = startReview(result);
    review = setReviewValue(review, "length", "3 in");
    const read = readReview(review);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(Object.keys(read.errors)).toEqual(["length"]);
    review = setReviewValue({ ...review, errors: read.errors }, "length", "3 yd");
    expect(review.errors).toEqual({});
  });

  it("starts empty when nothing was heard", () => {
    const review = startReview({ ...result, transcript: "", proposal: { values: [], notes: "" } });
    expect(review.keys).toEqual([]);
    expect(readReview(review)).toEqual({ ok: true, details: { attributes: {}, notes: null, spokenText: null } });
  });
});
