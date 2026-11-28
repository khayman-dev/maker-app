import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Reads which add-ons the signed-in account has on, from `account_addons`
 * (MOD-1). Row-level security returns only the account's own rows. No row,
 * or no signed-in user, means off.
 *
 * Every add-on server route checks its flag with `isAddonEnabled`, so a
 * hidden screen can't be reached by URL (architecture Section 4).
 */
export async function getEnabledAddonKeys(supabase: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("account_addons")
    .select("addon_key")
    .eq("enabled", true);

  if (error) throw new Error(`Could not read add-on settings: ${error.message}`);
  return new Set((data ?? []).map((row: { addon_key: string }) => row.addon_key));
}

export async function isAddonEnabled(supabase: SupabaseClient, key: string): Promise<boolean> {
  return (await getEnabledAddonKeys(supabase)).has(key);
}
