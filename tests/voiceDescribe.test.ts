import { describe, expect, it } from "vitest";
import type { AttributeDefinition } from "@/core/attributes/types";
import type { ExtractInput } from "@/core/ai";
import { describeItem, DescribeRequestError, maxAudioBytes, type DescribeDeps } from "@/core/voice/describe";
import { requestDescription } from "@/core/voice/requestDescription";

// Sample data only (OSS-3).
const definitions: AttributeDefinition[] = [
  { key: "length", label: "Length", dataType: "measurement", isMultiValue: false, listKey: null, allowedUnits: ["yd", "m"], config: {} },
];
const audio = new File(["sound"], "description.m4a", { type: "audio/mp4" });

function deps(overrides: Partial<DescribeDeps> = {}) {
  const calls = { transcribe: 0, extract: [] as ExtractInput[] };
  const d: DescribeDeps = {
    transcribe: async () => {
      calls.transcribe++;
      return "Two and a half yards of navy lawn.";
    },
    extractAttributes: async (input) => {
      calls.extract.push(input);
      return { values: [{ key: "length", label: "Length", value: { amount: 2.5, unit: "yd", text: "2.5 yd" }, text: "2.5 yd" }], notes: "" };
    },
    loadItemType: async (id) => (id === "fabric" ? { label: "Fabric", definitions, lists: {} } : null),
    ...overrides,
  };
  return { d, calls };
}

describe("describeItem", () => {
  it("turns a recording into text, then proposes values for the item type (VOICE-2)", async () => {
    const { d, calls } = deps();
    const result = await describeItem(d, { itemTypeId: "fabric", audio });
    expect(result.transcript).toBe("Two and a half yards of navy lawn.");
    expect(result.proposal.values[0].text).toBe("2.5 yd");
    expect(result.definitions).toBe(definitions); // For the review screen.
    expect(calls.transcribe).toBe(1);
    expect(calls.extract[0]).toMatchObject({ transcript: "Two and a half yards of navy lawn.", itemTypeLabel: "Fabric" });
  });

  it("reuses earlier text without speech to text, for a changed item type", async () => {
    const { d, calls } = deps();
    const result = await describeItem(d, { itemTypeId: "fabric", transcript: " Three meters. " });
    expect(calls.transcribe).toBe(0);
    expect(result.transcript).toBe("Three meters.");
  });

  it("skips reading when nothing was heard", async () => {
    const { d, calls } = deps({ transcribe: async () => "" });
    const result = await describeItem(d, { itemTypeId: "fabric", audio });
    expect(result).toEqual({ transcript: "", proposal: { values: [], notes: "" }, definitions, lists: {} });
    expect(calls.extract).toHaveLength(0);
  });

  it("refuses requests it can't process, before calling any service", async () => {
    const { d, calls } = deps();
    const big = new File([new Uint8Array(maxAudioBytes + 1)], "a.m4a", { type: "audio/mp4" });
    const cases = [
      { itemTypeId: "fabric" },
      { itemTypeId: "fabric", audio: new File([], "a.m4a", { type: "audio/mp4" }) },
      { itemTypeId: "fabric", audio: big },
      { itemTypeId: "fabric", audio: new File(["x"], "a.jpg", { type: "image/jpeg" }) },
      { itemTypeId: "someone-elses", audio },
    ];
    for (const request of cases) {
      await expect(describeItem(d, request)).rejects.toBeInstanceOf(DescribeRequestError);
    }
    expect(calls.transcribe).toBe(0);
  });
});

describe("describeItem records AI use (BETA-5)", () => {
  it("records a new recording as voice, and a re-read as voice_text", async () => {
    const kinds: string[] = [];
    const { d } = deps({ recordUse: (kind, call) => (kinds.push(kind), call()) });
    await describeItem(d, { itemTypeId: "fabric", audio });
    await describeItem(d, { itemTypeId: "fabric", transcript: "Three meters." });
    expect(kinds).toEqual(["voice", "voice_text"]);
  });

  it("doesn't count requests refused before any AI call", async () => {
    const kinds: string[] = [];
    const { d } = deps({ recordUse: (kind, call) => (kinds.push(kind), call()) });
    await expect(describeItem(d, { itemTypeId: "someone-elses", audio })).rejects.toBeInstanceOf(DescribeRequestError);
    expect(kinds).toEqual([]);
  });
});

describe("requestDescription", () => {
  const ok = { transcript: "Navy lawn.", proposal: { values: [], notes: "" }, definitions, lists: {} };

  it("sends the recording and item type as a form", async () => {
    let sent: FormData | undefined;
    const response = await requestDescription({ itemTypeId: "fabric", audio }, async (_url, init) => {
      sent = init?.body as FormData;
      return Response.json(ok);
    });
    expect(response).toEqual({ ok: true, result: ok });
    expect(sent?.get("itemTypeId")).toBe("fabric");
    expect((sent?.get("audio") as File).name).toBe("description.m4a");
  });

  it("passes on the server's reason, so the screen can offer the right next step (VOICE-8)", async () => {
    const response = await requestDescription({ itemTypeId: "fabric", transcript: "x" }, async () =>
      Response.json({ error: { kind: "unreadable", message: "Couldn't be understood." } }, { status: 422 }),
    );
    expect(response).toEqual({ ok: false, failure: { kind: "unreadable", message: "Couldn't be understood." } });
  });

  it("says so when there's no connection, or the answer isn't usable", async () => {
    const offline = await requestDescription({ itemTypeId: "fabric", audio }, async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(offline).toMatchObject({ ok: false, failure: { kind: "offline" } });
    const html = await requestDescription({ itemTypeId: "fabric", audio }, async () => new Response("<html>", { status: 200 }));
    expect(html).toMatchObject({ ok: false, failure: { kind: "unavailable" } });
  });
});

describe("test failure option (VOICE-8 testing)", () => {
  it("fails on purpose when asked, but never on the live app", async () => {
    const { testFailureRequested } = await import("@/core/voice/requestDescription");
    const original = process.env.NEXT_PUBLIC_VERCEL_ENV;
    const g = globalThis as { window?: unknown };
    g.window = { location: { search: "?test-voice-failure" } };
    try {
      process.env.NEXT_PUBLIC_VERCEL_ENV = "preview";
      expect(testFailureRequested()).toBe(true);
      const response = await requestDescription({ itemTypeId: "fabric", audio }, async () => {
        throw new Error("should not be called");
      });
      expect(response).toMatchObject({ ok: false, failure: { kind: "unavailable" } });
      process.env.NEXT_PUBLIC_VERCEL_ENV = "production";
      expect(testFailureRequested()).toBe(false);
    } finally {
      delete g.window;
      if (original === undefined) delete process.env.NEXT_PUBLIC_VERCEL_ENV;
      else process.env.NEXT_PUBLIC_VERCEL_ENV = original;
    }
  });
});
