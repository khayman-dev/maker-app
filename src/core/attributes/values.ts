import { parseMeasurement, type Measurement } from "@/core/units/parse";
import type { AttributeDefinition, Lists } from "./types";

/**
 * How attribute values are stored in items.attributes (JSONB):
 *
 * - text: "string"; several: ["a", "b"]
 * - list: the list value, such as "cotton"; several: ["cotton", "linen"]
 * - number: 12
 * - measurement: { amount, unit, text } (UNIT-1); several: an array of them.
 *   One that also takes a list label, such as fabric weight, may store
 *   { label: "medium", text: "Medium" } instead.
 * - url: "https://..."
 *
 * Blank values are left out. Keys the screen doesn't edit, such as pattern
 * charts, are kept as they are.
 */
export type StoredValue = unknown;
export type Attributes = Record<string, StoredValue>;

/** What a field holds while editing: text for typed fields, values for lists. */
export type FormValue = string | string[];
export type AttributeForm = Record<string, FormValue>;

/** The attributes this screen edits. Charts and other structured ones come later (M3). */
export function editableDefinitions(defs: AttributeDefinition[]): AttributeDefinition[] {
  return defs.filter((d) => d.dataType !== "structured" && d.dataType !== "date");
}

const isMeasurement = (v: unknown): v is Measurement =>
  typeof v === "object" && v !== null && "text" in v && "amount" in v;
const isLabelled = (v: unknown): v is { label: string; text: string } =>
  typeof v === "object" && v !== null && "label" in v && "text" in v;
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v]);

/** The form value for a stored value. */
export function toFormValue(def: AttributeDefinition, stored: StoredValue): FormValue {
  if (def.dataType === "list") {
    const values = asArray(stored).filter((v): v is string => typeof v === "string");
    return def.isMultiValue ? values : (values[0] ?? "");
  }
  const texts = asArray(stored).map((v) => {
    if (isMeasurement(v) || isLabelled(v)) return v.text;
    return v == null ? "" : String(v);
  });
  return texts.filter((t) => t !== "").join(", ");
}

type Read = { ok: true; value: StoredValue | null } | { ok: false; error: string };

const splitList = (s: string) =>
  s
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p !== "");

/** Reads one field into its stored value. Null means blank. */
export function fromFormValue(def: AttributeDefinition, input: FormValue, lists: Lists): Read {
  if (def.dataType === "list") {
    const known = new Set((lists[def.listKey ?? ""] ?? []).map((v) => v.value));
    const values = (Array.isArray(input) ? input : [input]).filter((v) => v !== "");
    if (values.some((v) => !known.has(v))) return { ok: false, error: "Choose from the list." };
    if (values.length === 0) return { ok: true, value: null };
    return { ok: true, value: def.isMultiValue ? values : values[0] };
  }

  const text = Array.isArray(input) ? input.join(", ") : input;
  const parts = def.isMultiValue ? splitList(text) : [text.trim()].filter((t) => t !== "");
  if (parts.length === 0) return { ok: true, value: null };

  const read: StoredValue[] = [];
  for (const part of parts) {
    const one = readOne(def, part, lists);
    if (!one.ok) return one;
    read.push(one.value);
  }
  return { ok: true, value: def.isMultiValue ? read : read[0] };
}

function readOne(def: AttributeDefinition, text: string, lists: Lists): Read {
  switch (def.dataType) {
    case "text":
      return { ok: true, value: text };
    case "number": {
      const n = Number(text);
      const min = typeof def.config.min === "number" ? def.config.min : null;
      if (text === "" || !Number.isFinite(n)) return { ok: false, error: "Enter a number." };
      if (def.config.integer && !Number.isInteger(n)) return { ok: false, error: "Enter a whole number." };
      if (min !== null && n < min) return { ok: false, error: `Enter ${min} or more.` };
      return { ok: true, value: n };
    }
    case "measurement": {
      // Some measurements also take a list label, such as fabric weight:
      // light, medium, or heavy, or an amount in oz or gsm.
      if (def.listKey) {
        const label = (lists[def.listKey] ?? []).find(
          (v) => v.label.toLowerCase() === text.toLowerCase() || v.value === text.toLowerCase(),
        );
        if (label) return { ok: true, value: { label: label.value, text } };
      }
      const parsed = parseMeasurement(text, def.allowedUnits);
      if (!parsed.ok) {
        const labels = def.listKey ? (lists[def.listKey] ?? []).map((v) => v.label.toLowerCase()) : [];
        const or = labels.length > 0 ? ` Or enter ${labels.join(", ")}.` : "";
        return { ok: false, error: parsed.error + or };
      }
      return { ok: true, value: parsed.value };
    }
    case "url": {
      const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
      try {
        const url = new URL(withScheme);
        if (!url.hostname.includes(".")) throw new Error();
        return { ok: true, value: url.toString() };
      } catch {
        return { ok: false, error: "Enter a web address, such as example.com/fabric." };
      }
    }
    default:
      return { ok: false, error: "This field can't be edited here yet." };
  }
}

/**
 * Checks every attribute field and returns the changes. Only fields that
 * changed are included; null removes a value.
 */
export function validateAttributes(
  defs: AttributeDefinition[],
  form: AttributeForm,
  original: AttributeForm,
  lists: Lists,
): { ok: true; changes: Record<string, StoredValue | null> } | { ok: false; errors: Record<string, string> } {
  const changes: Record<string, StoredValue | null> = {};
  const errors: Record<string, string> = {};
  for (const def of editableDefinitions(defs)) {
    const now = form[def.key] ?? (def.isMultiValue && def.dataType === "list" ? [] : "");
    const before = original[def.key] ?? (def.isMultiValue && def.dataType === "list" ? [] : "");
    if (JSON.stringify(now) === JSON.stringify(before)) continue;
    const read = fromFormValue(def, now, lists);
    if (!read.ok) errors[def.key] = read.error;
    else changes[def.key] = read.value;
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, changes };
}

/** Applies changes to the saved attributes, keeping keys this screen doesn't edit. */
export function mergeAttributes(saved: Attributes, changes: Record<string, StoredValue | null>): Attributes {
  const merged: Attributes = { ...saved };
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete merged[key];
    else merged[key] = value;
  }
  return merged;
}

/** A stored value as shown on the item screen. Null if blank. */
export function formatAttribute(def: AttributeDefinition, stored: StoredValue, lists: Lists): string | null {
  const values = asArray(stored);
  if (values.length === 0) return null;
  const labelFor = (listKey: string | null, value: string) =>
    (lists[listKey ?? ""] ?? []).find((v) => v.value === value)?.label ?? value;
  const shown = values.map((v) => {
    if (def.dataType === "list" && typeof v === "string") return labelFor(def.listKey, v);
    if (isLabelled(v)) return labelFor(def.listKey, v.label);
    if (isMeasurement(v)) return v.text;
    if (def.dataType === "url" && typeof v === "string") return v.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    if (typeof v === "string" || typeof v === "number") return String(v);
    return null;
  });
  const text = shown.filter((s): s is string => s !== null && s !== "").join(", ");
  return text === "" ? null : text;
}
