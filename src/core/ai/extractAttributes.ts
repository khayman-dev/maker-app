import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { editableDefinitions, fromFormValue, type StoredValue } from "@/core/attributes/values";
import { units, type UnitCode } from "@/core/units/units";
import type { JsonRequest } from "./claude";

/**
 * Turns a spoken description into proposed attribute values (VOICE-2,
 * VOICE-4, VOICE-5). Provider-neutral: the caller passes in the function that
 * asks the model, so this file can be tested without a network.
 *
 * The result is only a proposal. Nothing here saves anything (CAP-6, VOICE-3).
 */

/** One proposed value, ready for the review screen. */
export type ProposedValue = {
  key: string;
  label: string;
  /** The value as it would be stored in items.attributes. */
  value: StoredValue;
  /** The value as text, as the review screen's field shows it. */
  text: string;
};

export type AttributeProposal = {
  values: ProposedValue[];
  /** Details that don't fit an attribute (VOICE-4). Blank when there are none. */
  notes: string;
};

export type ExtractInput = {
  transcript: string;
  itemTypeLabel: string;
  definitions: AttributeDefinition[];
  lists: Lists;
};

/** What the model is asked to return, before the app checks it. */
type ModelAnswer = { values: { key: string; text: string }[]; notes: string };

export async function extractAttributesWith(
  readJson: (request: JsonRequest) => Promise<unknown>,
  input: ExtractInput,
): Promise<AttributeProposal> {
  const defs = editableDefinitions(input.definitions);
  if (input.transcript.trim() === "") return { values: [], notes: "" };
  if (defs.length === 0) return { values: [], notes: input.transcript.trim() };

  const answer = await readJson({
    system: systemPrompt(input.itemTypeLabel, defs, input.lists),
    input: input.transcript,
    schema: answerSchema(defs),
  });
  return checkAnswer(answer, defs, input.lists);
}

/** The JSON schema for the model's answer. Keys are limited to this item type's attributes. */
export function answerSchema(defs: AttributeDefinition[]): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      values: {
        type: "array",
        items: {
          type: "object",
          properties: {
            key: { type: "string", enum: defs.map((d) => d.key) },
            text: { type: "string" },
          },
          required: ["key", "text"],
          additionalProperties: false,
        },
      },
      notes: { type: "string" },
    },
    required: ["values", "notes"],
    additionalProperties: false,
  };
}

export function systemPrompt(itemTypeLabel: string, defs: AttributeDefinition[], lists: Lists): string {
  const lines = defs.map((d) => `- ${d.key} (${d.label}): ${describe(d, lists)}`);
  return [
    `A maker is describing one item in their stash out loud. The item type is "${itemTypeLabel}".`,
    `You get the text of what they said. Propose values for the attributes below, using only what they said. Leave out any attribute they didn't mention, and don't guess.`,
    ``,
    `Attributes:`,
    ...lines,
    ``,
    `Rules:`,
    `- Give one entry per attribute. For an attribute that takes several values, put them in one entry, separated by commas.`,
    `- Measurements: write the amount in digits followed by the unit the person said, such as "2.5 yd" for "two and a half yards". Never convert to another unit.`,
    `- List attributes: use the exact option codes given. If what they said matches no option, put it in notes instead.`,
    `- Put every other detail in notes, in plain short sentences, such as where it was bought or what they plan to make. Leave notes blank if there's nothing left over.`,
  ].join("\n");
}

function describe(def: AttributeDefinition, lists: Lists): string {
  const several = def.isMultiValue ? " Can take several values." : "";
  switch (def.dataType) {
    case "list": {
      const options = (lists[def.listKey ?? ""] ?? []).map((v) => `${v.value} (${v.label})`).join(", ");
      return `one of these options: ${options}.${several}`;
    }
    case "measurement": {
      const allowed = def.allowedUnits && def.allowedUnits.length > 0 ? def.allowedUnits : Object.keys(units);
      const labels = allowed.map((u) => (u in units ? units[u as UnitCode].label : u)).join(", ");
      const words = def.listKey ? ` Or one of: ${(lists[def.listKey] ?? []).map((v) => v.label).join(", ")}.` : "";
      return `a measurement in ${labels}.${words}${several}`;
    }
    case "number":
      return `a number.${several}`;
    case "url":
      return `a web address.${several}`;
    default:
      return `text.${several}`;
  }
}

/**
 * Checks the model's answer against the attribute definitions, the same way
 * the edit screen checks typed values. A value that doesn't fit goes to notes,
 * so nothing the person said is lost (VOICE-4).
 */
export function checkAnswer(answer: unknown, definitions: AttributeDefinition[], lists: Lists): AttributeProposal {
  const defs = editableDefinitions(definitions);
  const parsed = readAnswer(answer);
  const byKey = new Map(defs.map((d) => [d.key, d]));
  const leftOver: string[] = [];

  // Join repeated keys into one entry, as the edit screen would.
  const texts = new Map<string, string[]>();
  for (const { key, text } of parsed.values) {
    const t = text.trim();
    if (!byKey.has(key) || t === "") continue;
    texts.set(key, [...(texts.get(key) ?? []), t]);
  }

  const values: ProposedValue[] = [];
  for (const def of defs) {
    const parts = texts.get(def.key);
    if (!parts) continue;
    const text = parts.join(", ");
    const formValue = def.dataType === "list" ? listValues(def, text, lists) : text;
    const read = fromFormValue(def, formValue, lists);
    if (read.ok && read.value !== null) {
      values.push({ key: def.key, label: def.label, value: read.value, text });
    } else if (!read.ok) {
      leftOver.push(`${def.label}: ${text}.`);
    }
  }

  const notes = [parsed.notes.trim(), ...leftOver].filter((n) => n !== "").join(" ");
  return { values, notes };
}

/** List entries by code, or by label when the model used the label instead. */
function listValues(def: AttributeDefinition, text: string, lists: Lists): string[] {
  const options = lists[def.listKey ?? ""] ?? [];
  const parts = text.split(",").map((p) => p.trim()).filter((p) => p !== "");
  const values = parts.map(
    (p) => options.find((o) => o.value === p || o.label.toLowerCase() === p.toLowerCase())?.value ?? p,
  );
  return def.isMultiValue ? values : values.slice(0, 1);
}

function readAnswer(answer: unknown): ModelAnswer {
  if (typeof answer !== "object" || answer === null) return { values: [], notes: "" };
  const a = answer as Record<string, unknown>;
  const values = Array.isArray(a.values)
    ? a.values.flatMap((v) =>
        typeof v === "object" && v !== null && typeof v.key === "string" && typeof v.text === "string"
          ? [{ key: v.key, text: v.text }]
          : [],
      )
    : [];
  return { values, notes: typeof a.notes === "string" ? a.notes : "" };
}
