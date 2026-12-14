// User preferences, saved in chrome.storage.local so they survive restarts.

export const DEFAULT_TEMPLATE =
  'Look at this screenshot and tell me the exact UI location, menu path, button, or setting to reach [TARGET]. Be concise and step-by-step.';

const DEFAULTS = {
  provider: 'claude',
  template: DEFAULT_TEMPLATE,
  target: '',
  prefill: { chatgpt: false, claude: true, gemini: false },
};

export async function loadSettings() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  return { ...stored, prefill: { ...DEFAULTS.prefill, ...stored.prefill } };
}

export function saveSettings(partial) {
  return chrome.storage.local.set(partial);
}

export function buildPrompt(template, target) {
  const t = target.trim();
  if (template.includes('[TARGET]')) {
    return template.replaceAll('[TARGET]', t || 'the feature I am looking for');
  }
  return t ? `${template}\n\nTarget: ${t}` : template;
}
