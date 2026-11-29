/**
 * The AI service layer (architecture Section 6, ARCH-6). Screens and server
 * routes call these functions and never a provider directly. Server only:
 * the API keys never reach the browser.
 *
 * Every result is a proposal for the review screen. Nothing is saved here
 * (CAP-6, VOICE-3). Only item audio and transcripts are sent, never people or
 * body measurements (DATA-3).
 */
import { jsonFromClaude } from "./claude";
import { transcribeWithOpenAI } from "./openai";
import { extractAttributesWith, type AttributeProposal, type ExtractInput } from "./extractAttributes";
import { readPatternSleeveWith, type SleeveInput, type SleeveProposal } from "./readPatternSleeve";

export { AiServiceError, type AiErrorKind } from "./errors";
export {
  getAiJob,
  saveAiJobFailure,
  saveAiJobResult,
  startAiJob,
  withAiJob,
  type AiJobFailure,
  type AiJobKind,
  type AiJobState,
} from "./usage";
export type { AttributeProposal, ExtractInput, ProposedValue } from "./extractAttributes";
export type { BodyMeasurementEntry, SleeveCharts, SleeveInput, SleeveProposal, YardageEntry } from "./readPatternSleeve";

/** Turns a spoken description into text (VOICE-2). */
export function transcribe(audio: File): Promise<string> {
  return transcribeWithOpenAI(audio);
}

/** Proposes attribute values and notes from a transcript (VOICE-2, VOICE-4, VOICE-5). */
export function extractAttributes(input: ExtractInput): Promise<AttributeProposal> {
  return extractAttributesWith(jsonFromClaude, input);
}

/** Proposes a pattern's details, including whole charts, from photos of its sleeve (CAP-4). */
export function readPatternSleeve(input: SleeveInput): Promise<SleeveProposal> {
  return readPatternSleeveWith(jsonFromClaude, input);
}
