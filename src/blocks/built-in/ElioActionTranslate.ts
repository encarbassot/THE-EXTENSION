import type { ElioBlockInstance } from '../ElioBlock'

export const ElioActionTranslate: ElioBlockInstance = {
  manifest: {
    id: 'elio-action-translate',
    name: 'Translate',
    description: 'Translate selected text with Google Translate',
    icon: '⇄',
    category: 'action',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [],
  },
  async execute(inputs, _ctx) {
    const text = (inputs.text as string)?.trim() ?? ''
    if (!text) return {}
    const url = `https://translate.google.com/?sl=auto&tl=en&text=${encodeURIComponent(text)}&op=translate`
    chrome.runtime.sendMessage({ type: 'OPEN_TAB', payload: { url } })
    return {}
  },
}
