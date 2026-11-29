/**
 * The design foundation: colors, text sizes, and spacing. The one place
 * these values live. Layout writes them into the page as CSS variables,
 * and globals.css turns them into Tailwind classes:
 *
 * - colors: bg-surface, text-muted, border-line, bg-primary, text-on-primary, ...
 * - text sizes: text-title, text-section, text-label, text-body, text-small, text-caption
 * - spacing: p-gutter, -mx-gutter, min-h-tap, ...
 *
 * Colors are neutral for now. Brand colors come with the visual identity
 * before the beta (BETA-2), and only this file changes then.
 */

/** Every color has a light and a dark value. Dark follows the phone's setting. */
export const colors = {
  /** Page background. */
  background: { light: "#ffffff", dark: "#0a0a0a" },
  /** Main text. */
  foreground: { light: "#171717", dark: "#ededed" },
  /** Secondary text, such as section labels and helper links. */
  muted: { light: "#52525b", dark: "#a1a1aa" },
  /** Quiet text, such as counts and hints. */
  subtle: { light: "#67676f", dark: "#97979f" },
  /** Filled areas behind photos, placeholders, and segmented controls. */
  surface: { light: "#f4f4f5", dark: "#27272a" },
  /** The chosen part of a segmented control, raised above the surface. */
  raised: { light: "#ffffff", dark: "#3f3f46" },
  /** Borders on buttons, chips, and fields. */
  line: { light: "#d4d4d8", dark: "#3f3f46" },
  /** Dividers between list rows and around panels. */
  lineSoft: { light: "#e4e4e7", dark: "#27272a" },
  /** Field backgrounds. */
  field: { light: "#ffffff", dark: "#18181b" },
  /** Main action buttons and chosen chips. */
  primary: { light: "#18181b", dark: "#f4f4f5" },
  /** Text on primary. */
  onPrimary: { light: "#ffffff", dark: "#18181b" },
  /** Error messages and delete links. */
  danger: { light: "#b91c1c", dark: "#f87171" },
  /** Delete buttons. Same in both modes so white text stays readable. */
  dangerFill: { light: "#b91c1c", dark: "#b91c1c" },
  /** Text on dangerFill. */
  onDanger: { light: "#ffffff", dark: "#ffffff" },
} as const;

export type ColorName = keyof typeof colors;

/** Text roles: size, line height, and weight. */
export const textSizes = {
  /** Screen titles. */
  title: { size: "1.25rem", lineHeight: "1.75rem", weight: "600" },
  /** Section headings inside a screen. */
  section: { size: "1rem", lineHeight: "1.5rem", weight: "600" },
  /** Field labels and filter headings. */
  label: { size: "0.875rem", lineHeight: "1.25rem", weight: "500" },
  /** Normal reading text and field text. 16 px keeps iPhone from zooming into fields. */
  body: { size: "1rem", lineHeight: "1.5rem", weight: "400" },
  /** Secondary lines, links in headers, and messages. */
  small: { size: "0.875rem", lineHeight: "1.25rem", weight: "400" },
  /** Hints and photo captions. */
  caption: { size: "0.75rem", lineHeight: "1rem", weight: "400" },
} as const;

/** Named spaces, on top of Tailwind's own 4 px steps. */
export const spacing = {
  /** Space between the screen edge and the content. */
  gutter: "1rem",
  /** Smallest comfortable tap target, from Apple's guidance (44 pt). */
  tap: "2.75rem",
} as const;

/** Colors used outside CSS: the browser theme color and the home screen splash. */
export const theme = {
  themeColor: colors.background.light,
  themeColorDark: colors.background.dark,
  backgroundColor: colors.background.light,
} as const;

const cssName = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function colorVariables(mode: "light" | "dark"): string {
  return Object.entries(colors)
    .map(([name, value]) => `--theme-${cssName(name)}:${value[mode]};`)
    .join("");
}

/**
 * The CSS variables layout puts in the page. Dark values apply when the
 * phone is in dark mode. globals.css maps these to Tailwind classes.
 */
export function themeCss(): string {
  const text = Object.entries(textSizes)
    .map(
      ([name, t]) =>
        `--theme-text-${name}:${t.size};--theme-text-${name}-leading:${t.lineHeight};--theme-text-${name}-weight:${t.weight};`,
    )
    .join("");
  const space = Object.entries(spacing)
    .map(([name, value]) => `--theme-space-${name}:${value};`)
    .join("");
  return (
    `:root{color-scheme:light dark;${colorVariables("light")}${text}${space}}` +
    `@media (prefers-color-scheme: dark){:root{${colorVariables("dark")}}}`
  );
}
