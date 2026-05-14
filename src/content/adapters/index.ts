/**
 * Adapter registry.
 *
 * To add a new site adapter:
 *   1. Create `src/content/adapters/yoursite.ts` implementing SiteAdapter
 *   2. Import it here and add to ADAPTERS
 */
import type { SiteAdapter } from './_types'
import { wikipedia } from './wikipedia'
import { chatgpt } from './chatgpt'
import { youtube } from './youtube'

const ADAPTERS: SiteAdapter[] = [
  wikipedia,
  chatgpt,
  youtube,
]

export function runAdapters(): void {
  const host = location.hostname.replace(/^www\./, '')
  for (const adapter of ADAPTERS) {
    if (hostnameMatches(adapter.matches, host)) {
      adapter.apply()
    }
  }
}

function hostnameMatches(
  pattern: SiteAdapter['matches'],
  host: string,
): boolean {
  const list = Array.isArray(pattern) ? pattern : [pattern]
  return list.some(p =>
    p instanceof RegExp
      ? p.test(host)
      : host === p || host.endsWith('.' + p),
  )
}
