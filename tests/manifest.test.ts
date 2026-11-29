import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { brand } from "@/config/brand";

// The home screen install settings must take the product name from
// brand.ts, so a rename needs no code change (decision 0001, MOB-1).
describe("PWA manifest", () => {
  const result = manifest();

  it("uses the names and description from brand.ts", () => {
    expect(result.name).toBe(brand.displayName);
    expect(result.short_name).toBe(brand.shortName);
    expect(result.description).toBe(brand.description);
  });

  it("opens full screen from the home screen", () => {
    expect(result.display).toBe("standalone");
    expect(result.start_url).toBe("/");
  });

  it("points only to icon files that exist", () => {
    expect(result.icons?.length).toBeGreaterThan(0);
    for (const icon of result.icons ?? []) {
      expect(existsSync(join(process.cwd(), "public", icon.src))).toBe(true);
    }
  });
});
