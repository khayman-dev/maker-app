import type { NextConfig } from "next";

/**
 * Names this build. The app compares the copy running on the phone with
 * the one on the server, and reloads when they differ (UpdateCheck).
 * Vercel sets VERCEL_DEPLOYMENT_ID; a local build uses the time instead.
 */
const buildId = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? `local-${Date.now()}`;

const nextConfig: NextConfig = {
  env: { STASH_BUILD_ID: buildId },
  cacheComponents: true,
  partialPrefetching: true,
  // The service worker must never be cached, so phones always get the latest copy.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
