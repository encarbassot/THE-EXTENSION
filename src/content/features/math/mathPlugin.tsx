import { evaluate } from 'mathjs'
import { MathMode } from './MathMode'
import type { OmnibarPlugin, PluginRenderProps } from '../../../omnibar/OmnibarPlugin'

function tryEval(query: string): boolean {
  if (!/[0-9]/.test(query)) return false
  try {
    const r = evaluate(query.trim())
    if (typeof r === 'number' && isFinite(r)) return true
  } catch { /* */ }
  try {
    const normalized = query.trim().replace(/(\d),(\d)/g, '$1.$2')
    const r = evaluate(normalized)
    if (typeof r === 'number' && isFinite(r)) return true
  } catch { /* */ }
  return false
}

export const mathPlugin: OmnibarPlugin = {
  id: 'math',
  icon: '∑',
  label: 'Math',
  desc: 'evaluate expressions  ·  prefix =',
  layout: 'normal',

  match(query) {
    if (!query) return 0
    if (query.startsWith('=')) return 1
    return tryEval(query) ? 0.9 : 0
  },

  getActivationQuery(contextText) {
    return contextText ? `= ${contextText}` : '= '
  },

  render(props: PluginRenderProps) {
    return (
      <MathMode
        query={props.query}
        selected={props.selectedIdx === 0}
        onSelect={props.onInject}
      />
    )
  },
}
