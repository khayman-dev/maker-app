import { describe, expect, it } from "vitest";
import { photoSettings } from "@/core/capture/photoSettings";
import { encodeWithinBudget, fitWithin } from "@/core/capture/photoSizing";

// Photos are resized on the phone before upload (decision 0004).
describe("fitWithin", () => {
  it("shrinks a landscape iPhone photo to 1600 px on the long side", () => {
    expect(fitWithin({ width: 4032, height: 3024 }, photoSettings.longSide)).toEqual({
      width: 1600,
      height: 1200,
    });
  });

  it("shrinks a portrait photo by its height", () => {
    expect(fitWithin({ width: 3024, height: 4032 }, 1600)).toEqual({ width: 1200, height: 1600 });
  });

  it("never enlarges a small photo", () => {
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
  });

  it("keeps a very thin photo at least 1 px wide", () => {
    expect(fitWithin({ width: 10_000, height: 2 }, 400)).toEqual({ width: 400, height: 1 });
  });

  it("rejects a photo with no size", () => {
    expect(() => fitWithin({ width: 0, height: 100 }, 1600)).toThrow();
  });
});

describe("encodeWithinBudget", () => {
  // A stand-in encoder: lower quality gives a smaller file.
  const fakeEncode = async (quality: number) => new Blob([new Uint8Array(Math.round(quality * 50_000))]);

  it("uses the first quality that fits", async () => {
    const result = await encodeWithinBudget(fakeEncode, [0.75, 0.55, 0.35], 30_000);
    expect(result).toMatchObject({ quality: 0.55, fits: true });
    expect(result.blob.size).toBeLessThanOrEqual(30_000);
  });

  it("returns the smallest result when nothing fits", async () => {
    const result = await encodeWithinBudget(fakeEncode, [0.75, 0.65], 1_000);
    expect(result).toMatchObject({ quality: 0.65, fits: false });
  });
});
