import type { Addon } from "@/core/extensions/registry";
import { projectsConfig } from "./config";

/**
 * Projects and Matching add-on: projects, people, measurements, size
 * suggestions, and matching (requirements Section 7B).
 *
 * Add-on code may use core code. It connects to core screens only through
 * the extension registry. Features arrive in M4 (people and sizes) and M5
 * (projects, matching, and the allocated status).
 */
export const projectsAddon: Addon = {
  key: projectsConfig.key,
  displayName: projectsConfig.displayName,
  register() {
    // Nothing yet. M4 and M5 add navigation, statuses, panels, and actions.
  },
};
