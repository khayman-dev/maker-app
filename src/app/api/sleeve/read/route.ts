import { connection } from "next/server";
import { AiServiceError, readPatternSleeve, withAiJob } from "@/core/ai";
import { maxSleevePhotos } from "@/core/ai/readPatternSleeve";
import { getAttributeDefinitions, getLists } from "@/core/attributes/load";
import { getItemTypes } from "@/core/capture/itemTypes";
import { createClient } from "@/lib/supabase/server";

// Reading whole charts can take a minute or more.
export const maxDuration = 300;

/**
 * All photos together must fit in one upload: Vercel accepts about 4.5 MB.
 * Phone photos are resized to about 1600 px first, so six fit.
 */
const maxTotalBytes = 4.4 * 1024 * 1024;

/**
 * POST photos of a pattern's sleeve and/or instructions ("photos", up to six) and get back
 * proposed pattern details, including whole charts (CAP-4). Nothing is saved
 * (CAP-6). Photos go to the AI provider once and aren't kept here.
 */
export async function POST(request: Request) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return problem(401, "signed_out", "Sign in again, then try again.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return problem(400, "bad_request", "The photos didn't arrive. Try again.");
  }
  const photos = form.getAll("photos").filter((p): p is File => p instanceof File);
  if (photos.length === 0 || photos.length > maxSleevePhotos) {
    return problem(400, "bad_request", `Send between 1 and ${maxSleevePhotos} photos of the sleeve or instructions.`);
  }
  if (photos.some((p) => p.size === 0 || (p.type !== "" && p.type !== "image/jpeg"))) {
    return problem(400, "bad_request", "Those photos can't be read. Take them again.");
  }
  if (photos.reduce((sum, p) => sum + p.size, 0) > maxTotalBytes) {
    return problem(400, "bad_request", "Those photos are too large together. Try fewer pages.");
  }

  const pattern = (await getItemTypes(supabase)).find((t) => t.key === "pattern");
  if (!pattern) return problem(400, "bad_request", "Patterns aren't set up.");
  const definitions = await getAttributeDefinitions(supabase, pattern.id);
  const listKeys = new Set(definitions.flatMap((d) => (d.listKey ? [d.listKey] : [])));
  for (const d of definitions) {
    if (typeof d.config.measurement_type_list === "string") listKeys.add(d.config.measurement_type_list);
  }
  const lists = await getLists(supabase, [...listKeys], pattern.collectionTypeId);

  try {
    const started = Date.now();
    const bytes = await Promise.all(photos.map(async (p) => new Uint8Array(await p.arrayBuffer())));
    const proposal = await withAiJob(supabase, "sleeve", () => readPatternSleeve({ photos: bytes, definitions, lists }));
    return Response.json(
      { proposal, definitions, lists, seconds: Math.round((Date.now() - started) / 1000) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AiServiceError) {
      console.error("Sleeve read failed:", error.kind, error.message, error.cause);
      switch (error.kind) {
        case "unreadable":
          return problem(422, "unreadable", "The sleeve couldn't be read. Try clearer photos, or type the details.");
        case "not_configured":
          return problem(503, "not_configured", "Photo reading isn't set up on this server yet.");
        case "limit":
          return problem(429, "limit", error.message);
        default:
          return problem(503, "unavailable", "The service is busy or unreachable. Try again in a moment.");
      }
    }
    console.error("Sleeve read failed:", error);
    return problem(500, "unavailable", "Something went wrong. Try again.");
  }
}

function problem(status: number, kind: string, message: string) {
  return Response.json({ error: { kind, message } }, { status, headers: { "Cache-Control": "no-store" } });
}
