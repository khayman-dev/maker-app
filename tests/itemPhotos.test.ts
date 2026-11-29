import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { addPhotosToItem, canRemovePhoto, removePhoto } from "@/core/items/photos";

const prepared = (width: number) => ({
  photo: new Blob(["p"], { type: "image/jpeg" }),
  thumbnail: new Blob(["t"], { type: "image/jpeg" }),
  width,
  height: 1200,
});

function fakeSupabase(fail: { upload?: number; insert?: boolean; delete?: boolean } = {}) {
  const log: string[] = [];
  let inserted: unknown = null;
  let uploads = 0;
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }) },
    storage: {
      from: () => ({
        upload: async (path: string) => {
          uploads++;
          if (fail.upload === uploads) return { error: { message: "upload failed" } };
          log.push(`upload ${path}`);
          return { error: null };
        },
        remove: async (paths: string[]) => {
          log.push(`remove ${paths.join(",")}`);
          return { error: null };
        },
      }),
    },
    from: () => ({
      insert: async (rows: unknown) => {
        if (fail.insert) return { error: { message: "insert failed" } };
        inserted = rows;
        log.push("insert photos");
        return { error: null };
      },
      delete: () => ({
        eq: async (_c: string, id: string) => {
          if (fail.delete) return { error: { message: "delete failed" } };
          log.push(`delete photo ${id}`);
          return { error: null };
        },
      }),
    }),
  };
  return { client: client as unknown as SupabaseClient, log, inserted: () => inserted };
}

describe("adding photos to a saved item (CAP-3)", () => {
  it("adds them after the existing photos, in order", async () => {
    const { client, log, inserted } = fakeSupabase();
    const added = await addPhotosToItem(client, "item-1", [prepared(1600), prepared(1601)], 2);

    expect(added.map((a) => a.position)).toEqual([2, 3]);
    expect(log.filter((l) => l.startsWith("upload"))).toHaveLength(4);
    expect(log.every((l) => !l.startsWith("upload") || l.startsWith("upload user-1/item-1/"))).toBe(true);
    expect(inserted()).toEqual([
      expect.objectContaining({ item_id: "item-1", position: 2, width: 1600 }),
      expect.objectContaining({ item_id: "item-1", position: 3, width: 1601 }),
    ]);
  });

  it("removes this call's files when the rows can't be saved", async () => {
    const { client, log } = fakeSupabase({ insert: true });
    await expect(addPhotosToItem(client, "item-1", [prepared(1600)], 0)).rejects.toThrow(/weren't saved/);
    expect(log.at(-1)).toMatch(/^remove user-1\/item-1\/.+\.jpg,user-1\/item-1\/.+-thumb\.jpg$/);
  });

  it("removes the first photo's files when the second upload fails", async () => {
    const { client, log } = fakeSupabase({ upload: 3 });
    await expect(addPhotosToItem(client, "item-1", [prepared(1600), prepared(1601)], 0)).rejects.toThrow(/didn't upload/);
    expect(log.some((l) => l === "insert photos")).toBe(false);
    expect(log.at(-1)?.split(",")).toHaveLength(2);
  });

  it("does nothing with no photos", async () => {
    const { client, log } = fakeSupabase();
    expect(await addPhotosToItem(client, "item-1", [], 0)).toEqual([]);
    expect(log).toEqual([]);
  });
});

describe("removing a photo", () => {
  const photo = { id: "photo-1", storagePath: "u/i/p.jpg", thumbnailPath: "u/i/p-thumb.jpg" };

  it("removes the row, then both files", async () => {
    const { client, log } = fakeSupabase();
    await removePhoto(client, photo);
    expect(log).toEqual(["delete photo photo-1", "remove u/i/p.jpg,u/i/p-thumb.jpg"]);
  });

  it("keeps the files when the row can't be removed", async () => {
    const { client, log } = fakeSupabase({ delete: true });
    await expect(removePhoto(client, photo)).rejects.toThrow(/wasn't removed/);
    expect(log).toEqual([]);
  });

  it("keeps the last photo of an item with no name (requirements Section 6)", () => {
    expect(canRemovePhoto(1, null)).toBe(false);
    expect(canRemovePhoto(1, "  ")).toBe(false);
    expect(canRemovePhoto(1, "Dress")).toBe(true);
    expect(canRemovePhoto(2, null)).toBe(true);
  });
});
