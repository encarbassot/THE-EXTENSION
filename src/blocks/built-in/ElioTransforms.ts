import type { ElioBlockInstance } from '../ElioBlock'

export const ElioTransformUppercase: ElioBlockInstance = {
  manifest: {
    id: 'elio-transform-uppercase',
    name: 'Uppercase',
    description: 'Convert text to uppercase',
    icon: 'AA',
    category: 'transform',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [{ id: 'text', name: 'Text', type: 'text' }],
  },
  async execute(inputs, _ctx) {
    return { text: ((inputs.text as string) ?? '').toUpperCase() }
  },
}

export const ElioTransformTrim: ElioBlockInstance = {
  manifest: {
    id: 'elio-transform-trim',
    name: 'Trim',
    description: 'Remove leading/trailing whitespace',
    icon: '⇥',
    category: 'transform',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [{ id: 'text', name: 'Text', type: 'text' }],
  },
  async execute(inputs, _ctx) {
    return { text: ((inputs.text as string) ?? '').trim() }
  },
}
