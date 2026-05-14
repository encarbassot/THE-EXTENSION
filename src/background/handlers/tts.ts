import type { TtsSpeakMsg, TtsStopMsg } from '../../shared/messages'

const OFFSCREEN_URL = chrome.runtime.getURL('src/offscreen/offscreen.html')

async function ensureOffscreen(): Promise<void> {
  if (await chrome.offscreen.hasDocument()) return
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: [chrome.offscreen.Reason.WORKERS],
    justification: 'KokoroTTS ONNX/WASM inference workers',
  })
}

function sendToRequester(tabId: number | null, message: Record<string, unknown>): void {
  if (tabId != null) {
    chrome.tabs.sendMessage(tabId, message).catch(() => {})
  } else {
    chrome.runtime.sendMessage(message).catch(() => {})
  }
}

export function handleTtsSpeak(message: TtsSpeakMsg, sender: chrome.runtime.MessageSender, sendResponse: (r: unknown) => void): boolean {
  const tabId = sender.tab?.id ?? null
  ensureOffscreen()
    .then(() => {
      chrome.runtime.sendMessage({
        type: 'TTS_GENERATE',
        text: message.text,
        voice: message.voice,
        tabId,
      }).catch(() => {})
    })
    .catch((err) => {
      sendToRequester(tabId, { type: 'TTS_ERROR', error: `Offscreen failed: ${err}` })
    })
  sendResponse({})
  return false
}

export function handleTtsStop(_message: TtsStopMsg, _sender: chrome.runtime.MessageSender, sendResponse: (r: unknown) => void): boolean {
  if (chrome.offscreen) {
    chrome.offscreen.hasDocument().then((has) => {
      if (has) chrome.runtime.sendMessage({ type: 'TTS_STOP' }).catch(() => {})
    }).catch(() => {})
  }
  sendResponse({})
  return false
}
