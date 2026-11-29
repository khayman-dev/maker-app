import { describe, expect, it } from "vitest";
import {
  addPhoto,
  bulkCounts,
  dropFront,
  markFailed,
  markSaved,
  markSaving,
  nextToSave,
  retry,
  skipBack,
  startBulk,
} from "@/core/capture/bulkCapture";

describe("bulk capture (CAP-8)", () => {
  it("makes each photo its own item for types without a front and back", () => {
    let s = startBulk<string>();
    s = addPhoto(s, "p1", "a", false);
    s = addPhoto(s, "p2", "b", false);
    expect(s.items.map((i) => i.photos)).toEqual([["p1"], ["p2"]]);
    expect(s.front).toBeNull();
  });

  it("saves one at a time, in the order taken", () => {
    let s = addPhoto(addPhoto(startBulk<string>(), "p1", "a", false), "p2", "b", false);
    expect(nextToSave(s)?.key).toBe("a");
    s = markSaving(s, "a");
    expect(nextToSave(s)).toBeNull();
    s = markSaved(s, "a", "item-1");
    expect(s.items[0]).toMatchObject({ status: "saved", itemId: "item-1", photos: [], photoCount: 1 });
    expect(nextToSave(s)?.key).toBe("b");
  });

  it("keeps a failed item's photos so it can be tried again", () => {
    let s = markFailed(markSaving(addPhoto(startBulk<string>(), "p1", "a", false), "a"), "a", "No connection");
    expect(s.items[0]).toMatchObject({ status: "failed", error: "No connection", photos: ["p1"] });
    expect(nextToSave(s)).toBeNull();
    s = retry(s, "a");
    expect(nextToSave(s)?.key).toBe("a");
  });

  it("counts what's saved, saving, failed, and not yet saved", () => {
    let s = addPhoto(addPhoto(addPhoto(startBulk<string>(), "p1", "a", false), "p2", "b", false), "p3", "c", false);
    s = markFailed(markSaved(s, "a", "item-1"), "b", "Oops");
    expect(bulkCounts(s)).toEqual({ saved: 1, saving: 1, failed: 1, unsaved: 2 });
  });
});

describe("bulk capture for patterns: front and back as one item (CAP-9)", () => {
  it("joins each front with the next photo as its back", () => {
    let s = startBulk<string>();
    s = addPhoto(s, "front1", "a", true);
    expect(s).toEqual({ front: "front1", items: [] });
    expect(bulkCounts(s).unsaved).toBe(1);
    s = addPhoto(s, "back1", "b", true);
    s = addPhoto(s, "front2", "c", true);
    s = addPhoto(s, "back2", "d", true);
    expect(s.items.map((i) => i.photos)).toEqual([
      ["front1", "back1"],
      ["front2", "back2"],
    ]);
  });

  it("saves a front alone when the back is skipped, and drops a front to retake", () => {
    let s = addPhoto(startBulk<string>(), "front1", "a", true);
    s = skipBack(s, "a");
    expect(s.items.map((i) => i.photos)).toEqual([["front1"]]);
    expect(skipBack(s, "b")).toBe(s);
    s = dropFront(addPhoto(s, "blurry", "c", true));
    expect(s.front).toBeNull();
    expect(s.items).toHaveLength(1);
  });
});
