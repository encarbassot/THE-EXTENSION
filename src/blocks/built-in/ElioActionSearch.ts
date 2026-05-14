import type { ElioBlockInstance } from '../ElioBlock'

export const ElioActionSearch: ElioBlockInstance = {
  manifest: {
    id: 'elio-action-search',
    name: 'Search',
    description: 'Search selected text on Google',
    icon: '🔍',
    category: 'action',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [],
  },
  async execute(inputs, _ctx) {
    const text = (inputs.text as string)?.trim() ?? ''
    if (!text) return {}
    const url = `https://www.google.com/search?q=${encodeURIComponent(text)}`
    chrome.runtime.sendMessage({ type: 'OPEN_TAB', payload: { url } })
    return {}
  },
}
