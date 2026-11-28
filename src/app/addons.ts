import type { SupabaseClient } from "@supabase/supabase-js";
import { getEnabledAddonKeys } from "@/core/addons/enabled";
import { createRegistry, type Addon, type Registry } from "@/core/extensions/registry";
import { projectsAddon } from "@/modules/projects";

/**
 * The app shell's list of add-ons. This is the one place that loads add-on
 * code (architecture Section 4, decision 0008).
 */
const addons: readonly Addon[] = [projectsAddon];

/** A registry with only the add-ons in `enabledKeys` registered. */
export function buildRegistry(enabledKeys: ReadonlySet<string>): Registry {
  const registry = createRegistry();
  for (const addon of addons) {
    if (enabledKeys.has(addon.key)) registry.register(addon);
  }
  return registry;
}

/** The registry for the signed-in account, from its `account_addons` rows. */
export async function loadRegistry(supabase: SupabaseClient): Promise<Registry> {
  return buildRegistry(await getEnabledAddonKeys(supabase));
}
