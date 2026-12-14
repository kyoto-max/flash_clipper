// Captures the visible part of a tab into memory (a data URL). Never touches disk.

import { shrink } from './image.js';

const MAX_WIDTH = 2400; // Retina captures get large; this keeps text readable for vision models.
const MAX_BYTES = 4 * 1024 * 1024; // storage.session holds ~10 MB in total.

const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'chrome-untrusted://',
  'chrome-search://',
  'devtools://',
  'edge://',
  'about:',
  'view-source:',
  'https://chromewebstore.google.com/',
  'https://chrome.google.com/webstore',
];

const RESTRICTED_MESSAGE =
  "Chrome doesn't let extensions capture this page (browser pages like chrome://, the Web Store, and some built-in views are blocked). Switch to a normal website tab and try again.";

export function restrictedReason(url) {
  if (!url) return null; // URL unknown: let Chrome decide and translate its error.
  return RESTRICTED_PREFIXES.some((p) => url.startsWith(p)) ? RESTRICTED_MESSAGE : null;
}

function friendlyError(err) {
  const msg = String(err?.message || err);
  if (/chrome:\/\/|chrome-extension|cannot be scripted|Cannot access contents|webstore|devtools/i.test(msg)) {
    return RESTRICTED_MESSAGE;
  }
  if (/file:\/\//i.test(msg)) {
    return 'To capture local files, enable "Allow access to file URLs" for Flash Clipper in chrome://extensions.';
  }
  if (/MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND/i.test(msg)) {
    return 'Capturing too fast. Wait a moment and try again.';
  }
  if (/activeTab|permission/i.test(msg)) {
    return "Flash Clipper doesn't have permission to capture this tab. Check that site access is set to \"On all sites\" in the extension's details.";
  }
  return `Capture failed: ${msg}`;
}

/**
 * Captures the given tab's visible area.
 * captureVisibleTab is called synchronously (before any await) so callers can
 * pair it with other gesture-bound calls such as sidePanel.open().
 */
export function captureTab(tab) {
  if (!tab) return Promise.reject(new Error('No active tab found.'));
  const reason = restrictedReason(tab.url);
  if (reason) return Promise.reject(new Error(reason));

  const shot = chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });

  return shot.then(
    async (rawDataUrl) => {
      const { dataUrl, width, height } = await shrink(rawDataUrl, { maxWidth: MAX_WIDTH, maxBytes: MAX_BYTES });
      return {
        dataUrl,
        width,
        height,
        title: tab.title || '',
        url: tab.url || '',
        capturedAt: Date.now(),
      };
    },
    (err) => {
      throw new Error(friendlyError(err));
    }
  );
}
