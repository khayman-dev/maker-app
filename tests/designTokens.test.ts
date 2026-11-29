import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Screens and shared components use the theme's named colors (decision 0010),
// so dark mode and brand colors come from theme.ts alone. Raw Tailwind
// palette colors such as text-zinc-600, and dark: classes, would bypass it.
const roots = ["src/app", "src/components"];
const rawColor =
  /\b(?:bg|text|border|divide|ring|outline|fill|stroke|accent|from|to|via)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/;
const darkClass = /(?:^|[\s"'`])dark:/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx|ts)$/.test(name) ? [path] : [];
  });
}

describe("design tokens", () => {
  const all = roots.flatMap((r) => files(join(process.cwd(), r)));

  it("finds the screen files", () => {
    expect(all.length).toBeGreaterThan(10);
  });

  for (const path of all) {
    const short = path.slice(process.cwd().length + 1);
    it(`${short} uses theme colors only`, () => {
      const lines = readFileSync(path, "utf8").split("\n");
      const bad = lines
        .map((line, i) => ({ line: i + 1, text: line.trim() }))
        .filter(({ text }) => rawColor.test(text) || darkClass.test(text));
      expect(bad).toEqual([]);
    });
  }
});
