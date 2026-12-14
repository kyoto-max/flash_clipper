// The three AI chat providers. No DOM injection: we only open or focus their tabs.

export const PROVIDERS = {
  chatgpt: {
    id: 'chatgpt',
    name: 'ChatGPT',
    color: '#10a37f',
    home: 'https://chatgpt.com/',
    match: ['https://chatgpt.com/*', 'https://chat.openai.com/*'],
    prefillUrl: (q) => `https://chatgpt.com/?q=${encodeURIComponent(q)}`,
    prefillNote: 'Prefill the prompt in a new ChatGPT chat. ChatGPT may send it before you paste the image.',
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    color: '#4285f4',
    home: 'https://gemini.google.com/app',
    match: ['https://gemini.google.com/*'],
    prefillUrl: null,
    prefillNote: 'Gemini has no prefill link. Use Copy prompt instead.',
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    color: '#d97757',
    home: 'https://claude.ai/new',
    match: ['https://claude.ai/*'],
    prefillUrl: (q) => `https://claude.ai/new?q=${encodeURIComponent(q)}`,
    prefillNote: 'Prefill the prompt in a new Claude chat.',
  },
};

export const PROVIDER_ORDER = ['chatgpt', 'gemini', 'claude'];

/**
 * With prefillText (and a provider that supports it): opens a new prefilled chat.
 * Otherwise focuses an existing tab for the provider, or opens one.
 * Returns 'opened-prefilled' | 'focused' | 'opened'.
 */
export async function openOrFocus(provider, prefillText = null) {
  if (prefillText && provider.prefillUrl) {
    await chrome.tabs.create({ url: provider.prefillUrl(prefillText), active: true });
    return 'opened-prefilled';
  }

  const current = await chrome.windows.getCurrent();
  const tabs = await chrome.tabs.query({ url: provider.match });
  const tab = tabs.find((t) => t.windowId === current.id) ?? tabs[0];

  if (tab) {
    await chrome.tabs.update(tab.id, { active: true });
    if (tab.windowId !== current.id) await chrome.windows.update(tab.windowId, { focused: true });
    return 'focused';
  }

  await chrome.tabs.create({ url: provider.home, active: true });
  return 'opened';
}
