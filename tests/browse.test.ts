import { describe, expect, it } from "vitest";
import { activeStatuses, toGridItems } from "@/core/items/browse";

const row = (id: string, photos: { thumbnail_path: string; position: number }[] | null, name: string | null = null) => ({
  id,
  name,
  item_type_id: "type-fabric",
  status: "available",
  photos,
});

describe("photo grid (SRCH-4)", () => {
  it("shows each item's first photo, by position", () => {
    const urls = new Map([
      ["u/a/front-thumb.jpg", "https://signed/front"],
      ["u/a/back-thumb.jpg", "https://signed/back"],
    ]);
    const [item] = toGridItems(
      [row("a", [
        { thumbnail_path: "u/a/back-thumb.jpg", position: 1 },
        { thumbnail_path: "u/a/front-thumb.jpg", position: 0 },
      ])],
      urls,
    );
    expect(item.thumbnailUrl).toBe("https://signed/front");
  });

  it("keeps rough records that have only a photo", () => {
    const items = toGridItems([row("a", [{ thumbnail_path: "p", position: 0 }])], new Map([["p", "https://signed/p"]]));
    expect(items).toEqual([expect.objectContaining({ id: "a", name: null, thumbnailUrl: "https://signed/p" })]);
  });

  it("keeps items with no photo, with no thumbnail", () => {
    const items = toGridItems([row("a", [], "Navy lawn"), row("b", null)], new Map());
    expect(items.map((i) => [i.id, i.name, i.thumbnailUrl])).toEqual([
      ["a", "Navy lawn", null],
      ["b", null, null],
    ]);
  });

  it("keeps the order it was given (newest first from the query)", () => {
    const items = toGridItems([row("new", null), row("old", null)], new Map());
    expect(items.map((i) => i.id)).toEqual(["new", "old"]);
  });

  it("shows the active stash only: no wishlist, used, or removed (WISH-2, INV-2)", () => {
    expect([...activeStatuses]).toEqual(["available", "allocated"]);
  });
});
