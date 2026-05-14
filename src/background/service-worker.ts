import type { SwMessage } from '../shared/messages'
import type { HistoryItem } from '../shared/types'
import { handleTtsSpeak, handleTtsStop }                from './handlers/tts'
import { handleOpenTab, handleGetHistory, handleClipboardLog } from './handlers/browser'
import { handleFetchImageBytes, handleFetchLinkMeta }   from './handlers/network'

export interface ClipboardEntry {
  text: string
  url: string
  ts: number
}

// Re-export so handler files can import without circular dep
export type { HistoryItem }

// ── Commands ───────────────────────────────────────────────────────────────────

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-omnibar') return
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id == null) return
  chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_OMNIBAR' }).catch(() => {})
})

// ── Message router ─────────────────────────────────────────────────────────────

type Handler = (
  message: SwMessage,
  sender: chrome.runtime.MessageSender,
  sendResponse: (r: unknown) => void,
) => boolean

const handlers: Partial<Record<SwMessage['type'], Handler>> = {
  TTS_SPEAK:          handleTtsSpeak          as Handler,
  TTS_STOP:           handleTtsStop           as Handler,
  OPEN_TAB:           handleOpenTab           as Handler,
  GET_HISTORY:        handleGetHistory        as Handler,
  CLIPBOARD_LOG:      handleClipboardLog      as Handler,
  FETCH_IMAGE_BYTES:  handleFetchImageBytes   as Handler,
  FETCH_LINK_META:    handleFetchLinkMeta     as Handler,
}

chrome.runtime.onMessage.addListener((message: SwMessage, sender, sendResponse) => {
  const handler = handlers[message.type]
  if (!handler) return false
  return handler(message, sender, sendResponse)
})
