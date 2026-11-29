/**
 * How a pattern's views are named next to its charts, such as
 * "View A (Jacket)". Showing the view's description with its letter helps
 * avoid reading the wrong part of a chart. Used wherever charts are shown.
 */
export type PatternView = { label: string; name: string };

/** "A" → "View A (Jacket)"; "A, B" → "Views A (Jacket), B (Top)". Unknown letters show alone. */
export function viewCaption(view: string | null, views: PatternView[]): string | null {
  if (!view) return null;
  const labels = view
    .split(/\s*(?:,|&|\band\b)\s*/i)
    .map((l) => l.trim())
    .filter((l) => l !== "");
  if (labels.length === 0) return null;
  const named = labels.map((label) => {
    const name = views.find((v) => v.label.trim().toLowerCase() === label.toLowerCase())?.name.trim();
    return name ? `${label} (${name})` : label;
  });
  return `${labels.length > 1 ? "Views" : "View"} ${named.join(", ")}`;
}
