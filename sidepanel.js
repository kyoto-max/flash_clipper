// Side panel UI wiring. Logic lives in lib/; this file only connects it to the DOM.

import { PROVIDERS, PROVIDER_ORDER, openOrFocus } from './lib/providers.js';
import { loadSettings, saveSettings, buildPrompt, DEFAULT_TEMPLATE } from './lib/settings.js';
import { captureTab } from './lib/capture.js';
import { getCaptureState, saveCapture, clearCapture } from './lib/store.js';
import { copyImage, copyText } from './lib/clipboard.js';
import { cropDataUrl } from './lib/image.js';
import { createCropper } from './lib/crop.js';

const $ = (id) => document.getElementById(id);
const el = {
  statusDot: $('statusDot'),
  statusText: $('statusText'),
  providers: $('providers'),
  openProvider: $('openProvider'),
  shortcutKbd: $('shortcutKbd'),
  changeShortcut: $('changeShortcut'),
  captureBtn: $('captureBtn'),
  cropBtn: $('cropBtn'),
  clearBtn: $('clearBtn'),
  emptyState: $('emptyState'),
  stage: $('stage'),
  preview: $('preview'),
  cropBar: $('cropBar'),
  cropApply: $('cropApply'),
  cropCancel: $('cropCancel'),
  captureMeta: $('captureMeta'),
  targetInput: $('targetInput'),
  templateInput: $('templateInput'),
  resetTemplate: $('resetTemplate'),
  promptPreview: $('promptPreview'),
  prefillToggle: $('prefillToggle'),
  prefillLabel: $('prefillLabel'),
  sendBtn: $('sendBtn'),
  copyPromptBtn: $('copyPromptBtn'),
  copyImageBtn: $('copyImageBtn'),
  status: $('status'),
};

const PASTE_KEY = /Mac/i.test(navigator.userAgentData?.platform ?? navigator.platform) ? '⌘V' : 'Ctrl+V';

const state = {
  settings: null,
  capture: null, // { dataUrl, width, height, title, url, capturedAt }
  cropper: null,
};

init().catch((err) => {
  console.error('[flash-clipper] init failed:', err);
  setStatus(`Failed to load: ${err.message}`, 'error');
});

async function init() {
  state.settings = await loadSettings();
  if (!PROVIDERS[state.settings.provider]) state.settings.provider = 'claude';

  const { capture, captureError } = await getCaptureState();
  state.capture = capture;

  buildProviderButtons();
  el.targetInput.value = state.settings.target;
  el.templateInput.value = state.settings.template;
  renderProvider();
  renderPrompt();
  renderCapture();
  renderShortcut();

  // Show an error from a shortcut capture that happened just before the panel opened.
  if (captureError && Date.now() - captureError.at < 10_000) setStatus(captureError.message, 'error');

  bindEvents();
  chrome.storage.onChanged.addListener(onStorageChanged);
}

// ---------- Rendering ----------

function currentProvider() {
  return PROVIDERS[state.settings.provider];
}

function currentPrompt() {
  return buildPrompt(state.settings.template, state.settings.target);
}

function buildProviderButtons() {
  el.providers.replaceChildren(
    ...PROVIDER_ORDER.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.id = id;
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = PROVIDERS[id].color;
      b.append(dot, PROVIDERS[id].name);
      return b;
    })
  );
}

function renderProvider() {
  const p = currentProvider();
  el.statusDot.style.background = p.color;
  el.statusText.textContent = p.name;
  for (const b of el.providers.children) b.setAttribute('aria-pressed', String(b.dataset.id === p.id));
  el.sendBtn.textContent = `Send to ${p.name}`;
  el.openProvider.textContent = `Open ${p.name}`;

  const supported = Boolean(p.prefillUrl);
  el.prefillToggle.disabled = !supported;
  el.prefillToggle.checked = supported && Boolean(state.settings.prefill[p.id]);
  el.prefillLabel.textContent = p.prefillNote;
  el.prefillToggle.closest('.check').classList.toggle('disabled', !supported);
}

function renderPrompt() {
  el.promptPreview.textContent = currentPrompt();
}

function renderCapture() {
  const cap = state.capture;
  const has = Boolean(cap);
  el.emptyState.hidden = has;
  el.stage.hidden = !has;
  el.cropBtn.disabled = !has;
  el.clearBtn.disabled = !has;
  el.copyImageBtn.disabled = !has;
  if (has) {
    el.preview.src = cap.dataUrl;
    el.captureMeta.textContent = `${cap.width}×${cap.height}${cap.title ? ' · ' + cap.title : ''}`;
    el.captureMeta.title = cap.url || '';
  } else {
    el.preview.removeAttribute('src');
    el.captureMeta.textContent = '';
  }
}

async function renderShortcut() {
  const commands = await chrome.commands.getAll();
  const shortcut = commands.find((c) => c.name === 'capture-tab')?.shortcut;
  el.shortcutKbd.textContent = shortcut || 'not set';
}

let statusTimer;
function setStatus(message, kind = '') {
  clearTimeout(statusTimer);
  el.status.textContent = message;
  el.status.className = `status ${kind}`;
  if (kind === 'ok') statusTimer = setTimeout(() => setStatus(''), 12_000);
}

// ---------- Events ----------

