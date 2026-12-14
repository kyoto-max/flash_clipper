// The current screenshot lives in chrome.storage.session: in memory only, never written
// to disk, cleared when Chrome quits. Both the service worker and the panel write here;
// the panel re-renders from storage.onChanged.

export function getCaptureState() {
  return chrome.storage.session.get({ capture: null, captureError: null });
}

export async function saveCapture(capture) {
  try {
    await chrome.storage.session.set({ capture, captureError: null });
  } catch (err) {
    throw new Error(`Screenshot too large to keep in memory (${err.message}).`);
  }
}

export function saveCaptureError(message) {
  return chrome.storage.session.set({ captureError: { message, at: Date.now() } });
}

export function clearCapture() {
  return chrome.storage.session.remove(['capture', 'captureError']);
}
