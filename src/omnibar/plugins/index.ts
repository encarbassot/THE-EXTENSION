import { translatePlugin } from '../../content/features/translate/translatePlugin'
import { mathPlugin }      from '../../content/features/math/mathPlugin'
import { historyPlugin }   from './historyPlugin'
import { ttsPlugin }       from './ttsPlugin'
import type { OmnibarPlugin } from '../OmnibarPlugin'

export const PLUGINS: OmnibarPlugin[] = [
  translatePlugin,
  mathPlugin,
  historyPlugin,
  ttsPlugin,
]

export function getActivePlugin(query: string): OmnibarPlugin | null {
  if (!query) return null
  let best: OmnibarPlugin | null = null
  let bestScore = 0
  for (const p of PLUGINS) {
    const s = p.match(query)
    if (s > bestScore) { bestScore = s; best = p }
  }
  return bestScore >= 0.5 ? best : null
}
