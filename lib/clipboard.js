// Clipboard writes run directly in the side panel (a focused document after a click),
// so no offscreen document is needed.

import { toPngBlob } from './image.js';

export function copyImage(dataUrl) {
  // Passing a Promise keeps the write inside the click's user activation.
  return navigator.clipboard.write([new ClipboardItem({ 'image/png': toPngBlob(dataUrl) })]);
}

export function copyText(text) {
  return navigator.clipboard.writeText(text);
}
