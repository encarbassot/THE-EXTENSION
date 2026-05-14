import { TranslateWidget } from './TranslateMode'
import type { OmnibarPlugin, PluginRenderProps } from '../../../omnibar/OmnibarPlugin'

export const translatePlugin: OmnibarPlugin = {
  id: 'translate',
  icon: '⇄',
  label: 'Translate',
  desc: 'translate text between languages',
  layout: 'fullscreen',

  match(query) {
    if (!query) return 0
    return query.startsWith('t ') ? 1 : 0
  },

  getActivationQuery() {
    return null
  },

  render(props: PluginRenderProps) {
    return (
      <TranslateWidget
        onClose={props.onClose}
        onInject={props.onInject}
        initialText={props.contextText}
      />
    )
  },
}
