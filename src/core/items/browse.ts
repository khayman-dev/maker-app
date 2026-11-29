import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET = "photos";
/** How long photo links last. Photos are private, so links expire. */
const LINK_SECONDS = 60 * 60;

/**
 * Statuses in the active stash (requirements Section 5). Wishlist, used,
 * and removed items stay out of the grid (WISH-2, INV-2).
 */
export const activeStatuses = ["available", "allocated"] as const;

export type GridItem = {
  id: string;
  name: string | null;
  itemTypeId: string;
  status: string;
  thumbnailPath: string | null;
  thumbnailUrl: string | null;
};

type GridRow = {
  id: string;
  name: string | null;
  item_type_id: string;
  status: string;
  photos: { thumbnail_path: string; position: number }[] | null;
};

/** Pure: turns rows into grid items, using each item's first photo. */
export function toGridItems(rows: GridRow[], urls: Map<string, string>): GridItem[] {
  return rows.map((row) => {
    const first = [...(row.photos ?? [])].sort((a, b) => a.position - b.position)[0];
    const path = first?.thumbnail_path ?? null;
    return {
      id: row.id,
      name: row.name,
      itemTypeId: row.item_type_id,
      status: row.status,
      thumbnailPath: path,
      thumbnailUrl: path ? (urls.get(path) ?? null) : null,
    };
  });
}

/**
 * Items for the photo grid, newest first, with a link to each item's first
 * thumbnail (SRCH-4). Includes rough records with only a photo.
 */
export async function getGridItems(
  supabase: SupabaseClient,
  options: { itemTypeId?: string } = {},
): Promise<GridItem[]> {
  let query = supabase
    .from("items")
    .select("id, name, item_type_id, status, photos(thumbnail_path, position)")
    .in("status", [...activeStatuses])
    .order("created_at", { ascending: false });
  if (options.itemTypeId) query = query.eq("item_type_id", options.itemTypeId);

  const { data, error } = await query;
  if (error) throw new Error(`Could not load your stash: ${error.message}`);
  const rows = (data ?? []) as GridRow[];

  const paths = rows.flatMap((r) => r.photos ?? []).map((p) => p.thumbnail_path);
  return toGridItems(rows, await signedUrls(supabase, paths));
}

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
      "id, name, item_type_id, collection_type_id, status, storage_location, date_acquired, date_acquired_precision, remaining_text, notes, attributes, created_at, photos(id, storage_path, thumbnail_path, position, width, height)",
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
