export type OmnibarMode = 'translate' | 'math' | 'history' | 'tts' | 'llm' | 'enhance'

export interface OmnibarMessage {
  type: string
  payload?: unknown
}

export interface HistoryItem {
  title: string
  url: string
  lastVisitTime: number
}

export type FocusedInput = {
  element: HTMLInputElement | HTMLTextAreaElement
} | null
