import type { FetchImageBytesMsg, FetchImageBytesResp, FetchLinkMetaMsg, FetchLinkMetaResp } from '../../shared/messages'

// ── Image ─────────────────────────────────────────────────────────────────────

export function handleFetchImageBytes(
  message: FetchImageBytesMsg,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (r: FetchImageBytesResp) => void,
): boolean {
  ;(async () => {
    try {
      const res = await fetch(message.url, { signal: AbortSignal.timeout(15000) })
      if (!res.ok) { sendResponse({ ok: false }); return }

      const buf  = await res.arrayBuffer()
      const mime = res.headers.get('content-type') ?? 'image/jpeg'

      // base64 encode — compact for message passing (vs number array which is ~4× larger)
      const bytes  = new Uint8Array(buf)
      let binary = ''
      // Chunk to avoid stack overflow on large images with spread operator
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
      }
      sendResponse({ ok: true, base64: btoa(binary), mime })
    } catch {
      sendResponse({ ok: false })
    }
  })()
  return true // async
}

// ── Link metadata ─────────────────────────────────────────────────────────────

export function handleFetchLinkMeta(
  message: FetchLinkMetaMsg,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (r: FetchLinkMetaResp) => void,
): boolean {
  ;(async () => {
    try {
      const res = await fetch(message.url, {
        signal: AbortSignal.timeout(6000),
        headers: { 'Accept': 'text/html,*/*' },
      })
      const html        = await res.text()
      const title       = extractMeta(html, 'og:title')       || extractTitle(html)
      const description = extractMeta(html, 'og:description') || extractMetaName(html, 'description')
      const image       = extractMeta(html, 'og:image')
      const origin      = new URL(message.url).origin
      sendResponse({ ok: true, title, description, image, favicon: `${origin}/favicon.ico` })
    } catch {
      sendResponse({ ok: false })
    }
  })()
  return true // async
}

// ── HTML meta helpers ─────────────────────────────────────────────────────────

function extractMeta(html: string, prop: string): string {
  const esc = prop.replace(':', '\\:')
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${esc}["'][^>]+content=["']([^"']{1,500})["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']{1,500})["'][^>]+property=["']${esc}["']`, 'i'),
  ]
  for (const p of patterns) {
    const m = p.exec(html)
    if (m?.[1]) return m[1].trim()
  }
  return ''
}

function extractMetaName(html: string, name: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']{1,500})["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']{1,500})["'][^>]+name=["']${name}["']`, 'i'),
  ]
  for (const p of patterns) {
    const m = p.exec(html)
    if (m?.[1]) return m[1].trim()
  }
  return ''
}

function extractTitle(html: string): string {
  return /<title[^>]*>([^<]{1,200})<\/title>/i.exec(html)?.[1]?.trim() || ''
}
