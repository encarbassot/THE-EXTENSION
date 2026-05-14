import type { ElioBlockInstance } from '../ElioBlock'

export const ElioTriggerTextSelect: ElioBlockInstance = {
  manifest: {
    id: 'elio-trigger-text-select',
    name: 'Text Selected',
    description: 'Fires when the user right-clicks on selected text',
    icon: '✦',
    category: 'trigger',
    color: '#a855f7',
    inputs: [],
    outputs: [
      { id: 'text',      name: 'Text',       type: 'text' },
      { id: 'url',       name: 'Page URL',   type: 'url'  },
      { id: 'pageTitle', name: 'Page Title', type: 'text' },
    ],
  },
  async execute(_inputs, _ctx) {
    // Data is injected externally by ContextMenuEnhancer before execution
    return {}
  },
}
