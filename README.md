# Flash Clipper

A Chrome extension for finding things in unfamiliar apps. Press a shortcut to capture the current tab, type what you're looking for, and send the screenshot and a ready-made prompt to **ChatGPT**, **Claude** or **Gemini**.

- Screenshots are held in memory only. Nothing is saved to disk, and nothing is uploaded until you paste it into a chat yourself.
- The prompt template is reusable, so you stop retyping "where do I find X in this UI?".
- Works with the chat sites you already use. It doesn't inject anything into their pages.


## Requirements

- Chrome 116 or newer (or another Chromium browser that supports the side panel API, such as Brave or Edge)

## Install

The extension isn't on the Chrome Web Store, so you load it from source.

1. Get the code, either way:
   - `git clone https://github.com/kyoto-max/flash-clipper.git`
   - or click **Code → Download ZIP** on GitHub and unzip it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Click the puzzle-piece icon in the toolbar and pin **Flash Clipper**.
6. Open the extension's **Details** and check that **Site access** is **On all sites**. The Capture button needs this.

To update later, pull or download the latest code, then click the reload icon on the extension's card in `chrome://extensions` and reopen the side panel.

## How to use

1. Go to the page you're exploring.
2. Press **Alt+Shift+S** (**Option+Shift+S** on Mac). The side panel opens and the screenshot appears in it. You can also click the toolbar icon, then **Capture tab**.
3. Optional: click **Crop**, drag a box over the part you care about, then click **Apply**.
4. Pick **ChatGPT**, **Gemini** or **Claude**.
5. Type what you're looking for, for example `API key settings`.
6. Press Enter or click **Send to …**. This copies the image to your clipboard and opens the chat.
7. Paste the image with **Cmd+V** (**Ctrl+V** on Windows/Linux), then send.

How the prompt reaches the chat depends on the provider:

| Provider | What happens when you click Send |
|---|---|
| Claude | Opens a new chat with your prompt already typed (prefill is on by default). Paste the image, then press Enter. |
| ChatGPT | Switches to your open ChatGPT tab, or opens one. Paste the image, then click **Copy prompt** and paste that too. Prefill is available but off by default, because ChatGPT may send the prompt before you've pasted the image. |
| Gemini | Switches to your open Gemini tab, or opens one. Paste the image, then click **Copy prompt** and paste that too. Gemini has no prefill link. |

Other buttons:

- **Copy prompt** copies only the prompt text.
- **Copy image** copies only the screenshot.
- **Clear** discards the current screenshot.
- **Open Claude / ChatGPT / Gemini** switches to that chat without sending anything.

### Prompt template

Open **Edit prompt template** to change the prompt. `[TARGET]` is replaced with whatever you typed in "What are you looking for?". The default is:

> Look at this screenshot and tell me the exact UI location, menu path, button, or setting to reach [TARGET]. Be concise and step-by-step.

Your provider, template, last target and prefill choices are saved and survive restarts.

### Changing the shortcut

Click **Edit** next to the shortcut in the panel, or go to `chrome://extensions/shortcuts`. If the shortcut does nothing, another app or extension probably owns it. Pick a different one there.

## Privacy

- The screenshot lives in `chrome.storage.session`, which is memory only. It's discarded when you click **Clear** or quit the browser.
- The extension never uses `chrome.downloads` and never writes image files.
- Nothing is sent anywhere by the extension. The image leaves your machine only when you paste it into a chat.
- There is no analytics, no tracking and no network code of its own. It only opens the chat sites' normal pages.

## Permissions

| Permission | Why it's needed |
|---|---|
| `activeTab` | Capture the current tab when you use the shortcut. |
| Site access (`<all_urls>`) | Capture from the panel's button after you've clicked around, and find your already-open chat tabs. Chrome only grants `activeTab` for the toolbar icon or a shortcut, not for buttons inside the side panel. |
| `sidePanel` | Show the panel next to the page. |
| `storage` | Save your settings and hold the screenshot in memory. |

## Troubleshooting

**"Chrome doesn't let extensions capture this page."** Chrome blocks `chrome://` pages, the Web Store and other extensions' pages. Switch to a normal website tab.

**Local files (`file://`) fail to capture.** In the extension's **Details**, turn on **Allow access to file URLs**.

**The shortcut doesn't open the panel.** Check `chrome://extensions/shortcuts` for conflicts. Make sure you're on a normal page, not a `chrome://` page.

**The panel can't capture, or says it lacks permission.** Set **Site access** to **On all sites** in the extension's **Details**.

**"Capturing too fast."** Chrome allows about two captures per second. Wait a moment and try again.

**The Claude or ChatGPT prefill stopped working.** Those `?q=` links are unofficial and may change. Untick the prefill checkbox in the panel and use **Copy prompt** instead.

**Nothing pastes into the chat.** Click inside the message box first, then press Cmd+V / Ctrl+V.

## Development

Plain JavaScript with no build step and no dependencies. Edit a file, reload the extension card, and reopen the panel.

```
manifest.json            Permissions, side panel, shortcut
background.js            Service worker: toolbar click → panel; shortcut → open panel + capture
sidepanel.html/css/js    Panel UI (sidepanel.js only connects the DOM to lib/)
lib/capture.js           captureVisibleTab, restricted-page checks, downscaling
lib/image.js             Data URL/blob helpers, crop and resize (OffscreenCanvas)
lib/crop.js              Drag-to-select on the preview
lib/clipboard.js         Copy image / text
lib/providers.js         ChatGPT / Gemini / Claude URLs; open-or-focus tab
lib/settings.js          Preferences in chrome.storage.local; prompt building
lib/store.js             Current screenshot in chrome.storage.session
icons/                   Toolbar icons
```

Debugging:

- **Service worker logs:** on `chrome://extensions`, click the **service worker** link on the Flash Clipper card. Shortcut captures log here.
- **Side panel logs:** right-click inside the panel and choose **Inspect**.
- **Stored state:** run `chrome.storage.session.get(null).then(console.log)` or `chrome.storage.local.get(null).then(console.log)` in either console.

## Limitations

- Only the visible part of the page is captured. There is no full-page scrolling capture.
- You paste the image into the chat yourself. Attaching it automatically would mean injecting code into those sites, which breaks whenever they change.
- Each capture replaces the previous one. There is no history.
- Very large captures are downscaled (max 2400 px wide) to fit in memory storage.


