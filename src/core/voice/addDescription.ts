import type { SupabaseClient } from "@supabase/supabase-js";
import type { Attributes } from "@/core/attributes/values";
import type { ReviewedDetails } from "./review";

/**
 * Adds reviewed details from a spoken description to an item that's already
 * saved, such as a photo saved while its recording couldn't be processed
 * (VOICE-8). Nothing is saved until the user has reviewed the details
 * (VOICE-3).
 */

/**
 * The item's details with the description's added. A detail the description
 * gives replaces the same detail on the item, since the user just reviewed
 * it. Other details stay. New notes go after any notes already there.
 */
export function mergeDescription(
  current: { attributes: Attributes; notes: string | null },
  details: ReviewedDetails,
): { attributes: Attributes; notes: string | null } {
  const notes = [current.notes?.trim(), details.notes?.trim()].filter((n): n is string => !!n).join("\n\n");
  return { attributes: { ...current.attributes, ...details.attributes }, notes: notes === "" ? null : notes };
}

/**
 * Saves the description's text, then the merged details. If the details
 * don't save, the text is removed again, so trying again doesn't add it twice.
 */
export async function addDescriptionToItem(
  supabase: SupabaseClient,
  itemId: string,
  current: { attributes: Attributes; notes: string | null },
  details: ReviewedDetails,
): Promise<void> {
  const textId = details.spokenText ? crypto.randomUUID() : null;
  if (textId) {
    const { error } = await supabase
      .from("spoken_descriptions")
      .insert({ id: textId, item_id: itemId, text: details.spokenText });
    if (error) throw new Error(`The description wasn't saved: ${error.message}`);
  }

  const merged = mergeDescription(current, details);
  const { error } = await supabase.from("items").update(merged).eq("id", itemId);
  if (error) {
    if (textId) await supabase.from("spoken_descriptions").delete().eq("id", textId);
    throw new Error(`The details weren't saved: ${error.message}`);
  }
}
