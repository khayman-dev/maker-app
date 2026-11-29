import { connection } from "next/server";

/**
 * Which build of the app is live. The home screen app asks when you
 * return to it, and reloads if it's running an older build (UpdateCheck).
 */
export async function GET() {
  await connection();
  return Response.json(
    { buildId: process.env.STASH_BUILD_ID ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
