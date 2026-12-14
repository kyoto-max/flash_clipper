# Flash Clipper

A personal Chrome extension (Manifest V3) for finding things in unfamiliar UIs. Capture the
current tab into memory, add a reusable "where is [TARGET]?" prompt, and hand both to ChatGPT,
Gemini or Claude. Screenshots are never saved to disk.

## Load it

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this `flash_clipper` folder.
4. Pin the extension and click its icon to open the side panel.
5. Optional: open the extension's **Details** and check that **Site access** is **On all sites**.
   The Capture button needs this.

After editing code, click the reload icon on the extension card, then close and reopen the side panel.

## Daily use

1. On the page you're exploring, press **Alt+Shift+S** (Option+Shift+S on Mac). The side panel
   opens and the screenshot appears in it. You can also click **Capture tab** in the panel.
2. Optional: click **Crop**, drag a box over the screenshot, then click **Apply**.
3. Type what you're looking for (e.g. "API key settings"). Press Enter or click **Send to …**.
4. The image is copied to the clipboard and the chat opens.
   - **Prefill on** (Claude by default): a new chat opens with your prompt already typed. Press
     ⌘V to attach the image, then Enter.
   - **Prefill off / Gemini**: the existing chat tab is focused, or a new one opens. Press ⌘V to
     attach the image, then click **Copy prompt** and paste it.

To change the shortcut, click **change** next to it in the panel, or go to
`chrome://extensions/shortcuts`.

## Files

```
manifest.json       Permissions, side panel, shortcut
background.js       Service worker: toolbar click → panel; shortcut → open panel + capture
sidepanel.html/css/js   Panel UI (sidepanel.js only connects the DOM to lib/)
lib/capture.js      captureVisibleTab, restricted-page checks, downscaling
lib/image.js        Blob/data URL helpers, crop and resize (OffscreenCanvas)
lib/crop.js         Drag-to-select on the preview
lib/clipboard.js    Copy image / text (runs in the panel; no offscreen document needed)
lib/providers.js    ChatGPT / Gemini / Claude URLs; open-or-focus tab
lib/settings.js     Preferences in chrome.storage.local; prompt building
lib/store.js        Current screenshot in chrome.storage.session (memory only)
icons/              Toolbar icons
```

## Where data lives

| Data | Where | Persists? |
|---|---|---|
| Provider, template, last target, prefill toggles | `chrome.storage.local` | Yes |
| Current screenshot | `chrome.storage.session` (in memory) | Until you click Clear or quit Chrome |

The extension never uses `chrome.downloads` and never writes image files.

## Debugging

- **Service worker logs**: on `chrome://extensions`, click the **service worker** link on the
  Flash Clipper card. Shortcut captures log here.
- **Side panel logs**: right-click inside the panel and choose **Inspect**.
- **Stored state**: in either DevTools console, run
  `chrome.storage.session.get(null).then(console.log)` or `chrome.storage.local.get(null).then(console.log)`.

## Known limitations

- Chrome blocks captures of `chrome://` pages, the Chrome Web Store and other extensions' pages.
  The panel shows an error for these.
- `file://` pages need **Allow access to file URLs** turned on in the extension's details.
- Only the visible part of the page is captured. There is no full-page scrolling capture.
- The `?q=` prefill links for ChatGPT and Claude are undocumented and may change. ChatGPT may
  send the prompt immediately, before the image is attached, which is why its prefill is off by
  default.
- You still press ⌘V yourself in the chat. Attaching the image automatically would mean
  injecting code into those sites, which breaks when they change.
- Each capture replaces the previous one. There is no history.
