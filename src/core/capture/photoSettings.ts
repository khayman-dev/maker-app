/**
 * Photo sizes for upload (decision 0004, architecture Section 7).
 * The phone resizes before upload. The full-size original stays on the phone.
 */
export const photoSettings = {
  /** Long side of the uploaded photo. Keeps sleeve text and charts readable. */
  longSide: 1600,
  /** JPEG quality for the uploaded photo, from 0 to 1. */
  quality: 0.85,
  /** Long side of the thumbnail, for the photo grid and the offline copy. */
  thumbnailLongSide: 400,
  /** Largest thumbnail file, in bytes (about 30 KB). */
  thumbnailMaxBytes: 30_000,
  /** JPEG qualities tried in turn until the thumbnail fits. */
  thumbnailQualities: [0.75, 0.65, 0.55, 0.45, 0.35] as const,
} as const;
