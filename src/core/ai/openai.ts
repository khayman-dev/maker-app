import OpenAI from "openai";
import { aiModels } from "./models";
import { AiServiceError, assertServer, requireKey } from "./errors";

/**
 * OpenAI adapter: speech to text (decision 0002). Only this file knows
 * OpenAI is used. Swapping the provider means replacing this file.
 */

let client: OpenAI | undefined;
function getClient(): OpenAI {
  assertServer();
  client ??= new OpenAI({ apiKey: requireKey("OPENAI_API_KEY") });
  return client;
}

/** Turns a recording into text. The audio is sent once and not kept by the app. */
export async function transcribeWithOpenAI(audio: File): Promise<string> {
  try {
    const result = await getClient().audio.transcriptions.create({
      file: audio,
      model: aiModels.transcription,
    });
    return result.text.trim();
  } catch (error) {
    throw toAiError(error);
  }
}

function toAiError(error: unknown): AiServiceError {
  if (error instanceof AiServiceError) return error;
  if (error instanceof OpenAI.AuthenticationError || error instanceof OpenAI.PermissionDeniedError) {
    return new AiServiceError("not_configured", "The speech service rejected the API key.", { cause: error });
  }
  if (error instanceof OpenAI.BadRequestError || error instanceof OpenAI.UnprocessableEntityError) {
    return new AiServiceError("unreadable", "The recording couldn't be turned into text.", { cause: error });
  }
  return new AiServiceError("unavailable", "The speech service couldn't be reached.", { cause: error });
}
