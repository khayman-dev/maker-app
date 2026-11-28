/**
 * Inventory statuses the core knows (INV-1, INV-5). Add-ons can add more
 * through the extension registry, such as allocated from the Projects and
 * Matching add-on (INV-6).
 *
 * The database also allows `allocated` in `items.status`, but only add-on
 * code sets it (architecture Section 3).
 */
export const coreStatuses = [
  { value: "wishlist", label: "Wishlist" },
  { value: "available", label: "Available" },
  { value: "used", label: "Used" },
  { value: "removed", label: "Removed" },
] as const;

export type CoreStatus = (typeof coreStatuses)[number]["value"];

/** New items start as available (requirements Section 6). */
export const defaultStatus: CoreStatus = "available";
