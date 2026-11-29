/**
 * How a pattern's views are named next to its charts, such as
 * "View A (Jacket)". Showing the view's description with its letter helps
 * avoid reading the wrong part of a chart. Used wherever charts are shown.
 */
export type PatternView = { label: string; name: string };

/**
 * "A" → "View A (Jacket)"; "A, B" → "Views A (Jacket), B (Top)". Unknown
 * letters show alone. maxNameLength shortens long descriptions at a word,
 * such as "Dress, three inches below mid-knee" → "Dress, three inches…", so
 * captions stay short on a phone. The full description is in the views list.
 */
export function viewCaption(
  view: string | null,
  views: PatternView[],
  options: { maxNameLength?: number } = {},
): string | null {
  if (!view) return null;
  const labels = view
    .split(/\s*(?:,|&|\band\b)\s*/i)
    .map((l) => l.trim())
    .filter((l) => l !== "");
  if (labels.length === 0) return null;
  const named = labels.map((label) => {
    const name = views.find((v) => v.label.trim().toLowerCase() === label.toLowerCase())?.name.trim();
    return name ? `${label} (${shorten(name, options.maxNameLength)})` : label;
  });
  return `${labels.length > 1 ? "Views" : "View"} ${named.join(", ")}`;
}

/** Cuts text to at most max characters, at a word, with an ellipsis. */
function shorten(text: string, max?: number): string {
  if (!max || text.length <= max) return text;
  const cut = text.slice(0, max);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(" "), 1));
  return `${atWord.replace(/[\s,;:–-]+$/, "")}…`;
}
