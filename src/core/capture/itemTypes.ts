import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemTypeOption } from "./saveRoughRecord";

/** Item types to offer when capturing, in their set order (ARCH-2). */
export async function getItemTypes(supabase: SupabaseClient): Promise<ItemTypeOption[]> {
  const { data, error } = await supabase
    .from("item_types")
    .select("id, key, label, collection_type_id, sort_order")
    .order("sort_order");
  if (error) throw new Error(`Could not load item types: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    key: row.key,
    label: row.label,
    collectionTypeId: row.collection_type_id,
  }));
}
