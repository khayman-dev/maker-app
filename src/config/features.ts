/**
 * Switches for features that are built but not finished, so they can be
 * tested on a preview before they reach the live app. Each one is a setting
 * listed in .env.example (OSS-2). Next.js only puts NEXT_PUBLIC_ values into
 * browser code when they are read by their full name, so each is read directly.
 */
export const features = {
  /** Voice entry on Add an item (M2). On when the setting is "on". */
  voiceEntry: process.env.NEXT_PUBLIC_STASH_VOICE_ENTRY === "on",
} as const;
