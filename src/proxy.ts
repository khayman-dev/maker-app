import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip built files, icons, the manifest, and the service worker, which
  // must load for signed-out visitors and offline.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-icon.png|icons/|manifest.webmanifest|sw.js).*)",
  ],
};
