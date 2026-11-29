import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colors, spacing, textSizes, themeCss, type ColorName } from "@/config/theme";

// Contrast ratio from the Web Content Accessibility Guidelines (WCAG 2).
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text and the backgrounds it sits on. 4.5:1 is the minimum for normal text.
const readablePairs: [ColorName, ColorName][] = [
  ["foreground", "background"],
  ["foreground", "surface"],
  ["foreground", "field"],
  ["muted", "background"],
  ["muted", "surface"],
  ["subtle", "background"],
  ["subtle", "surface"],
  ["danger", "background"],
  ["onPrimary", "primary"],
  ["onDanger", "dangerFill"],
];

describe("theme colors", () => {
  for (const mode of ["light", "dark"] as const) {
    for (const [text, back] of readablePairs) {
      it(`${text} on ${back} is readable in ${mode} mode`, () => {
        expect(contrast(colors[text][mode], colors[back][mode])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("uses six-digit hex colors, so the checks above are exact", () => {
    for (const value of Object.values(colors)) {
      expect(value.light).toMatch(/^#[0-9a-f]{6}$/);
      expect(value.dark).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe("theme CSS", () => {
  const css = themeCss();
  const globals = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
  const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

  it("writes every color for light and dark mode", () => {
    const [light, dark] = css.split("@media");
    for (const [name, value] of Object.entries(colors)) {
      expect(light).toContain(`--theme-${kebab(name)}:${value.light};`);
      expect(dark).toContain(`--theme-${kebab(name)}:${value.dark};`);
    }
  });

  // A value added to theme.ts but not to globals.css would have no Tailwind class.
  it("has a Tailwind class for every color, text size, and space", () => {
    for (const name of Object.keys(colors)) expect(globals).toContain(`--color-${kebab(name)}: var(--theme-${kebab(name)});`);
    for (const name of Object.keys(textSizes)) expect(globals).toContain(`--text-${name}: var(--theme-text-${name});`);
    for (const name of Object.keys(spacing)) expect(globals).toContain(`--spacing-${name}: var(--theme-space-${name});`);
  });
});
