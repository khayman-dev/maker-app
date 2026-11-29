import { describe, expect, it } from "vitest";
import { activeStatuses } from "@/core/items/browse";

describe("the active stash (requirements Section 5)", () => {
  it("is available and allocated items: no wishlist, used, or removed (WISH-2, INV-2)", () => {
    expect([...activeStatuses]).toEqual(["available", "allocated"]);
  });
});
