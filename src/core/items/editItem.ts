import type { SupabaseClient } from "@supabase/supabase-js";
import { parseMeasurement } from "@/core/units/parse";
import { readDateAcquired, type DatePrecision } from "./dates";

/** The shared fields on the edit screen, as the user typed them. */
export type ItemForm = {
  name: string;
  storageLocation: string;
  datePrecision: DatePrecision;
  dateValue: string;
  status: string;
  remaining: string;
  notes: string;
};

/** The columns an edit changes. Only fields that changed are included. */
export type ItemUpdate = Partial<{
  name: string | null;
  storage_location: string | null;
  date_acquired: string | null;
  date_acquired_precision: DatePrecision | null;
  status: string;
  remaining_amount: number | null;
  remaining_unit: string | null;
  remaining_text: string | null;
  notes: string | null;
  attributes: Record<string, unknown>;
}>;

export type FormErrors = Partial<Record<keyof ItemForm | "form", string>>;

const blankToNull = (s: string) => (s.trim() === "" ? null : s.trim());

/**
 * Checks the edit form and builds the update (STASH-1, STASH-2).
 * Every field may be blank (rough records), but a saved item needs at least
 * one of a name, a photo, a detail, notes, or spoken description text
 * (requirements Section 6), so it never shows up empty. The status must be one the item
 * type allows. A status the screen doesn't offer, such as allocated with
 * the add-on off, is left as it is unless the user picks another.
 */
export function validateItemForm(
  form: ItemForm,
  original: ItemForm,
  context: { photoCount: number; hasDetails: boolean; statusOptions: string[]; isConsumable: boolean },
  today = new Date(),
): { ok: true; update: ItemUpdate } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {};
  const update: ItemUpdate = {};
  const changed = (key: keyof ItemForm) => form[key] !== original[key];

  const name = blankToNull(form.name);
  const hasNotes = form.notes.trim() !== "";
  if (!name && context.photoCount === 0 && !context.hasDetails && !hasNotes) {
    errors.name = "Add a name, a photo, or some details, so the item isn't empty.";
  }
  if (changed("name")) update.name = name;

  if (changed("storageLocation")) update.storage_location = blankToNull(form.storageLocation);
  if (changed("notes")) update.notes = form.notes.trim() === "" ? null : form.notes.replace(/\s+$/, "");

  if (changed("dateValue") || changed("datePrecision")) {
    const date = readDateAcquired(form.datePrecision, form.dateValue, today);
    if (!date.ok) errors.dateValue = date.error;
    else {
      update.date_acquired = date.date;
      update.date_acquired_precision = date.precision;
    }
  }

  if (changed("status")) {
    if (!context.statusOptions.includes(form.status)) errors.status = "Choose a status.";
    else update.status = form.status;
  }

  if (changed("remaining") && context.isConsumable) {
    const parsed = parseMeasurement(form.remaining);
    if (!parsed.ok) errors.remaining = parsed.error;
    else {
      update.remaining_amount = parsed.value?.amount ?? null;
      update.remaining_unit = parsed.value?.unit ?? null;
      update.remaining_text = parsed.value?.text ?? null;
    }
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, update };
}

export async function updateItem(supabase: SupabaseClient, id: string, update: ItemUpdate): Promise<void> {
  if (Object.keys(update).length === 0) return;
  const { error } = await supabase.from("items").update(update).eq("id", id);
  if (error) throw new Error(`The changes weren't saved: ${error.message}`);
}

/**
 * Deletes an item for good, with its photos (STASH-1). The screen asks
 * the user to confirm first (DATA-2). Photo rows go with the item; the
 * files are removed after.
 */
export async function deleteItem(supabase: SupabaseClient, id: string): Promise<void> {
  const { data: photos, error: photosError } = await supabase
    .from("photos")
    .select("storage_path, thumbnail_path")
    .eq("item_id", id);
  if (photosError) throw new Error(`The item wasn't deleted: ${photosError.message}`);

  const { error } = await supabase.from("items").delete().eq("id", id);
  if (error) throw new Error(`The item wasn't deleted: ${error.message}`);

  const paths = (photos ?? []).flatMap((p) => [p.storage_path, p.thumbnail_path]);
  // If this fails, the item is still gone; only unused files remain.
  if (paths.length > 0) await supabase.storage.from("photos").remove(paths);
}

/** Storage locations the user has used before, for reuse (requirements Section 6). */
export async function getStorageLocations(supabase: SupabaseClient): Promise<string[]> {
  const { data, error } = await supabase
    .from("items")
    .select("storage_location")
    .not("storage_location", "is", null)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) return [];
  const seen = new Map<string, string>();
  for (const row of data ?? []) {
    const loc = (row.storage_location as string).trim();
    const key = loc.toLowerCase();
    if (loc && !seen.has(key)) seen.set(key, loc);
  }
  return [...seen.values()];
}
