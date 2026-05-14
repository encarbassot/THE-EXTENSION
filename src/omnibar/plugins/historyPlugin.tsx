import { HistoryMode } from '../modes/HistoryMode'
import type { OmnibarPlugin, PluginRenderProps } from '../OmnibarPlugin'

export const historyPlugin: OmnibarPlugin = {
  id: 'history',
  icon: '⊙',
  label: 'History',
  desc: 'search browser history  ·  prefix h',
  layout: 'normal',

  match(query) {
    if (!query) return 0
    return query.startsWith('h ') ? 1 : 0
  },

  getActivationQuery() {
    return 'h '
  },

  render(props: PluginRenderProps) {
    return (
      <HistoryMode
        query={props.query.slice(2)}
        selectedIdx={props.selectedIdx}
        onSelect={props.onHistorySelect}
        onHover={props.setSelectedIdx}
      />
    )
  },
}
