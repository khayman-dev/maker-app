import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { photoPaths, saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";

const fabric: ItemTypeOption = { id: "type-fabric", key: "fabric", label: "Fabric", collectionTypeId: "sewing" };
const photo = {
  photo: new Blob(["photo"], { type: "image/jpeg" }),
  thumbnail: new Blob(["thumb"], { type: "image/jpeg" }),
  width: 1600,
  height: 1200,
};

type Fail = Partial<Record<"upload" | "items" | "photos", boolean>>;

// A stand-in for the Supabase client that records what was saved and removed.
function fakeSupabase(fail: Fail = {}, userId: string | null = "user-1") {
  const log: string[] = [];
  const err = (what: string) => ({ error: { message: `${what} failed` } });
  const client = {
    auth: {
      getUser: async () => ({ data: { user: userId ? { id: userId } : null }, error: null }),
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string) => {
          if (fail.upload) return err("upload");
          log.push(`upload ${bucket}/${path}`);
          return { error: null };
        },
        remove: async (paths: string[]) => {
          log.push(`remove ${paths.length} files`);
          return { error: null };
        },
      }),
    },
    from: (table: "items" | "photos") => ({
      insert: async (row: Record<string, unknown>) => {
        if (fail[table]) return err(table);
        log.push(`insert ${table} ${JSON.stringify(row)}`);
        return { error: null };
      },
      delete: () => ({
        eq: async (_col: string, id: string) => {
          log.push(`delete ${table} ${id}`);
          return { error: null };
        },
      }),
    }),
  };
  return { client: client as unknown as SupabaseClient, log };
}

describe("photoPaths", () => {
  it("puts files in the user's own folder, under the item", () => {
    expect(photoPaths("u", "i", "p")).toEqual({ photo: "u/i/p.jpg", thumbnail: "u/i/p-thumb.jpg" });
  });
});

describe("saveRoughRecord (CAP-1, CAP-2)", () => {
  it("uploads the photo and thumbnail, then saves the item and its photo", async () => {
    const { client, log } = fakeSupabase();
    const { itemId } = await saveRoughRecord(client, fabric, photo);

    expect(log).toHaveLength(4);
    expect(log[0]).toMatch(new RegExp(`^upload photos/user-1/${itemId}/[^/]+\\.jpg$`));
    expect(log[1]).toMatch(/-thumb\.jpg$/);
    const item = JSON.parse(log[2].replace("insert items ", ""));
    // Only the type: a rough record. The database sets status to available.
    expect(item).toEqual({ id: itemId, collection_type_id: "sewing", item_type_id: "type-fabric" });
    const photoRow = JSON.parse(log[3].replace("insert photos ", ""));
    expect(photoRow).toMatchObject({ item_id: itemId, position: 0, width: 1600, height: 1200 });
  });

  it("removes the uploaded files when the item can't be saved", async () => {
    const { client, log } = fakeSupabase({ items: true });
    await expect(saveRoughRecord(client, fabric, photo)).rejects.toThrow(/item wasn't saved/);
    expect(log.at(-1)).toBe("remove 2 files");
    expect(log.some((l) => l.startsWith("delete"))).toBe(false);
  });

  it("removes the item and files when the photo row can't be saved", async () => {
    const { client, log } = fakeSupabase({ photos: true });
    await expect(saveRoughRecord(client, fabric, photo)).rejects.toThrow(/photo wasn't saved/);
    expect(log.slice(-2)).toEqual([expect.stringMatching(/^delete items /), "remove 2 files"]);
  });

  it("saves nothing when the upload fails", async () => {
    const { client, log } = fakeSupabase({ upload: true });
    await expect(saveRoughRecord(client, fabric, photo)).rejects.toThrow(/didn't upload/);
    expect(log).toEqual([]);
  });

  it("asks the user to sign in again when signed out", async () => {
    const { client, log } = fakeSupabase({}, null);
    await expect(saveRoughRecord(client, fabric, photo)).rejects.toThrow(/signed out/);
    expect(log).toEqual([]);
  });
});
