# 0010. Design values in one theme file, used through named Tailwind classes

**Status:** Accepted
**Date:** 2026-11-29

## Context
Screens set colors and sizes one class at a time, such as `text-zinc-600 dark:text-zinc-400`. The same choices were repeated in every file, dark mode had to be remembered on each one, and brand colors (BETA-2) would have meant editing every screen. The M1 design foundation asks for colors, text sizes, and spacing in `src/config/theme.ts`.

## Decision
- `src/config/theme.ts` holds every color (with a light and a dark value), text size, and named space.
- The root layout writes those values into the page as CSS variables. Dark values apply when the phone is in dark mode.
- `src/app/globals.css` maps the variables to Tailwind classes with meaning in the name: `text-muted`, `bg-surface`, `border-line`, `bg-primary`, `text-title`, `text-label`, `min-h-tap`, `px-gutter`, and so on.
- Shared components in `src/components/` (buttons, chips, photo tiles, form fields, segmented controls, screen layout) use those classes. Screens use the components and avoid raw colors such as `zinc-600` or `dark:` classes.

## Why
- One file to change for brand colors before the beta.
- Dark mode comes with every color, so a screen can't forget it.
- Uses Tailwind as it is, with no new dependency.
- A test checks that text colors meet the 4.5:1 contrast minimum in both modes and that every value has a class.

## Consequences
- A new color or size goes in `theme.ts` and gets one line in `globals.css`. The theme test fails if the line is missing.
- The variables are inline in the page, so they apply before any CSS file loads.
- Plain Tailwind sizes (`gap-2`, `p-1`) are still fine for layout. Only colors, text roles, and the tap and gutter sizes are named.
