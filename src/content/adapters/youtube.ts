/**
 * YouTube adapter
 *
 * - Stamps video links (a[href*="/watch?v="]) with data-ygg-card-mode="yt-video"
 *   → LinkEnhancer hides the iframe section (YouTube blocks framing)
 * - Stamps thumbnail images with data-ygg-no-expand
 *   → ImageEnhancer skips them
 * - Fires YGG_LINK_ENRICHMENT_EVENT on hover with thumbnail + metadata
 *   → wiki card shows the video preview
 */
import type { SiteAdapter } from './_types'
import { YGG_LINK_ENRICHMENT_EVENT, type LinkEnrichmentDetail } from './_types'

export const youtube: SiteAdapter = {
  id: 'youtube',
  matches: ['youtube.com', 'www.youtube.com'],

  apply() {
    stamp()
    const mo = new MutationObserver(stamp)
    mo.observe(document.body, { childList: true, subtree: true })

    document.addEventListener('mouseover', onVideoHover, { capture: true })
    return () => {
      mo.disconnect()
      document.removeEventListener('mouseover', onVideoHover, { capture: true })
    }
  },
}

// ── Stamp ─────────────────────────────────────────────────────────────────────

function stamp(): void {
  // Video links → iframe-less card mode
  document.querySelectorAll<HTMLAnchorElement>('a[href*="/watch?v="]').forEach(a => {
    if (!a.dataset.yggCardMode) {
      a.dataset.yggCardMode = 'yt-video'
    }
  })

  // Thumbnail images → suppress ImageEnhancer
  document.querySelectorAll<HTMLImageElement>(
    'yt-thumbnail-view-model img, .ytThumbnailViewModelHost img',
  ).forEach(img => {
    if (!img.dataset.yggNoExpand) img.dataset.yggNoExpand = '1'
  })
}

// ── Hover enrichment ──────────────────────────────────────────────────────────

let lastHoveredAnchor: HTMLAnchorElement | null = null

function onVideoHover(e: MouseEvent): void {
  const anchor = (e.target as Element).closest<HTMLAnchorElement>('a[href*="/watch?v="]')
  if (!anchor || anchor === lastHoveredAnchor) return
  lastHoveredAnchor = anchor
  anchor.addEventListener('mouseleave', () => { lastHoveredAnchor = null }, { once: true })

  const data = extractVideoData(anchor)
  if (!data) return

  document.dispatchEvent(
    new CustomEvent<LinkEnrichmentDetail>(YGG_LINK_ENRICHMENT_EVENT, { detail: data }),
  )
}

function extractVideoData(anchor: HTMLAnchorElement): LinkEnrichmentDetail | null {
  // Walk up to the lockup container
  const container = anchor.closest<HTMLElement>(
    '.ytLockupViewModelHost, yt-lockup-view-model, ytd-rich-item-renderer',
  )
  if (!container) return null

  // Thumbnail: prefer hq720, fall back to any ytCoreImageHost img
  const thumbImg = container.querySelector<HTMLImageElement>(
    'yt-thumbnail-view-model img, .ytThumbnailViewModelHost img',
  )

  // Title
  const titleEl = container.querySelector<HTMLElement>(
    '.ytLockupMetadataViewModelTitle, #video-title',
  )

  // Duration
  const durationEl = container.querySelector<HTMLElement>('.ytBadgeShapeText')

  // Metadata rows (views, date) — skip channel name row (contains links)
  const metaTexts: string[] = []
  container.querySelectorAll<HTMLElement>(
    '.ytContentMetadataViewModelMetadataText',
  ).forEach(el => {
    const text = el.textContent?.trim()
    if (text && !el.querySelector('a')) metaTexts.push(text)
  })

  const parts: string[] = []
  if (durationEl?.textContent) parts.push(durationEl.textContent.trim())
  metaTexts.forEach(t => parts.push(t))

  return {
    imageUrl: thumbImg?.src ?? null,
    text:     [titleEl?.textContent?.trim(), parts.join(' · ')].filter(Boolean).join('\n') || null,
  }
}
