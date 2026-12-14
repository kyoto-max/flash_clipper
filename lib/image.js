// Image helpers that work in both the service worker and the side panel
// (no DOM: uses fetch, createImageBitmap and OffscreenCanvas).

export async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return `data:${blob.type};base64,${btoa(binary)}`;
}

function bitmapToCanvas(bitmap, width = bitmap.width, height = bitmap.height) {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

/** Returns a PNG blob (the only image type the async clipboard reliably accepts). */
export async function toPngBlob(dataUrl) {
  const blob = await dataUrlToBlob(dataUrl);
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob);
  const png = await bitmapToCanvas(bitmap).convertToBlob({ type: 'image/png' });
  bitmap.close();
  return png;
}

/** Scales the image down to maxWidth; switches to JPEG if the PNG is still too large. */
export async function shrink(dataUrl, { maxWidth, maxBytes }) {
  const blob = await dataUrlToBlob(dataUrl);
  const bitmap = await createImageBitmap(blob);
  const { width, height } = bitmap;

  if (width <= maxWidth && blob.size <= maxBytes) {
    bitmap.close();
    return { dataUrl, width, height };
  }

  const scale = Math.min(1, maxWidth / width);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const canvas = bitmapToCanvas(bitmap, w, h);
  bitmap.close();

  let out = await canvas.convertToBlob({ type: 'image/png' });
  if (out.size > maxBytes) out = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
  return { dataUrl: await blobToDataUrl(out), width: w, height: h };
}

/** Crops to a rectangle given in natural (full-resolution) pixel coordinates. */
export async function cropDataUrl(dataUrl, rect) {
  const blob = await dataUrlToBlob(dataUrl);
  const bitmap = await createImageBitmap(blob, rect.x, rect.y, rect.width, rect.height);
  const png = await bitmapToCanvas(bitmap).convertToBlob({ type: 'image/png' });
  bitmap.close();
  return { dataUrl: await blobToDataUrl(png), width: rect.width, height: rect.height };
}
