"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { CHECK_EVERY_MS, canReloadQuietly, isOutdated } from "./updateCheck";

const runningBuildId = process.env.STASH_BUILD_ID;

/**
 * Keeps the home screen app up to date. iOS keeps the app in memory for
 * days, so after an update it can mix the old screens' code with the new
 * server and draw a broken screen. When you come back to the app, this asks
 * which build is live. If it's newer, screens with nothing to lose reload
 * straight away; Add an item and Edit show a banner so you choose when.
 */
export function UpdateCheck() {
  const pathname = usePathname();
  const [outdated, setOutdated] = useState(false);
  const lastCheck = useRef(0);
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
    // Moving to a screen with nothing to lose finishes a waiting update.
    if (outdated && canReloadQuietly(pathname)) window.location.reload();
  }, [pathname, outdated]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    async function check() {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = now;
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const { buildId } = (await response.json()) as { buildId?: unknown };
        if (!isOutdated(runningBuildId, buildId)) return;
        if (canReloadQuietly(pathRef.current)) window.location.reload();
        else setOutdated(true);
      } catch {
        // Offline or a network hiccup: try again next time.
      }
    }

    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  if (!outdated) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line-soft bg-surface px-gutter py-2 text-small standalone:pt-6"
    >
      <span>A new version of the app is ready.</span>
      <Button size="small" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </div>
  );
}
