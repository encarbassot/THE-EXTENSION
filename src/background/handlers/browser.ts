import type { GetHistoryMsg, GetHistoryResp, OpenTabMsg, ClipboardLogMsg } from '../../shared/messages'
import type { ClipboardEntry } from '../service-worker'

export function handleOpenTab(message: OpenTabMsg): boolean {
  chrome.tabs.create({ url: message.payload.url })
  return false
}

export function handleGetHistory(message: GetHistoryMsg, _sender: chrome.runtime.MessageSender, sendResponse: (r: GetHistoryResp) => void): boolean {
  const query = message.payload?.query ?? ''
  chrome.history
    .search({ text: query, maxResults: 20, startTime: 0 })
    .then((results) => {
      sendResponse({
        items: results.map((r) => ({
          title: r.title ?? '',
          url: r.url ?? '',
          lastVisitTime: r.lastVisitTime ?? 0,
        })),
      })
    })
    .catch(() => sendResponse({ items: [] }))
  return true // async
}

export function handleClipboardLog(message: ClipboardLogMsg, _sender: chrome.runtime.MessageSender, sendResponse: (r: unknown) => void): boolean {
  const { text, url } = message
  chrome.storage.local.get('clipboardLog', (r) => {
    const log = (r.clipboardLog as ClipboardEntry[]) ?? []
    if (log[0]?.text === text) return
    log.unshift({ text, url: url ?? '', ts: Date.now() })
    chrome.storage.local.set({ clipboardLog: log.slice(0, 50) })
  })
  sendResponse({})
  return false
}
