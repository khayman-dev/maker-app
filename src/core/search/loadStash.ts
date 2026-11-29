import type { SupabaseClient } from "@supabase/supabase-js";
import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import { editableDefinitions } from "@/core/attributes/values";
import type { ItemType } from "@/core/capture/itemTypes";
import { signedUrls } from "@/core/items/browse";
import type { SearchContext, SearchItem } from "./search";

type Row = {
  id: string;
  name: string | null;
  item_type_id: string;
  status: string;
  storage_location: string | null;
  date_acquired: string | null;
  date_acquired_precision: string | null;
  notes: string | null;
  attributes: Record<string, unknown> | null;
  created_at: string;
  photos: { thumbnail_path: string; position: number }[] | null;
  spoken_descriptions: { text: string }[] | null;
};

/**
 * The user's whole stash for search, newest first, with each item's first
 * thumbnail, plus what search needs to read attributes (SRCH-1 to SRCH-5).
 * `showStatus` maps a saved status to the one shown (MOD-5).
 */
export async function loadStash(
  supabase: SupabaseClient,
  itemTypes: ItemType[],
  showStatus: (status: string) => string,
): Promise<{ items: SearchItem[]; context: SearchContext; locations: string[] }> {
  const [itemsResult, defsResult] = await Promise.all([
    supabase
      .from("items")
      .select(
        "id, name, item_type_id, status, storage_location, date_acquired, date_acquired_precision, notes, attributes, created_at, photos(thumbnail_path, position), spoken_descriptions(text)",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("attribute_definitions")
      .select("item_type_id, key, label, data_type, is_multi_value, list_key, allowed_units, config, sort_order")
      .order("sort_order"),
  ]);
  if (itemsResult.error) throw new Error(`Could not load your stash: ${itemsResult.error.message}`);
  if (defsResult.error) throw new Error(`Could not load attributes: ${defsResult.error.message}`);

  const definitions: Record<string, AttributeDefinition[]> = {};
  for (const row of defsResult.data ?? []) {
    (definitions[row.item_type_id] ??= []).push({
      key: row.key,
      label: row.label,
      dataType: row.data_type,
      isMultiValue: row.is_multi_value,
      listKey: row.list_key,
      allowedUnits: row.allowed_units,
      config: row.config ?? {},
    });
  }
  for (const key of Object.keys(definitions)) definitions[key] = editableDefinitions(definitions[key]);

  const listKeys = [...new Set(Object.values(definitions).flat().flatMap((d) => (d.listKey ? [d.listKey] : [])))];
  const lists: Lists = Object.fromEntries(listKeys.map((k) => [k, []]));
  if (listKeys.length > 0) {
    const { data, error } = await supabase
      .from("list_values")
      .select("id, list_key, value, label, sort_order, user_id")
      .in("list_key", listKeys)
      .order("sort_order")
      .order("label");
    if (error) throw new Error(`Could not load lists: ${error.message}`);
    for (const row of data ?? []) {
      lists[row.list_key].push({ id: row.id, listKey: row.list_key, value: row.value, label: row.label, isOwn: row.user_id !== null });
    }
    for (const key of listKeys) lists[key].sort((a, b) => Number(a.isOwn) - Number(b.isOwn));
  }

  const rows = (itemsResult.data ?? []) as Row[];
  const firstThumb = (r: Row) => [...(r.photos ?? [])].sort((a, b) => a.position - b.position)[0]?.thumbnail_path ?? null;
  const urls = await signedUrls(supabase, rows.map(firstThumb).filter((p): p is string => p !== null));

  const items: SearchItem[] = rows.map((r) => {
    const thumb = firstThumb(r);
    return {
      id: r.id,
      name: r.name,
      itemTypeId: r.item_type_id,
      status: showStatus(r.status),
      storageLocation: r.storage_location,
      dateAcquired: r.date_acquired,
      dateAcquiredPrecision: r.date_acquired_precision,
      notes: r.notes,
      spokenTexts: (r.spoken_descriptions ?? []).map((d) => d.text),
      attributes: r.attributes ?? {},
      createdAt: r.created_at,
      thumbnailUrl: thumb ? (urls.get(thumb) ?? null) : null,
    };
  });

  const seen = new Map<string, string>();
  for (const r of rows) {
    const loc = r.storage_location?.trim();
    if (loc && !seen.has(loc.toLowerCase())) seen.set(loc.toLowerCase(), loc);
  }
  const locations = [...seen.values()].sort((a, b) => a.localeCompare(b));

  return {
    items,
    context: { typeLabels: Object.fromEntries(itemTypes.map((t) => [t.id, t.label])), definitions, lists },
    locations,
  };
}
