import type { AttributeDefinition, Lists } from "@/core/attributes/types";
import type { AttributeProposal, ExtractInput } from "@/core/ai";

/**
 * Turns a spoken description into text and proposed attribute values, for
 * the review screen (VOICE-2, VOICE-4, VOICE-5). Runs on the server, from the
 * /api/voice/describe route. Nothing is saved here (CAP-6, VOICE-3).
 *
 * The AI functions and data loading are passed in, so this can be tested
 * without a network or a database.
 */

/** The server accepts recordings up to this size. A 3-minute iPhone recording is about 1.5 MB. */
export const maxAudioBytes = 4 * 1024 * 1024;

export type DescribeRequest = {
  itemTypeId: string;
  /** A new recording to turn into text. */
  audio?: File | null;
  /** Text from an earlier recording, such as after the item type changed. Skips speech to text. */
  transcript?: string | null;
};

/** The text, the proposal, and the item type's attributes and lists, for the review screen. */
export type DescribeResult = {
  transcript: string;
  proposal: AttributeProposal;
  definitions: AttributeDefinition[];
  lists: Lists;
};

export type ItemTypeForVoice = {
  label: string;
  definitions: AttributeDefinition[];
  lists: Lists;
};

export type DescribeDeps = {
  transcribe: (audio: File) => Promise<string>;
  extractAttributes: (input: ExtractInput) => Promise<AttributeProposal>;
  /** The item type's attributes and lists, or null if the user can't see that type. */
  loadItemType: (itemTypeId: string) => Promise<ItemTypeForVoice | null>;
  /**
   * Runs the AI calls with their use recorded (BETA-5). Only requests that
   * get this far are counted, not ones refused above.
   */
  recordUse?: <T>(kind: "voice" | "voice_text", call: () => Promise<T>) => Promise<T>;
};

/** A request the server won't process. The message is shown to the user. */
export class DescribeRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DescribeRequestError";
  }
}

export async function describeItem(deps: DescribeDeps, request: DescribeRequest): Promise<DescribeResult> {
  const { audio } = request;
  const earlier = request.transcript?.trim() ?? "";
  if (!audio && earlier === "") throw new DescribeRequestError("There's no recording to use.");
  if (audio) {
    if (audio.size === 0) throw new DescribeRequestError("The recording is empty. Record it again.");
    if (audio.size > maxAudioBytes) throw new DescribeRequestError("The recording is too long. Record a shorter description.");
    if (audio.type !== "" && !audio.type.startsWith("audio/")) throw new DescribeRequestError("That isn't a recording.");
  }

  const itemType = await deps.loadItemType(request.itemTypeId);
  if (!itemType) throw new DescribeRequestError("Choose an item type, then try again.");

  const recordUse = deps.recordUse ?? (<T,>(_kind: string, call: () => Promise<T>) => call());
  return recordUse(audio ? "voice" : "voice_text", async () => {
    const transcript = audio ? await deps.transcribe(audio) : earlier;
    const fields = { definitions: itemType.definitions, lists: itemType.lists };
    if (transcript === "") return { transcript, proposal: { values: [], notes: "" }, ...fields };

    const proposal = await deps.extractAttributes({
      transcript,
      itemTypeLabel: itemType.label,
      definitions: itemType.definitions,
      lists: itemType.lists,
    });
    return { transcript, proposal, ...fields };
  });
}
