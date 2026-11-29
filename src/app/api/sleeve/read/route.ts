import { after, connection } from "next/server";
import { AiServiceError, getAiJob, readPatternSleeve, saveAiJobFailure, saveAiJobResult, startAiJob, withAiJob } from "@/core/ai";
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
 * POST photos of a pattern's sleeve and/or instructions ("photos", up to six)
 * to start a read. The answer comes back at once with a job id, and the read
 * goes on here even if the phone sleeps or loses its connection. The screen
 * asks GET ?job=<id> until the proposal is ready. Nothing is saved to the
 * pattern (CAP-6). Photos go to the AI provider once and aren't kept here.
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

  const bytes = await Promise.all(photos.map(async (p) => new Uint8Array(await p.arrayBuffer())));

  let jobId: string | null;
  try {
    jobId = await startAiJob(supabase, "sleeve");
  } catch (error) {
    return failed(error);
  }

  // If the job couldn't be recorded, read while the screen waits, as before.
  if (!jobId) {
    try {
      const started = Date.now();
      const proposal = await withAiJob(supabase, "sleeve", () => readPatternSleeve({ photos: bytes, definitions, lists }));
      return Response.json({ proposal, definitions, lists, seconds: Math.round((Date.now() - started) / 1000) }, noStore);
    } catch (error) {
      return failed(error);
    }
  }

  // Answer now, then read. The read and its result belong to the job, so a
  // phone that sleeps or drops its connection can pick the result up later.
  const job = jobId;
  after(async () => {
    const started = Date.now();
    try {
      const proposal = await readPatternSleeve({ photos: bytes, definitions, lists });
      await saveAiJobResult(supabase, job, { proposal, definitions, lists, seconds: Math.round((Date.now() - started) / 1000) });
    } catch (error) {
      console.error("Sleeve read failed:", error);
      await saveAiJobFailure(supabase, job, failureOf(error));
    }
  });
  return Response.json({ job }, { status: 202, ...noStore });
}

/** Where a started read is: running, done with the proposal, or failed with a reason to show. */
export async function GET(request: Request) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return problem(401, "signed_out", "Sign in again, then try again.");
  const id = new URL(request.url).searchParams.get("job");
  if (!id) return problem(400, "bad_request", "No read was named.");

  const state = await getAiJob(supabase, id);
  switch (state.status) {
    case "done":
      return Response.json(state.result, noStore);
    case "running":
      return Response.json({ status: "running" }, { status: 202, ...noStore });
    case "failed":
      return problem(statusFor(state.failure.kind), state.failure.kind, state.failure.message);
    default:
      return problem(404, "missing", "That read can't be found. Try reading again.");
  }
}

const noStore = { headers: { "Cache-Control": "no-store" } };

/** A failure in words for the screen, by kind. */
function failureOf(error: unknown): { kind: string; message: string } {
  if (error instanceof AiServiceError) {
    switch (error.kind) {
      case "unreadable":
        return { kind: "unreadable", message: "The pattern couldn't be read. Try clearer photos, or type the details." };
      case "not_configured":
        return { kind: "not_configured", message: "Photo reading isn't set up on this server yet." };
      case "limit":
        return { kind: "limit", message: error.message };
      default:
        return { kind: "unavailable", message: "The service is busy or unreachable. Try again in a moment." };
    }
  }
  return { kind: "unavailable", message: "Something went wrong. Try again." };
}

function statusFor(kind: string): number {
  return kind === "unreadable" ? 422 : kind === "limit" ? 429 : kind === "not_configured" ? 503 : 503;
}

function failed(error: unknown) {
  if (!(error instanceof AiServiceError)) console.error("Sleeve read failed:", error);
  const f = failureOf(error);
  return problem(statusFor(f.kind), f.kind, f.message);
}

function problem(status: number, kind: string, message: string) {
  return Response.json({ error: { kind, message } }, { status, headers: { "Cache-Control": "no-store" } });
}
