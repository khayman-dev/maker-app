import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { AiServiceError } from "@/core/ai/errors";
import { finishAiJob, monthStart, monthlyLimit, startAiJob, withAiJob } from "@/core/ai/usage";

function fakeSupabase(options: { used?: number; failInsert?: boolean } = {}) {
  const log: string[] = [];
  const client = {
    from: () => ({
      select: (_cols: string, opts?: { head?: boolean }) => ({
        gte: async (_col: string, since: string) => {
          log.push(`count since ${since}${opts?.head ? "" : " (rows)"}`);
          return { count: options.used ?? 0, error: null };
        },
      }),
      insert: (row: { kind: string }) => ({
        select: () => ({
          single: async () => {
            if (options.failInsert) return { data: null, error: { message: "insert failed" } };
            log.push(`insert ${row.kind}`);
            return { data: { id: "job-1" }, error: null };
          },
        }),
      }),
      update: (row: { status: string; error: string | null }) => ({
        eq: async () => {
          log.push(`finish ${row.status}${row.error ? `: ${row.error}` : ""}`);
          return { error: null };
        },
      }),
    }),
  };
  return { client: client as unknown as SupabaseClient, log };
}

describe("monthlyLimit (BETA-5)", () => {
  it("reads the server setting, with empty meaning no limit", () => {
    expect(monthlyLimit("50")).toBe(50);
    expect(monthlyLimit("0")).toBe(0);
    expect(monthlyLimit("")).toBeNull();
    expect(monthlyLimit(undefined)).toBeNull();
    expect(monthlyLimit("lots")).toBeNull();
  });

  it("counts from the start of the month", () => {
    expect(monthStart(new Date("2026-11-29T15:00:00Z")).toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });
});

describe("startAiJob", () => {
  const now = new Date("2026-11-29T15:00:00Z");

  it("records every call, even with no limit, without counting", async () => {
    const { client, log } = fakeSupabase();
    expect(await startAiJob(client, "voice", { limit: null, now })).toBe("job-1");
    expect(log).toEqual(["insert voice"]);
  });

  it("checks this month's count against the limit first", async () => {
    const { client, log } = fakeSupabase({ used: 49 });
    await startAiJob(client, "sleeve", { limit: 50, now });
    expect(log).toEqual(["count since 2026-11-01T00:00:00.000Z", "insert sleeve"]);
  });

  it("refuses at the limit, before any call (BETA-5)", async () => {
    const { client, log } = fakeSupabase({ used: 50 });
    await expect(startAiJob(client, "voice", { limit: 50, now })).rejects.toMatchObject({ kind: "limit" });
    expect(log).toEqual(["count since 2026-11-01T00:00:00.000Z"]);
  });

  it("lets the call go ahead if it can't be recorded", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { client } = fakeSupabase({ failInsert: true });
    expect(await startAiJob(client, "voice", { limit: null, now })).toBeNull();
    quiet.mockRestore();
  });
});

describe("withAiJob", () => {
  it("marks the call done or failed", async () => {
    const { client, log } = fakeSupabase();
    expect(await withAiJob(client, "voice", async () => "ok")).toBe("ok");
    await expect(
      withAiJob(client, "sleeve", async () => {
        throw new AiServiceError("unreadable", "blurry");
      }),
    ).rejects.toThrow("blurry");
    expect(log.filter((l) => l.startsWith("finish"))).toEqual(["finish done", "finish failed: blurry"]);
  });

  it("does nothing to finish a call that wasn't recorded", async () => {
    const { client, log } = fakeSupabase();
    await finishAiJob(client, null);
    expect(log).toEqual([]);
  });
});
