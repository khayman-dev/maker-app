import Anthropic from "@anthropic-ai/sdk";
import { aiModels, extractionEffort, sleeveEffort } from "./models";
import { AiServiceError, assertServer, requireKey } from "./errors";

/**
 * Claude adapter: reads text (and, from M3, photos) into structured data.
 * Only this file knows Claude is used.
 */

let client: Anthropic | undefined;
function getClient(): Anthropic {
  assertServer();
  client ??= new Anthropic({ apiKey: requireKey("ANTHROPIC_API_KEY") });
  return client;
}

export type JsonRequest = {
  /** Instructions that stay the same between calls. */
  system: string;
  /** The text to read, such as a transcript. */
  input: string;
  /** The JSON schema the answer must follow. */
  schema: Record<string, unknown>;
  /** Photos to read, such as a pattern sleeve's front and back, as JPEG bytes. */
  images?: Uint8Array[];
  /** "sleeve" thinks harder and allows a longer answer, for whole charts. */
  kind?: "text" | "sleeve";
};

/** Asks Claude for an answer that follows the schema, and returns it parsed. */
export async function jsonFromClaude(request: JsonRequest): Promise<unknown> {
  const sleeve = request.kind === "sleeve";
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...(request.images ?? []).map(
      (bytes): Anthropic.Beta.BetaImageBlockParam => ({
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(bytes).toString("base64") },
      }),
    ),
    { type: "text", text: request.input },
  ];
  let response: Anthropic.Beta.BetaMessage;
  try {
    // Streamed, so a long answer such as a whole chart doesn't hit a time limit.
    response = await getClient()
      .beta.messages.stream({
        model: aiModels.extraction,
        max_tokens: sleeve ? 64000 : 16000,
        // If the model declines, the API retries on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: {
          effort: sleeve ? sleeveEffort : extractionEffort,
          format: { type: "json_schema", schema: request.schema },
        },
        system: request.system,
        messages: [{ role: "user", content }],
      })
      .finalMessage();
  } catch (error) {
    throw toAiError(error);
  }

  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    throw new AiServiceError("unreadable", `The description couldn't be read (${response.stop_reason}).`);
  }
  const text = response.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")?.text;
  if (!text) throw new AiServiceError("unreadable", "The description couldn't be read (no answer).");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new AiServiceError("unreadable", "The description couldn't be read (bad answer).", { cause: error });
  }
}

function toAiError(error: unknown): AiServiceError {
  if (error instanceof AiServiceError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AiServiceError("not_configured", "The reading service rejected the API key.", { cause: error });
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new AiServiceError("unreadable", "The reading service couldn't use this input.", { cause: error });
  }
  return new AiServiceError("unavailable", "The reading service couldn't be reached.", { cause: error });
}
