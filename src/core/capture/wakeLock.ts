/**
 * Asks the phone to keep the screen on while something long runs, such as a
 * pattern read. Where the browser can't, nothing happens: the read still
 * finishes on the server and is picked up when the phone wakes.
 */
export async function keepScreenOn(): Promise<() => void> {
  type Lock = { release: () => Promise<void> };
  const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<Lock> } };
  try {
    const lock = await nav.wakeLock?.request("screen");
    return () => void lock?.release().catch(() => {});
  } catch {
    return () => {};
  }
}
