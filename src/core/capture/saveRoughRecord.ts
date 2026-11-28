import type { SupabaseClient } from "@supabase/supabase-js";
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
 * Saves a rough record: an item with only an item type and one photo
 * (CAP-1, CAP-2, STASH-2). Status starts as available.
 *
 * Uploads the files first, then adds the item and photo rows. If any step
 * fails, it removes what was already saved, so no half-saved item is left.
 */
export async function saveRoughRecord(
  supabase: SupabaseClient,
  itemType: ItemTypeOption,
  photo: PreparedPhoto,
): Promise<{ itemId: string }> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) throw new Error("You're signed out. Sign in again, then retry.");

  const itemId = crypto.randomUUID();
  const photoId = crypto.randomUUID();
  const paths = photoPaths(userId, itemId, photoId);
  const storage = supabase.storage.from(BUCKET);
  const uploaded: string[] = [];
  let itemSaved = false;

  try {
    for (const [path, blob] of [
      [paths.photo, photo.photo],
      [paths.thumbnail, photo.thumbnail],
    ] as const) {
      const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (error) throw new Error(`The photo didn't upload: ${error.message}`);
      uploaded.push(path);
    }

    const { error: itemError } = await supabase.from("items").insert({
      id: itemId,
      collection_type_id: itemType.collectionTypeId,
      item_type_id: itemType.id,
    });
    if (itemError) throw new Error(`The item wasn't saved: ${itemError.message}`);
    itemSaved = true;

    const { error: photoError } = await supabase.from("photos").insert({
      id: photoId,
      item_id: itemId,
      storage_path: paths.photo,
      thumbnail_path: paths.thumbnail,
      position: 0,
      width: photo.width,
      height: photo.height,
    });
    if (photoError) throw new Error(`The photo wasn't saved: ${photoError.message}`);

    return { itemId };
  } catch (error) {
    // Undo what was saved. Errors here are ignored so the first error shows.
    if (itemSaved) await supabase.from("items").delete().eq("id", itemId);
    if (uploaded.length > 0) await storage.remove(uploaded);
    throw error;
  }
}
