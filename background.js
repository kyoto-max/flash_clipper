// Service worker: opens the side panel and handles the capture shortcut.
// It keeps no state in globals (MV3 workers sleep); everything lives in chrome.storage.

import { captureTab } from './lib/capture.js';
import { saveCapture, saveCaptureError } from './lib/store.js';

// Clicking the toolbar icon opens the side panel.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error('[flash-clipper] setPanelBehavior failed:', err));

chrome.commands.onCommand.addListener((command, tab) => {
  if (command !== 'capture-tab') return;

  if (!tab) {
    // Rare: the shortcut fired with no tab context (e.g. focus was in DevTools).
    chrome.tabs
      .query({ active: true, lastFocusedWindow: true })
      .then(([active]) => (active ? runCapture(active, false) : saveCaptureError('No active tab to capture.')));
    return;
  }

  runCapture(tab, true);
});

/**
 * Starts the capture and (optionally) opens the panel in the same synchronous turn,
 * so Chrome still treats sidePanel.open() as a response to the keypress.
 */
function runCapture(tab, openPanel) {
  const pending = captureTab(tab); // captureVisibleTab is called synchronously inside

  if (openPanel) {
    chrome.sidePanel
      .open({ windowId: tab.windowId })
      .catch((err) => console.warn('[flash-clipper] Could not open side panel:', err));
  }

  pending
    .then((capture) => saveCapture(capture))
    .then(() => console.log('[flash-clipper] Captured tab', tab.id))
    .catch((err) => {
      console.warn('[flash-clipper] Capture failed:', err);
      saveCaptureError(err.message);
    });
}