function bindEvents() {
  el.providers.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.dataset.id;
    if (!id || id === state.settings.provider) return;
    state.settings.provider = id;
    saveSettings({ provider: id });
    renderProvider();
  });

  el.openProvider.addEventListener('click', () =>
    run(async () => {
      const p = currentProvider();
      const result = await openOrFocus(p);
      setStatus(`${result === 'focused' ? 'Switched to' : 'Opened'} ${p.name}.`, 'ok');
    })
  );

  el.changeShortcut.addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

  el.captureBtn.addEventListener('click', doCapture);
  el.clearBtn.addEventListener('click', () => run(async () => {
    exitCrop();
    await clearCapture();
    setStatus('Screenshot cleared.');
  }));

  el.cropBtn.addEventListener('click', () => (state.cropper ? exitCrop() : enterCrop()));
  el.cropCancel.addEventListener('click', exitCrop);
  el.cropApply.addEventListener('click', applyCrop);

  el.targetInput.addEventListener('input', () => {
    state.settings.target = el.targetInput.value;
    renderPrompt();
    saveDebounced({ target: state.settings.target });
  });
  el.targetInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') send();
  });

  el.templateInput.addEventListener('input', () => {
    state.settings.template = el.templateInput.value;
    renderPrompt();
    saveDebounced({ template: state.settings.template });
  });
  el.resetTemplate.addEventListener('click', () => {
    state.settings.template = DEFAULT_TEMPLATE;
    el.templateInput.value = DEFAULT_TEMPLATE;
    renderPrompt();
    saveSettings({ template: DEFAULT_TEMPLATE });
  });

  el.prefillToggle.addEventListener('change', () => {
    state.settings.prefill = { ...state.settings.prefill, [state.settings.provider]: el.prefillToggle.checked };
    saveSettings({ prefill: state.settings.prefill });
  });

  el.sendBtn.addEventListener('click', send);
  el.copyPromptBtn.addEventListener('click', () => run(async () => {
    await copyText(currentPrompt());
    setStatus(`Prompt copied. Press ${PASTE_KEY} in the chat to paste it.`, 'ok');
  }));
  el.copyImageBtn.addEventListener('click', () => run(async () => {
    await copyImage(state.capture.dataUrl);
    setStatus(`Image copied. Press ${PASTE_KEY} in the chat to attach it.`, 'ok');
  }));
}

function onStorageChanged(changes, area) {
  if (area !== 'session') return;

  if ('capture' in changes) {
    const next = changes.capture.newValue ?? null;
    const prev = changes.capture.oldValue ?? null;
    exitCrop();
    state.capture = next;
    renderCapture();
    if (next && prev && prev.capturedAt === next.capturedAt) {
      setStatus(`Cropped to ${next.width}×${next.height}.`, 'ok');
    } else if (next) {
      setStatus(`Captured “${truncate(next.title || 'tab', 40)}”.`, 'ok');
    }
  }

  if (changes.captureError?.newValue) setStatus(changes.captureError.newValue.message, 'error');
}

let saveTimer;
let pendingSave = {};
function saveDebounced(partial) {
  pendingSave = { ...pendingSave, ...partial };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveSettings(pendingSave);
    pendingSave = {};
  }, 300);
}

// ---------- Actions ----------

/** Runs an action and reports any error in the status line. */
async function run(fn) {
  try {
    await fn();
  } catch (err) {
    console.error('[flash-clipper]', err);
    setStatus(err.message || String(err), 'error');
  }
}

async function doCapture() {
  if (el.captureBtn.disabled) return;
  el.captureBtn.disabled = true;
  await run(async () => {
    const win = await chrome.windows.getCurrent();
    const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
    const capture = await captureTab(tab);
    await saveCapture(capture); // the panel re-renders via storage.onChanged
  });
  // captureVisibleTab allows ~2 calls/second.
  setTimeout(() => (el.captureBtn.disabled = false), 600);
}

function enterCrop() {
  if (!state.capture) return;
  state.cropper = createCropper(el.stage, el.preview);
  el.cropBar.hidden = false;
  el.cropBtn.textContent = 'Cancel crop';
}

function exitCrop() {
  state.cropper?.destroy();
  state.cropper = null;
  el.cropBar.hidden = true;
  el.cropBtn.textContent = 'Crop';
}

async function applyCrop() {
  const rect = state.cropper?.getRect();
  if (!rect) {
    setStatus('Drag on the screenshot to select an area first.', 'error');
    return;
  }
  await run(async () => {
    const cropped = await cropDataUrl(state.capture.dataUrl, rect);
    await saveCapture({ ...state.capture, ...cropped });
  });
}

async function send() {
  const p = currentProvider();
  const prompt = currentPrompt();
  const prefill = Boolean(p.prefillUrl && state.settings.prefill[p.id]);
  const hasImage = Boolean(state.capture);

  await run(async () => {
    // Clipboard first, while the panel still has focus and the click's user activation.
    if (hasImage) await copyImage(state.capture.dataUrl);
    else await copyText(prompt);

    const result = await openOrFocus(p, prefill ? prompt : null);
    const where = result === 'focused' ? `Switched to ${p.name}` : `Opened ${p.name}`;

    let msg;
    if (hasImage && prefill) {
      msg = `Image copied. A new ${p.name} chat has your prompt. Press ${PASTE_KEY} to attach the image, then Enter.`;
    } else if (hasImage) {
      msg = `Image copied. ${where}. Press ${PASTE_KEY} to attach it, then click Copy prompt and paste the prompt.`;
    } else if (prefill) {
      msg = `A new ${p.name} chat has your prompt (no screenshot attached).`;
    } else {
      msg = `Prompt copied. ${where}. Press ${PASTE_KEY} to paste it.`;
    }
    setStatus(msg, 'ok');
  });
}

function truncate(s, n) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
