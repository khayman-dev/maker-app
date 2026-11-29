import { describe, expect, it } from "vitest";
import { startPatternRead, waitForPatternRead } from "@/core/capture/readPattern";

const read = { proposal: { values: [], notes: "", charts: {}, toCheck: [] }, lists: {}, seconds: 50 };
const json = (body: unknown, status = 200) => Response.json(body, { status });

/** A fetcher that answers each call from a list, and records the calls. */
function script(...answers: (Response | "offline")[]) {
  const calls: string[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${url}`);
    const next = answers.shift();
    if (!next || next === "offline") throw new TypeError("Failed to fetch");
    return next;
  }) as typeof fetch;
  return { fetcher, calls };
}
const noWait = async () => {};
const photo = new Blob(["jpeg"], { type: "image/jpeg" });

describe("startPatternRead", () => {
  it("starts the read, then checks back until it's done, through sleep and lost connections", async () => {
    let started: string | null = null;
    const { fetcher, calls } = script(json({ job: "job-1" }, 202), "offline", json({ status: "running" }, 202), json(read));
    const outcome = await startPatternRead([photo], { fetcher, wait: noWait, onStarted: (j) => (started = j) });
    expect(outcome).toEqual({ ok: true, read });
    expect(started).toBe("job-1");
    expect(calls).toEqual([
      "POST /api/sleeve/read",
      "GET /api/sleeve/read?job=job-1",
      "GET /api/sleeve/read?job=job-1",
      "GET /api/sleeve/read?job=job-1",
    ]);
  });

  it("takes a read answered at once, when the server couldn't record a job", async () => {
    const { fetcher } = script(json(read));
    expect(await startPatternRead([photo], { fetcher, wait: noWait })).toEqual({ ok: true, read });
  });

  it("says so when the photos couldn't be sent at all", async () => {
    const { fetcher } = script("offline");
    expect(await startPatternRead([photo], { fetcher, wait: noWait })).toMatchObject({ ok: false, failure: { kind: "offline" } });
  });

  it("passes on a refusal before the read starts, such as the monthly limit", async () => {
    const { fetcher } = script(json({ error: { kind: "limit", message: "Limit reached." } }, 429));
    expect(await startPatternRead([photo], { fetcher, wait: noWait })).toEqual({ ok: false, failure: { kind: "limit", message: "Limit reached." } });
  });
});

describe("waitForPatternRead", () => {
  it("passes on a failed read's reason", async () => {
    const { fetcher } = script(json({ error: { kind: "unreadable", message: "Try clearer photos." } }, 422));
    expect(await waitForPatternRead("job-1", { fetcher, wait: noWait })).toEqual({
      ok: false,
      failure: { kind: "unreadable", message: "Try clearer photos." },
    });
  });

  it("gives up after a long time, without treating a missed check as failure", async () => {
    let time = 0;
    const fetcher = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const outcome = await waitForPatternRead("job-1", {
      fetcher,
      now: () => time,
      wait: async (ms) => {
        time += ms;
      },
    });
    expect(outcome).toMatchObject({ ok: false, failure: { kind: "unavailable" } });
    expect(time).toBeGreaterThanOrEqual(6 * 60 * 1000);
  });
});
