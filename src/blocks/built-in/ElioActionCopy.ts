import type { ElioBlockInstance } from '../ElioBlock'

export const ElioActionCopy: ElioBlockInstance = {
  manifest: {
    id: 'elio-action-copy',
    name: 'Copy',
    description: 'Copy text to clipboard',
    icon: '📋',
    category: 'action',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [],
  },
  async execute(inputs, _ctx) {
    const text = (inputs.text as string) ?? ''
    if (!text) return {}
    await navigator.clipboard.writeText(text).catch(() => {})
    try {
      chrome.runtime.sendMessage({
        type: 'CLIPBOARD_LOG',
        text,
        url: location.href,
      })
    } catch { /* ignore */ }
    return {}
  },
}
