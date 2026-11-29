import { describe, expect, it } from "vitest";
import type { SleeveCharts } from "@/core/ai/readPatternSleeve";
import type { AttributeDefinition } from "@/core/attributes/types";
import { chartAttributes, chartsFromAttributes, combineDetails, disagreements } from "@/core/capture/patternRead";
import { startPhotoReview, startReview } from "@/core/voice/review";

// Sample data only (OSS-3).
const charts: SleeveCharts = {
  views: [{ label: "A", name: "Dress" }],
  yardage_chart: [
    { size: "8", view: "A", material: "Fabric", nap: "with nap", fabric_width: { amount: 45, unit: "in", text: "45 in" }, amount: 2.625, unit: "yd", original_text: "2 5/8 yd" },
  ],
  body_measurement_chart: [{ size: "8", measurement_type: "bust", amount: 31.5, amount_min: null, unit: "in", original_text: "31 1/2 in" }],
  finished_measurements: [],
  fabric_recommendations: [{ view: null, note: "Cotton lawn" }],
  notions_required: [],
};

describe("chartAttributes (decision 0014)", () => {
  it("saves charts with their check mark, lists as they are, and leaves empty ones out", () => {
    const attributes = chartAttributes(charts, "not_checked");
    expect(Object.keys(attributes)).toEqual(["yardage_chart", "body_measurement_chart", "views", "fabric_recommendations"]);
    expect(attributes.yardage_chart).toEqual({ check: "not_checked", entries: charts.yardage_chart });
    expect(attributes.views).toEqual(charts.views);
  });

  it("reads them back for the item screen, saying whether any chart is unchecked", () => {
    expect(chartsFromAttributes(chartAttributes(charts, "not_checked"))).toEqual({ charts, notChecked: true });
    expect(chartsFromAttributes(chartAttributes(charts, "spot_checked"))?.notChecked).toBe(false);
    expect(chartsFromAttributes({ brand: "Sample" })).toBeNull();
  });
});

const def = (key: string, label: string): AttributeDefinition => ({ key, label, dataType: "text", isMultiValue: false, listKey: null, allowedUnits: null, config: {} });
const definitions = [def("brand", "Brand"), def("pattern_number", "Pattern number")];
const value = (key: string, label: string, text: string) => ({ key, label, value: text, text });

describe("combining a pattern read with a spoken description", () => {
  const photo = startPhotoReview({
    proposal: { values: [value("brand", "Brand", "Sample Patterns"), value("pattern_number", "Pattern number", "1234")], notes: "From the sleeve." },
    definitions,
    lists: {},
  });
  const voice = startReview({
    transcript: "Sample brand pattern 1243.",
    proposal: { values: [value("pattern_number", "Pattern number", "1243")], notes: "From a market." },
    definitions,
    lists: {},
  });

  it("marks a photo review as having no transcript", () => {
    expect(photo).toMatchObject({ source: "photo", transcript: "" });
    expect(voice.source).toBe("voice");
  });

  it("lists details the two disagree on, keeping what was said", () => {
    expect(disagreements(photo, voice)).toEqual([
      'Pattern number: you said "1243", the photos say "1234". What you said is kept.',
    ]);
  });

  it("keeps what was said where both give a detail, and both sets of notes", () => {
    const combined = combineDetails(
      { attributes: { brand: "Sample Patterns", pattern_number: "1234" }, notes: "From the sleeve.", spokenText: null },
      { attributes: { pattern_number: "1243" }, notes: "From a market.", spokenText: "Sample brand pattern 1243." },
    );
    expect(combined).toEqual({
      attributes: { brand: "Sample Patterns", pattern_number: "1243" },
      notes: "From the sleeve.\n\nFrom a market.",
      spokenText: "Sample brand pattern 1243.",
    });
    expect(combineDetails(null, null)).toBeNull();
  });
});
