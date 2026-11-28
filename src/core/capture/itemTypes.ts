import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemTypeOption } from "./saveRoughRecord";

/** An item type with the settings screens need (ARCH-2). */
export type ItemType = ItemTypeOption & {
  /** Statuses this type may use. Patterns have no "used" (INV-5). */
  allowedStatuses: string[];
  /** Consumables can be used up, so they have a remaining amount (INV-4). */
  isConsumable: boolean;
};

/** Item types in their set order (ARCH-2). */
export async function getItemTypes(supabase: SupabaseClient): Promise<ItemType[]> {
  const { data, error } = await supabase
    .from("item_types")
    .select("id, key, label, collection_type_id, allowed_statuses, is_consumable, sort_order")
    .order("sort_order");
  if (error) throw new Error(`Could not load item types: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    key: row.key,
    label: row.label,
    collectionTypeId: row.collection_type_id,
    allowedStatuses: row.allowed_statuses ?? [],
    isConsumable: row.is_consumable,
  }));
}
