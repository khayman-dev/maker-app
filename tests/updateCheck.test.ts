import { describe, expect, it } from "vitest";
import { canReloadQuietly, isOutdated } from "@/components/updateCheck";

// The home screen app reloads itself after an update, so it never mixes
// old screen code with the new server.
describe("isOutdated", () => {
  it("is true when the live build differs from the one running", () => {
    expect(isOutdated("dpl_old", "dpl_new")).toBe(true);
  });

  it("is false when they match", () => {
    expect(isOutdated("dpl_same", "dpl_same")).toBe(false);
  });

  it("is false when either side is unknown, rather than reloading for nothing", () => {
    expect(isOutdated(undefined, "dpl_new")).toBe(false);
    expect(isOutdated("dpl_old", null)).toBe(false);
    expect(isOutdated("dpl_old", "")).toBe(false);
    expect(isOutdated("dpl_old", 42)).toBe(false);
  });
});

describe("canReloadQuietly", () => {
  it("reloads screens with nothing to lose", () => {
    for (const path of ["/", "/sign-in", "/items", "/items/123"]) {
      expect(canReloadQuietly(path)).toBe(true);
    }
  });

  it("waits on screens holding photos or typed values", () => {
    for (const path of ["/capture", "/items/123/edit"]) {
      expect(canReloadQuietly(path)).toBe(false);
    }
  });
});
