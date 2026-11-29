import type { DescribeResult } from "./describe";

/** Why a description couldn't be processed, for the screen to offer the right next step (VOICE-8). */
export type DescribeFailure = {
  kind: "unreadable" | "unavailable" | "not_configured" | "signed_out" | "bad_request" | "offline";
  message: string;
};

export type DescribeResponse = { ok: true; result: DescribeResult } | { ok: false; failure: DescribeFailure };

/**
 * Sends a recording (or text from an earlier one) to the server and returns
 * the text and proposed values. Runs in the browser. The audio goes only to
 * the app's own server, which holds the AI keys.
 */
export async function requestDescription(
  input: { itemTypeId: string; audio: File } | { itemTypeId: string; transcript: string },
  fetcher: typeof fetch = fetch,
): Promise<DescribeResponse> {
  const body = new FormData();
  body.set("itemTypeId", input.itemTypeId);
  if ("audio" in input) body.set("audio", input.audio, input.audio.name);
  else body.set("transcript", input.transcript);

  let response: Response;
  try {
    response = await fetcher("/api/voice/describe", { method: "POST", body });
  } catch {
    return { ok: false, failure: { kind: "offline", message: "No connection. It will try again when you're back online." } };
  }
  const data: unknown = await response.json().catch(() => null);
  if (response.ok && isResult(data)) return { ok: true, result: data };
  const error = (data as { error?: Partial<DescribeFailure> } | null)?.error;
  return {
    ok: false,
    failure: {
      kind: error?.kind ?? "unavailable",
      message: error?.message ?? "Something went wrong. Try again.",
    },
  };
}

function isResult(data: unknown): data is DescribeResult {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Partial<DescribeResult>;
  return (
    typeof d.transcript === "string" &&
    typeof d.proposal === "object" &&
    d.proposal !== null &&
    Array.isArray(d.proposal.values) &&
    Array.isArray(d.definitions) &&
    typeof d.lists === "object" &&
    d.lists !== null
  );
}
