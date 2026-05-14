/**
 * Wikipedia adapter
 *
 * Wikipedia injects hover-preview cards (.mwe-popups-container) on link hover.
 * We already have LinkEnhancer for that. This adapter:
 *   1. Watches for Wikipedia popups appearing in DOM
 *   2. Extracts image + summary text before they render
 *   3. Suppresses the native popup
 *   4. Fires YGG_LINK_ENRICHMENT_EVENT so LinkEnhancer can display the data
 */
import type { SiteAdapter } from './_types'
import { YGG_LINK_ENRICHMENT_EVENT, type LinkEnrichmentDetail } from './_types'

export const wikipedia: SiteAdapter = {
  id: 'wikipedia',
  matches: /\.wikipedia\.org$/,

  apply() {
    const observer = new MutationObserver((mutations) => {
      for (const mut of mutations) {
        for (const node of mut.addedNodes) {
          if (!(node instanceof HTMLElement)) continue

          const popup: HTMLElement | null =
            node.classList.contains('mwe-popups-container')
              ? node
              : node.querySelector<HTMLElement>('.mwe-popups-container')

          if (popup) handlePopup(popup)
        }
      }
    })

    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  },
}

function handlePopup(popup: HTMLElement): void {
  const img = popup.querySelector<HTMLImageElement>('.mwe-popups-thumbnail')
  const p   = popup.querySelector<HTMLElement>('.mwe-popups-extract p')

  const detail: LinkEnrichmentDetail = {
    imageUrl: img?.src ?? null,
    text:     p?.textContent?.trim() ?? null,
  }

  // Suppress before it renders
  popup.remove()

  document.dispatchEvent(
    new CustomEvent<LinkEnrichmentDetail>(YGG_LINK_ENRICHMENT_EVENT, { detail }),
  )
}
