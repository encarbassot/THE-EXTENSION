import type { HistoryItem } from '../shared/types'

export interface PluginRenderProps {
  query: string
  selectedIdx: number
  contextText?: string
  onInject: (value: string) => void
  onClose: () => void
  onHistorySelect: (item: HistoryItem) => void
  speakText: (text: string) => void
  ttsPlaying: boolean
  setSelectedIdx: (idx: number) => void
}

export interface OmnibarPlugin {
  id: string
  icon: string
  label: string
  desc: string

  /**
   * 0   = no match
   * 1   = definite match (explicit prefix)
   * 0–1 = auto-detected confidence
   */
  match(query: string): number

  /**
   * Query string to set when activated from command list.
   * Return null for fullscreen plugins (translate) — no prefix, takes over UI.
   */
  getActivationQuery(contextText?: string): string | null

  /**
   * 'normal'     — render below input row (math, history, tts)
   * 'fullscreen' — replace entire modal content (translate)
   */
  layout?: 'normal' | 'fullscreen'

  render(props: PluginRenderProps): React.ReactNode

  /** Optional: intercept Enter key while this plugin is active */
  handleEnter?(query: string, props: PluginRenderProps): void
}
