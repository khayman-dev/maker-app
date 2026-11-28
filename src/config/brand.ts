/**
 * Product name and tagline. The only place the name appears.
 * See docs/decisions/0001-naming-and-code-name.md.
 *
 * The name is a neutral placeholder until the product name is chosen.
 * Internal identifiers use the code name `stash`, not these values.
 */
export const brand = {
  /** Full name shown in page titles, the PWA manifest, and emails. */
  displayName: "Maker app",
  /** Name under the home screen icon. Keep it to about 12 characters. */
  shortName: "Maker app",
  tagline: "Inventory and matching app for makers",
} as const;

export type Brand = typeof brand;
