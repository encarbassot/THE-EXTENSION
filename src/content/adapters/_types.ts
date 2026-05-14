/**
 * SiteAdapter — one implementation per website.
 *
 * `matches` is tested against `location.hostname` (www-stripped).
 * `apply()` runs once at bootstrap when the hostname matches.
 * Return a cleanup function from `apply()` if teardown is needed.
 */
export interface SiteAdapter {
  id: string
  matches: string | RegExp | (string | RegExp)[]
  apply(): void | (() => void)
}

// ── Enrichment event ─────────────────────────────────────────────────────────
// Any adapter can dispatch this to inject content into the LinkEnhancer card.
// Fired on `document` when a site-specific preview is available.

export const YGG_LINK_ENRICHMENT_EVENT = 'ygg:link-enrichment'

export interface LinkEnrichmentDetail {
  imageUrl: string | null
  text: string | null
}
