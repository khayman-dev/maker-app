import { connection } from "next/server";
import { AiServiceError, extractAttributes, transcribe, withAiJob } from "@/core/ai";
import { getAttributeDefinitions, getLists } from "@/core/attributes/load";
import { editableDefinitions } from "@/core/attributes/values";
import { getItemTypes } from "@/core/capture/itemTypes";
import { describeItem, DescribeRequestError } from "@/core/voice/describe";
import { createClient } from "@/lib/supabase/server";

// Speech to text and reading can take a while for a long description.
export const maxDuration = 60;

/**
 * POST a spoken description: form fields "itemTypeId", and "audio" (a new
 * recording) or "transcript" (text from an earlier one). Returns the text
 * and proposed values for review. Nothing is saved (CAP-6, VOICE-3).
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
    return problem(400, "bad_request", "The recording didn't arrive. Try again.");
  }
  const audio = form.get("audio");
  const transcript = form.get("transcript");

  try {
    const result = await describeItem(
      {
        transcribe,
        extractAttributes,
        recordUse: (kind, call) => withAiJob(supabase, kind, call),
        loadItemType: async (itemTypeId) => {
          const type = (await getItemTypes(supabase)).find((t) => t.id === itemTypeId);
          if (!type) return null;
          const definitions = editableDefinitions(await getAttributeDefinitions(supabase, type.id));
          const listKeys = [...new Set(definitions.flatMap((d) => (d.listKey ? [d.listKey] : [])))];
          return { label: type.label, definitions, lists: await getLists(supabase, listKeys, type.collectionTypeId) };
        },
      },
      {
        itemTypeId: String(form.get("itemTypeId") ?? ""),
        audio: audio instanceof File ? audio : null,
        transcript: typeof transcript === "string" ? transcript : null,
      },
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DescribeRequestError) return problem(400, "bad_request", error.message);
    if (error instanceof AiServiceError) {
      console.error("Voice description failed:", error.kind, error.message, error.cause);
      switch (error.kind) {
        case "unreadable":
          return problem(422, "unreadable", "The recording couldn't be understood. Try again, or record it again.");
        case "not_configured":
          return problem(503, "not_configured", "Voice entry isn't set up on this server yet.");
        case "limit":
          return problem(429, "limit", error.message);
        default:
          return problem(503, "unavailable", "The service is busy or unreachable. Try again in a moment.");
      }
    }
    console.error("Voice description failed:", error);
    return problem(500, "unavailable", "Something went wrong. Try again.");
  }
}

function problem(status: number, kind: string, message: string) {
  return Response.json({ error: { kind, message } }, { status, headers: { "Cache-Control": "no-store" } });
}
