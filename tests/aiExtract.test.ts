import { describe, expect, it } from "vitest";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { answerSchema, checkAnswer, extractAttributesWith, systemPrompt } from "@/core/ai/extractAttributes";
import type { JsonRequest } from "@/core/ai/claude";
import { AiServiceError } from "@/core/ai/errors";
import { aiModels } from "@/core/ai/models";

// Sample definitions and lists only (OSS-3).
const def = (d: Partial<AttributeDefinition> & Pick<AttributeDefinition, "key" | "label" | "dataType">): AttributeDefinition => ({
  isMultiValue: false,
  listKey: null,
  allowedUnits: null,
  config: {},
  ...d,
});

const defs: AttributeDefinition[] = [
  def({ key: "fiber", label: "Fiber", dataType: "list", listKey: "fibers", isMultiValue: true }),
  def({ key: "color", label: "Color", dataType: "text" }),
  def({ key: "length", label: "Length", dataType: "measurement", allowedUnits: ["yd", "m"] }),
  def({ key: "width", label: "Width", dataType: "measurement", allowedUnits: ["in", "cm"] }),
  def({ key: "weight", label: "Weight", dataType: "measurement", listKey: "weights", allowedUnits: ["oz", "gsm"] }),
  def({ key: "pieces", label: "Pieces", dataType: "number", config: { integer: true } }),
  def({ key: "chart", label: "Chart", dataType: "structured" }),
];

const lists: Lists = {
  fibers: [
    { id: "1", listKey: "fibers", value: "cotton", label: "Cotton", isOwn: false },
    { id: "2", listKey: "fibers", value: "linen", label: "Linen", isOwn: false },
  ],
  weights: [{ id: "3", listKey: "weights", value: "medium", label: "Medium", isOwn: false }],
};

describe("answerSchema", () => {
  it("limits keys to the attributes the review screen can edit", () => {
    const schema = answerSchema(defs.filter((d) => d.dataType !== "structured"));
    const items = (schema.properties as { values: { items: { properties: { key: { enum: string[] } } } } }).values.items;
    expect(items.properties.key.enum).toEqual(["fiber", "color", "length", "width", "weight", "pieces"]);
  });
});

describe("systemPrompt", () => {
  it("lists the options and units for each attribute", () => {
    const prompt = systemPrompt("Fabric", defs, lists);
    expect(prompt).toContain('"Fabric"');
    expect(prompt).toContain("cotton (Cotton), linen (Linen)");
    expect(prompt).toContain("a measurement in yd, m.");
    expect(prompt).toContain("Never convert to another unit");
  });
});

describe("checkAnswer", () => {
  it("keeps the unit the person said (VOICE-5)", () => {
    const result = checkAnswer({ values: [{ key: "length", text: "2.5 yd" }], notes: "" }, defs, lists);
    expect(result.values).toEqual([
      { key: "length", label: "Length", value: { amount: 2.5, unit: "yd", text: "2.5 yd" }, text: "2.5 yd" },
    ]);
  });

  it("reads list values by code or by label, and joins repeated keys", () => {
    const result = checkAnswer(
      { values: [{ key: "fiber", text: "cotton" }, { key: "fiber", text: "Linen" }], notes: "" },
      defs,
      lists,
    );
    expect(result.values[0]).toMatchObject({ key: "fiber", value: ["cotton", "linen"] });
  });

  it("accepts a weight word from the list", () => {
    const result = checkAnswer({ values: [{ key: "weight", text: "Medium" }], notes: "" }, defs, lists);
    expect(result.values[0]).toMatchObject({ key: "weight", value: { label: "medium", text: "Medium" } });
  });

  it("moves values that don't fit to notes, so nothing said is lost (VOICE-4)", () => {
    const result = checkAnswer(
      {
        values: [
          { key: "fiber", text: "bamboo" },
          { key: "width", text: "1.5 yd" },
          { key: "color", text: "navy" },
        ],
        notes: "Bought at a market.",
      },
      defs,
      lists,
    );
    expect(result.values.map((v) => v.key)).toEqual(["color"]);
    expect(result.notes).toBe("Bought at a market. Fiber: bamboo. Width: 1.5 yd.");
  });

  it("ignores unknown keys, blank text, attributes it can't edit, and bad shapes", () => {
    const result = checkAnswer(
      { values: [{ key: "price", text: "$10" }, { key: "color", text: " " }, { key: "chart", text: "x" }, "junk"], notes: 3 },
      defs,
      lists,
    );
    expect(result).toEqual({ values: [], notes: "" });
    expect(checkAnswer(null, defs, lists)).toEqual({ values: [], notes: "" });
  });
});

describe("extractAttributesWith", () => {
  it("sends the transcript with a schema and returns checked values", async () => {
    let sent: JsonRequest | undefined;
    const proposal = await extractAttributesWith(
      async (request) => {
        sent = request;
        return { values: [{ key: "length", text: "3 m" }, { key: "pieces", text: "2" }], notes: "For a summer dress." };
      },
      { transcript: "Three meters of linen, two pieces, for a summer dress.", itemTypeLabel: "Fabric", definitions: defs, lists },
    );
    expect(sent?.input).toBe("Three meters of linen, two pieces, for a summer dress.");
    expect(sent?.schema).toEqual(answerSchema(defs.filter((d) => d.dataType !== "structured")));
    expect(proposal.values.map((v) => v.key)).toEqual(["length", "pieces"]);
    expect(proposal.notes).toBe("For a summer dress.");
  });

  it("makes no call for a blank transcript", async () => {
    const proposal = await extractAttributesWith(
      () => Promise.reject(new Error("should not be called")),
      { transcript: "  ", itemTypeLabel: "Fabric", definitions: defs, lists },
    );
    expect(proposal).toEqual({ values: [], notes: "" });
  });

  it("puts the whole transcript in notes when the item type has no attributes to fill", async () => {
    const proposal = await extractAttributesWith(
      () => Promise.reject(new Error("should not be called")),
      { transcript: "An old tin of buttons.", itemTypeLabel: "Notion", definitions: [], lists: {} },
    );
    expect(proposal).toEqual({ values: [], notes: "An old tin of buttons." });
  });

  it("passes AI errors through for the screen to handle (VOICE-8)", async () => {
    const error = new AiServiceError("unavailable", "busy");
    await expect(
      extractAttributesWith(() => Promise.reject(error), { transcript: "x", itemTypeLabel: "Fabric", definitions: defs, lists }),
    ).rejects.toMatchObject({ kind: "unavailable", canRetry: true });
  });
});

describe("models", () => {
  it("keeps model names in one place", () => {
    expect(aiModels).toEqual({ transcription: "gpt-4o-mini-transcribe", extraction: "claude-opus-5-5" });
  });
});
