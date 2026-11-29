import type { SupabaseClient } from "@supabase/supabase-js";
import type { Attributes } from "@/core/attributes/values";
import type { PreparedPhoto } from "./preparePhoto";

/** An item type the user can pick when capturing. */
export type ItemTypeOption = {
  id: string;
  key: string;
  label: string;
  collectionTypeId: string;
};

/** Where an item's photo files live in the private photos bucket. */
export function photoPaths(userId: string, itemId: string, photoId: string) {
  const folder = `${userId}/${itemId}`;
  return { photo: `${folder}/${photoId}.jpg`, thumbnail: `${folder}/${photoId}-thumb.jpg` };
}

const BUCKET = "photos";

/**
 * Saves a rough record: an item with only an item type and its photos, in
 * the order given, such as a sleeve's front then back (CAP-1 to CAP-3,
 * STASH-2). Status starts as available.
 *
 * Details reviewed from a spoken description, if any, are saved with it,
 * with the description's text (VOICE-3, VOICE-6). With details, photos are
 * optional (VOICE-1).
 *
 * Uploads the files first, then adds the item and photo rows. If any step
 * fails, it removes what was already saved, so no half-saved item is left.
 */
export async function saveRoughRecord(
  supabase: SupabaseClient,
  itemType: ItemTypeOption,
  photos: readonly PreparedPhoto[],
  details?: { attributes: Attributes; notes: string | null; spokenText?: string | null },
): Promise<{ itemId: string }> {
  if (photos.length === 0 && !details) throw new Error("Add a photo first.");

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) throw new Error("You're signed out. Sign in again, then retry.");

  const itemId = crypto.randomUUID();
  const storage = supabase.storage.from(BUCKET);
  const uploaded: string[] = [];
  let itemSaved = false;

  try {
    const rows = [];
    for (const [position, photo] of photos.entries()) {
      const photoId = crypto.randomUUID();
      const paths = photoPaths(userId, itemId, photoId);
      for (const [path, blob] of [
        [paths.photo, photo.photo],
        [paths.thumbnail, photo.thumbnail],
      ] as const) {
        const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", upsert: false });
        if (error) throw new Error(`A photo didn't upload: ${error.message}`);
        uploaded.push(path);
      }
      rows.push({
        id: photoId,
        item_id: itemId,
        storage_path: paths.photo,
        thumbnail_path: paths.thumbnail,
        position,
        width: photo.width,
        height: photo.height,
      });
    }

    const { error: itemError } = await supabase.from("items").insert({
      id: itemId,
      collection_type_id: itemType.collectionTypeId,
      item_type_id: itemType.id,
      ...(details && { attributes: details.attributes, notes: details.notes }),
    });
    if (itemError) throw new Error(`The item wasn't saved: ${itemError.message}`);
    itemSaved = true;

    if (rows.length > 0) {
      const { error: photoError } = await supabase.from("photos").insert(rows);
      if (photoError) throw new Error(`The photos weren't saved: ${photoError.message}`);
    }

    // The text of a spoken description is kept with the item. The audio
    // itself is never stored (VOICE-6).
    const spokenText = details?.spokenText?.trim();
    if (spokenText) {
      const { error: textError } = await supabase.from("spoken_descriptions").insert({ item_id: itemId, text: spokenText });
      if (textError) throw new Error(`The description wasn't saved: ${textError.message}`);
    }

    return { itemId };
  } catch (error) {
    // Undo what was saved. Errors here are ignored so the first error shows.
    if (itemSaved) await supabase.from("items").delete().eq("id", itemId);
    if (uploaded.length > 0) await storage.remove(uploaded);
    throw error;
  }
}
