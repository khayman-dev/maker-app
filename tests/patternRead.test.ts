import { describe, expect, it } from "vitest";
import type { SleeveCharts } from "@/core/ai/readPatternSleeve";
import type { AttributeDefinition } from "@/core/attributes/types";
import type { Attributes } from "@/core/attributes/values";
import { chartAttributes, chartsFromAttributes, combineDetails, conflicts, readFound, withSpotCheck } from "@/core/capture/patternRead";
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
    expect(chartsFromAttributes(chartAttributes(charts, "not_checked"))).toEqual({
      charts,
      notChecked: true,
      unchecked: ["yardage_chart", "body_measurement_chart"],
      marks: { yardage_chart: "not_checked", body_measurement_chart: "not_checked" },
    });
    expect(chartsFromAttributes(chartAttributes(charts, "spot_checked"))?.notChecked).toBe(false);
    expect(chartsFromAttributes({ brand: "Sample" })).toBeNull();
  });

  it("lists only the charts still not checked", () => {
    const saved = chartAttributes(charts, { yardage_chart: "spot_checked", body_measurement_chart: "not_checked" });
    expect(chartsFromAttributes(saved)?.unchecked).toEqual(["body_measurement_chart"]);
  });
});

describe("withSpotCheck: checking a saved pattern from the item screen (decision 0014)", () => {
  const saved: Attributes = { brand: "Sample", ...chartAttributes(charts, { yardage_chart: "spot_checked", body_measurement_chart: "not_checked" }) };
  const fixed: SleeveCharts = {
    ...charts,
    body_measurement_chart: [{ ...charts.body_measurement_chart[0], amount: 32.5, original_text: "32 1/2 in" }],
  };
  const marks = { yardage_chart: "not_checked", body_measurement_chart: "spot_checked", finished_measurements: "not_checked" } as const;

  it("saves the checked chart's fixes and mark, and leaves the rest as they were", () => {
    const next = withSpotCheck(saved, fixed, ["body_measurement_chart"], marks);
    expect(next.body_measurement_chart).toEqual({ check: "spot_checked", entries: fixed.body_measurement_chart });
    expect(next.yardage_chart).toEqual(saved.yardage_chart);
    expect(next.brand).toBe("Sample");
  });

  it("doesn't add a chart the pattern doesn't have", () => {
    expect(withSpotCheck(saved, fixed, ["finished_measurements"], marks)).toEqual(saved);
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

  it("lists details the two disagree on, with both values (VOICE-7)", () => {
    expect(conflicts(photo, voice)).toEqual([{ key: "pattern_number", label: "Pattern number", photo: "1234", voice: "1243" }]);
  });

  it("shows list values by their labels", () => {
    const sizes: AttributeDefinition = { ...def("garment_type", "Garment type"), dataType: "list", listKey: "garment_type" };
    const item = (value: string, label: string) => ({ id: value, listKey: "garment_type", value, label, isOwn: false });
    const lists = { garment_type: [item("dress", "Dress"), item("top", "Top")] };
    const p = startPhotoReview({ proposal: { values: [value("garment_type", "Garment type", "dress")], notes: "" }, definitions: [sizes], lists });
    const v = startReview({ transcript: "A top.", proposal: { values: [value("garment_type", "Garment type", "top")], notes: "" }, definitions: [sizes], lists });
    expect(conflicts(p, v)).toEqual([{ key: "garment_type", label: "Garment type", photo: "Dress", voice: "Top" }]);
  });

  const photoDetails = { attributes: { brand: "Sample Patterns", pattern_number: "1234" }, notes: "From the sleeve.", spokenText: null };
  const voiceDetails = { attributes: { pattern_number: "1243" }, notes: "From a market.", spokenText: "Sample brand pattern 1243." };

  it("keeps what was said where both give a detail and nothing was chosen, and both sets of notes", () => {
    expect(combineDetails(photoDetails, voiceDetails)).toEqual({
      attributes: { brand: "Sample Patterns", pattern_number: "1243" },
      notes: "From the sleeve.\n\nFrom a market.",
      spokenText: "Sample brand pattern 1243.",
    });
    expect(combineDetails(null, null)).toBeNull();
  });

  it("keeps the value the user chose (VOICE-7)", () => {
    expect(combineDetails(photoDetails, voiceDetails, { pattern_number: "photo" })?.attributes.pattern_number).toBe("1234");
    expect(combineDetails(photoDetails, voiceDetails, { pattern_number: "voice" })?.attributes.pattern_number).toBe("1243");
  });
});

describe("readFound: when retaking the photos may help (CAP-7)", () => {
  const none: SleeveCharts = { ...charts, yardage_chart: [], body_measurement_chart: [], finished_measurements: [] };
  it("says nothing was found with no details and no charts", () => {
    expect(readFound({ values: [], charts: none })).toBe("nothing");
  });
  it("says no charts were found with details but no charts", () => {
    expect(readFound({ values: [{}], charts: none })).toBe("no_charts");
  });
  it("is ok with any chart", () => {
    expect(readFound({ values: [], charts })).toBe("ok");
  });
});
