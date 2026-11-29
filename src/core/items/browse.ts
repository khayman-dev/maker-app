import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "photos";
/** How long photo links last. Photos are private, so links expire. */
const LINK_SECONDS = 60 * 60;

/**
 * Statuses in the active stash (requirements Section 5). Wishlist, used,
 * and removed items stay out of the grid (WISH-2, INV-2).
 */
export const activeStatuses = ["available", "allocated"] as const;

/** Short-lived links for private photo files, keyed by path. */
export async function signedUrls(supabase: SupabaseClient, paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (paths.length === 0) return urls;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS);
  if (error) throw new Error(`Could not load photos: ${error.message}`);
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}

export type ItemPhoto = {
  id: string;
  position: number;
  storagePath: string;
  thumbnailPath: string;
  url: string | null;
  thumbnailUrl: string | null;
  width: number | null;
  height: number | null;
};

export type ItemDetail = {
  id: string;
  name: string | null;
  itemTypeId: string;
  status: string;
  storageLocation: string | null;
  dateAcquired: string | null;
  dateAcquiredPrecision: string | null;
  remainingText: string | null;
  notes: string | null;
  /** Text of each spoken description, oldest first (VOICE-6). */
  spokenDescriptions: { text: string; createdAt: string }[];
  attributes: Record<string, unknown>;
  collectionTypeId: string;
  createdAt: string;
  photos: ItemPhoto[];
};

/** One item with all its photos, in order. Null if it doesn't exist or isn't the user's. */
export async function getItem(supabase: SupabaseClient, id: string): Promise<ItemDetail | null> {
  const { data, error } = await supabase
    .from("items")
    .select(
      "id, name, item_type_id, collection_type_id, status, storage_location, date_acquired, date_acquired_precision, remaining_text, notes, attributes, created_at, photos(id, storage_path, thumbnail_path, position, width, height), spoken_descriptions(text, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) {
    // A malformed id is "not found", not an error.
    if (error.code === "22P02") return null;
    throw new Error(`Could not load this item: ${error.message}`);
  }
  if (!data) return null;

  const photos = [...(data.photos ?? [])].sort((a, b) => a.position - b.position);
  const urls = await signedUrls(supabase, photos.flatMap((p) => [p.storage_path, p.thumbnail_path]));
  return {
    id: data.id,
    name: data.name,
    itemTypeId: data.item_type_id,
    status: data.status,
    storageLocation: data.storage_location,
    dateAcquired: data.date_acquired,
    dateAcquiredPrecision: data.date_acquired_precision,
    remainingText: data.remaining_text,
    notes: data.notes,
    spokenDescriptions: [...(data.spoken_descriptions ?? [])]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((d) => ({ text: d.text, createdAt: d.created_at })),
    attributes: (data.attributes ?? {}) as Record<string, unknown>,
    collectionTypeId: data.collection_type_id,
    createdAt: data.created_at,
    photos: photos.map((p) => ({
      id: p.id,
      position: p.position,
      storagePath: p.storage_path,
      thumbnailPath: p.thumbnail_path,
      url: urls.get(p.storage_path) ?? null,
      thumbnailUrl: urls.get(p.thumbnail_path) ?? null,
      width: p.width,
      height: p.height,
    })),
  };
}
