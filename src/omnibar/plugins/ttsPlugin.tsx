import type { OmnibarPlugin, PluginRenderProps } from '../OmnibarPlugin'

export const ttsPlugin: OmnibarPlugin = {
  id: 'tts',
  icon: '♪',
  label: 'Read',
  desc: 'speak text aloud  ·  prefix r',
  layout: 'normal',

  match(query) {
    if (!query) return 0
    return query.startsWith('r ') ? 1 : 0
  },

  getActivationQuery(contextText) {
    return contextText ? `r ${contextText}` : 'r '
  },

  handleEnter(query, props) {
    props.speakText(query.slice(2).trim())
  },

  render(props: PluginRenderProps) {
    const ttsText = props.query.slice(2).trim()
    return (
      <ul className="results">
        <li
          className="result-item selected"
          onClick={() => props.speakText(ttsText)}
        >
          <span className="result-icon">{props.ttsPlaying ? '■' : '▶'}</span>
          <span className="result-main">
            {ttsText
              ? <><strong>{props.ttsPlaying ? 'Stop' : 'Speak'}</strong><span className="result-sub" style={{ marginLeft: 8 }}>{ttsText.length > 60 ? ttsText.slice(0, 60) + '…' : ttsText}</span></>
              : <span className="result-sub">type text to speak…</span>
            }
          </span>
          {ttsText && <span className="result-hint"><kbd>enter</kbd></span>}
        </li>
      </ul>
    )
  },
}
