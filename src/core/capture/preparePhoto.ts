import { photoSettings } from "./photoSettings";
import { encodeWithinBudget, fitWithin, type Size } from "./photoSizing";

/** A photo ready to upload: the resized JPEG and its thumbnail. */
export type PreparedPhoto = {
  photo: Blob;
  thumbnail: Blob;
  width: number;
  height: number;
};

/**
 * Resizes a photo from the camera or photo library in the browser, before
 * upload (decision 0004). Returns a JPEG about 1600 px on the long side and
 * a thumbnail of about 30 KB. Works on the phone; nothing leaves it here.
 *
 * Safari and Chrome apply the photo's rotation (EXIF orientation) when
 * drawing it, so portrait photos stay upright.
 */
export async function preparePhoto(file: Blob): Promise<PreparedPhoto> {
  const image = await loadImage(file);
  try {
    const size = fitWithin({ width: image.naturalWidth, height: image.naturalHeight }, photoSettings.longSide);
    const canvas = drawToCanvas(image, size);
    const photo = await toJpeg(canvas, photoSettings.quality);
    const thumbnail = await makeThumbnail(canvas);
    return { photo, thumbnail, width: size.width, height: size.height };
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

async function makeThumbnail(source: HTMLCanvasElement): Promise<Blob> {
  let longSide: number = photoSettings.thumbnailLongSide;
  let result: Awaited<ReturnType<typeof encodeWithinBudget>> | null = null;
  // Lower the quality first, then the size, until the thumbnail fits.
  for (let attempt = 0; attempt < 3; attempt++) {
    const canvas = drawToCanvas(source, fitWithin({ width: source.width, height: source.height }, longSide));
    result = await encodeWithinBudget(
      (quality) => toJpeg(canvas, quality),
      photoSettings.thumbnailQualities,
      photoSettings.thumbnailMaxBytes,
    );
    if (result.fits) break;
    longSide = Math.round(longSide * 0.75);
  }
  return result!.blob;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      URL.revokeObjectURL(image.src);
      reject(new Error("This photo couldn't be opened. Try another one."));
    };
    image.src = URL.createObjectURL(file);
  });
}

function drawToCanvas(source: CanvasImageSource, size: Size): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't resize photos.");
  // White behind any transparent parts, since JPEG has no transparency.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The photo couldn't be saved as JPEG."))),
      "image/jpeg",
      quality,
    );
  });
}
