/**
 * ChatGPT adapter
 *
 * Stamps conversation sidebar links with `data-ygg-card-mode="iframe-only"`
 * so LinkEnhancer shows only the iframe preview (no chrome).
 *
 * Target links: /c/XXXX  or  /g/.../c/XXXX
 * iframe internal width: 500px (ChatGPT renders well at this breakpoint)
 */
import type { SiteAdapter } from './_types'

const IFRAME_W = 500  // px — ChatGPT sidebar collapses < 768, renders fine at 500

export const chatgpt: SiteAdapter = {
  id: 'chatgpt',
  matches: 'chatgpt.com',

  apply() {
    stamp()
    const observer = new MutationObserver(stamp)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  },
}

function stamp(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach(a => {
    if (a.dataset.yggCardMode) return               // already stamped
    if (!isConversationLink(a.href)) return
    a.dataset.yggCardMode    = 'iframe-only'
    a.dataset.yggIframeWidth = String(IFRAME_W)
  })
}

function isConversationLink(href: string): boolean {
  try {
    const path = new URL(href).pathname
    // /c/UUID  or  /g/g-xxx/c/UUID
    return /\/c\/[0-9a-f-]{8,}/.test(path)
  } catch {
    return false
  }
}
