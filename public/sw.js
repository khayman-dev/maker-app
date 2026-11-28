/*
 * Service worker: caches the app's screens so the home screen app opens
 * with no connection (architecture Section 7). Offline data comes in M6.
 *
 * Cache names use the code name `stash` and must never change prefix,
 * or the offline copy on every phone would be lost (decision 0001).
 * Bump the version to clear old copies after a change to this file.
 */
const VERSION = "v2";
const PAGES_CACHE = `stash-pages-${VERSION}`;
const STATIC_CACHE = `stash-static-${VERSION}`;
const CURRENT = [PAGES_CACHE, STATIC_CACHE];

// Saved on install so the app can open offline even before any visit.
// "/" needs sign-in, so it is saved on the first signed-in visit instead.
const START_PAGES = ["/sign-in"];
const START_FILES = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES_CACHE);
      await pages.addAll(START_PAGES);
      const files = await caches.open(STATIC_CACHE);
      await files.addAll(START_FILES);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("stash-") && !CURRENT.includes(name))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Signing out: forget saved screens, which may show signed-in details.
  if (request.method === "POST" && url.pathname === "/auth/sign-out") {
    event.waitUntil(caches.delete(PAGES_CACHE));
    return;
  }
  if (request.method !== "GET") return;

  // Leave other sites (such as Supabase) and server routes to the network.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  // Built files have a content hash in their name, so a saved copy never goes stale.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Screens: always try for the latest, use the saved copy when offline.
  const isScreen = request.mode === "navigate" || request.headers.get("RSC") === "1";
  if (isScreen) {
    event.respondWith(networkFirst(request, PAGES_CACHE));
  }
});

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    // Never save a redirect (such as to sign-in) as the copy of a screen.
    if (response.ok && !response.redirected) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    // Offline and this screen was never opened: show the start screen,
    // or the sign-in screen if the start screen was never saved.
    if (request.mode === "navigate") {
      const fallback = (await caches.match("/")) ?? (await caches.match("/sign-in"));
      if (fallback) return fallback;
    }
    throw error;
  }
}
