import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { fromFormValue, toFormValue, type AttributeForm, type Attributes, type FormValue } from "@/core/attributes/values";
import type { DescribeResult } from "./describe";

/**
 * Reviewing what a spoken description proposed, before anything is saved
 * (VOICE-3, CAP-6). Each proposed value can be corrected or removed, and the
 * notes can be edited. Pure functions, so the screen only shows the state.
 */
export type Review = {
  /** "voice" for a spoken description, "photo" for a pattern read. */
  source: "voice" | "photo";
  transcript: string;
  definitions: AttributeDefinition[];
  lists: Lists;
  /** The attributes shown for review, in the item type's order. */
  keys: string[];
  values: AttributeForm;
  notes: string;
  errors: Record<string, string>;
};

/** Details read from a review, ready to save with the item. */
export type ReviewedDetails = { attributes: Attributes; notes: string | null; spokenText: string | null };

/** A review of a pattern read's short details. There's no transcript. */
export function startPhotoReview(read: Pick<DescribeResult, "proposal" | "definitions" | "lists">): Review {
  return { ...startReview({ ...read, transcript: "" }), source: "photo" };
}

export function startReview(result: DescribeResult): Review {
  const proposed = new Map(result.proposal.values.map((v) => [v.key, v]));
  const shown = result.definitions.filter((d) => proposed.has(d.key));
  return {
    source: "voice",
    transcript: result.transcript,
    definitions: result.definitions,
    lists: result.lists,
    keys: shown.map((d) => d.key),
    values: Object.fromEntries(shown.map((d) => [d.key, toFormValue(d, proposed.get(d.key)!.value)])),
    notes: result.proposal.notes,
    errors: {},
  };
}

/** A copy of the record without one key. */
function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));
}

export function setReviewValue(review: Review, key: string, value: FormValue): Review {
  return { ...review, values: { ...review.values, [key]: value }, errors: without(review.errors, key) };
}

export function removeReviewValue(review: Review, key: string): Review {
  return {
    ...review,
    keys: review.keys.filter((k) => k !== key),
    values: without(review.values, key),
    errors: without(review.errors, key),
  };
}

/** The definitions of the attributes still shown, in order. */
export function reviewDefinitions(review: Review): AttributeDefinition[] {
  return review.definitions.filter((d) => review.keys.includes(d.key));
}

/**
 * Checks every value the same way the edit screen does. A field cleared to
 * blank is simply left out.
 */
export function readReview(review: Review): { ok: true; details: ReviewedDetails } | { ok: false; errors: Record<string, string> } {
  const attributes: Attributes = {};
  const errors: Record<string, string> = {};
  for (const def of reviewDefinitions(review)) {
    const read = fromFormValue(def, review.values[def.key] ?? "", review.lists);
    if (!read.ok) errors[def.key] = read.error;
    else if (read.value !== null) attributes[def.key] = read.value;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const notes = review.notes.trim();
  const spokenText = review.transcript.trim();
  return {
    ok: true,
    details: { attributes, notes: notes === "" ? null : notes, spokenText: spokenText === "" ? null : spokenText },
  };
}
