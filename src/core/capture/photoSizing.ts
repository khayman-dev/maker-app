/**
 * Pure helpers for resizing photos. No browser APIs, so they can be tested
 * on their own. The browser part is in preparePhoto.ts.
 */

export type Size = { width: number; height: number };

/**
 * The size that fits within `longSide` on its longer edge, keeping the
 * shape. Never makes a photo larger than it is.
 */
export function fitWithin(size: Size, longSide: number): Size {
  const { width, height } = size;
  if (width <= 0 || height <= 0) throw new Error("Photo has no size.");
  const scale = Math.min(1, longSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Encodes at each quality in turn and returns the first result that fits
 * in `maxBytes`. If none fits, returns the smallest result, with `fits`
 * false, so the caller can try a smaller size.
 */
export async function encodeWithinBudget(
  encode: (quality: number) => Promise<Blob>,
  qualities: readonly number[],
  maxBytes: number,
): Promise<{ blob: Blob; quality: number; fits: boolean }> {
  if (qualities.length === 0) throw new Error("No qualities to try.");
  let smallest: { blob: Blob; quality: number } | null = null;
  for (const quality of qualities) {
    const blob = await encode(quality);
    if (blob.size <= maxBytes) return { blob, quality, fits: true };
    if (!smallest || blob.size < smallest.blob.size) smallest = { blob, quality };
  }
  return { ...smallest!, fits: false };
}
