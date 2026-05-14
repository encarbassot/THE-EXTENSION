import type { ElioBlockInstance } from '../ElioBlock'
import { ttsEngine } from '../../content/features/tts'
import { detectVoice, STORAGE_KEY, DEFAULT_VOICE, VALID_VOICES } from '../../shared/voices'

export const ElioActionTTS: ElioBlockInstance = {
  manifest: {
    id: 'elio-action-tts',
    name: 'Read Aloud',
    description: 'Speak text with TTS engine',
    icon: '🔊',
    category: 'action',
    inputs:  [{ id: 'text', name: 'Text', type: 'text' }],
    outputs: [],
  },
  async execute(inputs, ctx) {
    if (ttsEngine.playing) { ttsEngine.stop(); return {} }
    const text = (inputs.text as string)?.trim() ?? ''
    if (!text) return {}
    const player = ctx.player as { setPreviewText?: (t: string) => void } | undefined
    player?.setPreviewText?.(text)
    const stored = await new Promise<string>(resolve =>
      chrome.storage.sync.get(STORAGE_KEY, r => resolve((r[STORAGE_KEY] as string) ?? DEFAULT_VOICE))
    )
    const voice = VALID_VOICES.has(stored) ? stored : detectVoice(text)
    ttsEngine.speak(text, voice).catch(console.error)
    return {}
  },
}
