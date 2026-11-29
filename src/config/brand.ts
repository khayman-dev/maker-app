/**
 * Product name and tagline. The only place the name appears.
 * See docs/decisions/0001-naming-and-code-name.md.
 *
 * The product name, OnHand, was chosen on 2026-11-29 (decision 0017).
 * Internal identifiers use the code name `stash`, not these values.
 */
export const brand = {
  /** Full name shown in page titles, the PWA manifest, and emails. */
  displayName: "OnHand",
  /** Name under the home screen icon. Keep it to about 12 characters. */
  shortName: "OnHand",
  /** Shown under the name on the home and sign-in screens. */
  tagline: "Know what you have. Make what you love.",
  /** The longer description, for the install settings, page descriptions, and the README. */
  description:
    "AI-powered inventory and matching app for makers: photo and voice capture, with rule-based matching and offline search on the way",
} as const;

export type Brand = typeof brand;
