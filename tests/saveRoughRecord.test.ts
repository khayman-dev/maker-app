import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { photoPaths, saveRoughRecord, type ItemTypeOption } from "@/core/capture/saveRoughRecord";

const pattern: ItemTypeOption = { id: "type-pattern", key: "pattern", label: "Pattern", collectionTypeId: "sewing" };
const prepared = (width: number, height: number) => ({
  photo: new Blob(["photo"], { type: "image/jpeg" }),
  thumbnail: new Blob(["thumb"], { type: "image/jpeg" }),
  width,
  height,
});
const front = prepared(1200, 1600);
const back = prepared(1201, 1600);

type Fail = Partial<Record<"upload" | "items" | "photos" | "spoken_descriptions", boolean | number>>;

// A stand-in for the Supabase client that records what was saved and removed.
// fail.upload can be a number: the upload that fails (1 = first).
function fakeSupabase(fail: Fail = {}, userId: string | null = "user-1") {
  const log: string[] = [];
  const inserted: Record<string, unknown> = {};
  let uploads = 0;
  const err = (what: string) => ({ error: { message: `${what} failed` } });
  const client = {
    auth: {
      getUser: async () => ({ data: { user: userId ? { id: userId } : null }, error: null }),
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string) => {
          uploads++;
          if (fail.upload === true || fail.upload === uploads) return err("upload");
          log.push(`upload ${bucket}/${path}`);
          return { error: null };
        },
        remove: async (paths: string[]) => {
          log.push(`remove ${paths.length} files`);
          return { error: null };
        },
      }),
    },
    from: (table: "items" | "photos" | "spoken_descriptions") => ({
      insert: async (row: unknown) => {
        if (fail[table]) return err(table);
        inserted[table] = row;
        log.push(`insert ${table}`);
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
  return { client: client as unknown as SupabaseClient, log, inserted };
}

describe("photoPaths", () => {
  it("puts files in the user's own folder, under the item", () => {
    expect(photoPaths("u", "i", "p")).toEqual({ photo: "u/i/p.jpg", thumbnail: "u/i/p-thumb.jpg" });
  });
});

describe("saveRoughRecord (CAP-1 to CAP-3)", () => {
  it("saves one photo as a rough record", async () => {
    const { client, log, inserted } = fakeSupabase();
    const { itemId } = await saveRoughRecord(client, pattern, [front]);

    expect(log[0]).toMatch(new RegExp(`^upload photos/user-1/${itemId}/[^/]+\\.jpg$`));
    expect(log[1]).toMatch(/-thumb\.jpg$/);
    expect(log.slice(2)).toEqual(["insert items", "insert photos"]);
    // Only the type: a rough record. The database sets status to available.
    expect(inserted.items).toEqual({ id: itemId, collection_type_id: "sewing", item_type_id: "type-pattern" });
    expect(inserted.photos).toEqual([expect.objectContaining({ item_id: itemId, position: 0, width: 1200 })]);
  });

  it("saves a sleeve's front and back on one item, in order", async () => {
    const { client, log, inserted } = fakeSupabase();
    const { itemId } = await saveRoughRecord(client, pattern, [front, back]);

    expect(log.filter((l) => l.startsWith("upload"))).toHaveLength(4);
    const rows = inserted.photos as Array<Record<string, unknown>>;
    expect(rows.map((r) => [r.position, r.width, r.item_id])).toEqual([
      [0, 1200, itemId],
      [1, 1201, itemId],
    ]);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
  });

  it("removes the uploaded files when the item can't be saved", async () => {
    const { client, log } = fakeSupabase({ items: true });
    await expect(saveRoughRecord(client, pattern, [front, back])).rejects.toThrow(/item wasn't saved/);
    expect(log.at(-1)).toBe("remove 4 files");
    expect(log.some((l) => l.startsWith("delete"))).toBe(false);
  });

  it("removes the item and files when the photo rows can't be saved", async () => {
    const { client, log } = fakeSupabase({ photos: true });
    await expect(saveRoughRecord(client, pattern, [front])).rejects.toThrow(/photos weren't saved/);
    expect(log.slice(-2)).toEqual([expect.stringMatching(/^delete items /), "remove 2 files"]);
  });

  it("removes the first photo's files when the second photo fails to upload", async () => {
    const { client, log } = fakeSupabase({ upload: 3 });
    await expect(saveRoughRecord(client, pattern, [front, back])).rejects.toThrow(/didn't upload/);
    expect(log.at(-1)).toBe("remove 2 files");
    expect(log.some((l) => l.startsWith("insert"))).toBe(false);
  });

  it("needs at least one photo", async () => {
    const { client, log } = fakeSupabase();
    await expect(saveRoughRecord(client, pattern, [])).rejects.toThrow(/Add a photo/);
    expect(log).toEqual([]);
  });

  it("asks the user to sign in again when signed out", async () => {
    const { client, log } = fakeSupabase({}, null);
    await expect(saveRoughRecord(client, pattern, [front])).rejects.toThrow(/signed out/);
    expect(log).toEqual([]);
  });
});

describe("saveRoughRecord with reviewed details (VOICE-3)", () => {
  const details = {
    attributes: { length: { amount: 2.5, unit: "yd", text: "2.5 yd" } },
    notes: "Bought at a market.",
  };

  it("saves the details with the item", async () => {
    const { client, inserted } = fakeSupabase();
    await saveRoughRecord(client, pattern, [front], details);
    expect(inserted.items).toMatchObject({ attributes: details.attributes, notes: "Bought at a market." });
  });

  it("saves an item with details and no photo (VOICE-1)", async () => {
    const { client, log, inserted } = fakeSupabase();
    await saveRoughRecord(client, pattern, [], details);
    expect(log).toEqual(["insert items"]);
    expect(inserted.items).toMatchObject({ item_type_id: "type-pattern", attributes: details.attributes });
  });

  it("keeps the description's text with the item, never the audio (VOICE-6)", async () => {
    const { client, log, inserted } = fakeSupabase();
    await saveRoughRecord(client, pattern, [], { ...details, spokenText: "  Two and a half yards.  " });
    expect(log).toEqual(["insert items", "insert spoken_descriptions"]);
    expect(inserted.spoken_descriptions).toMatchObject({ text: "Two and a half yards." });
  });

  it("removes the item if the description's text isn't saved", async () => {
    const { client, log } = fakeSupabase({ spoken_descriptions: true });
    await expect(saveRoughRecord(client, pattern, [front], { ...details, spokenText: "Navy lawn." })).rejects.toThrow(
      "The description wasn't saved",
    );
    expect(log.some((l) => l.startsWith("delete items"))).toBe(true);
    expect(log.at(-1)).toBe("remove 2 files");
  });

  it("still needs a photo when there are no details", async () => {
    const { client } = fakeSupabase();
    await expect(saveRoughRecord(client, pattern, [])).rejects.toThrow("Add a photo first.");
  });
});
