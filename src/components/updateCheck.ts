/**
 * Rules for when the app updates itself (UpdateCheck). Plain TypeScript,
 * so they can be tested without a browser.
 */

/** How often to ask the server, at most, so quick app switches cost nothing. */
export const CHECK_EVERY_MS = 60_000;

/** True when the server is running a different build from the one on the phone. */
export function isOutdated(runningBuildId: string | undefined, liveBuildId: unknown): boolean {
  if (!runningBuildId || typeof liveBuildId !== "string" || liveBuildId === "") return false;
  return runningBuildId !== liveBuildId;
}

/**
 * Screens with nothing typed or chosen that could be lost, so the app can
 * reload them straight away. Add an item and Edit hold photos and typed
 * values, so they show a "Reload" banner instead.
 */
export function canReloadQuietly(pathname: string): boolean {
  if (pathname === "/" || pathname === "/sign-in" || pathname === "/items") return true;
  // An item's own page, but not its edit screen.
  return /^\/items\/[^/]+$/.test(pathname);
}
