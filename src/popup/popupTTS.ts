import { TTSEngine } from '../content/features/tts'

// Separate TTS engine instance for the popup page context.
// The content script has its own instance in src/content/tts.ts.
export const popupTTS = new TTSEngine()
