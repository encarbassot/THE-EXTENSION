// Offscreen document — extension origin, persists across page navigations.
// Owns the KokoroTTS model instance so it loads once and stays loaded.

import { env } from '@huggingface/transformers'

type KokoroTTS = {
  generate: (text: string, opts: { voice: string }) => Promise<unknown>
}

let tts: KokoroTTS | null = null
let loadingPromise: Promise<void> | null = null

// Send back to requester: tab content script or popup/omnibar page.
function sendToRequester(tabId: number | null, message: Record<string, unknown>): void {
  if (tabId != null) {
    chrome.tabs.sendMessage(tabId, message).catch(() => {})
  } else {
    chrome.runtime.sendMessage(message).catch(() => {})
  }
}

async function loadModel(tabId: number | null): Promise<void> {
  if (env.backends.onnx.wasm) {
    env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL('ort/')
  }

  const { KokoroTTS } = await import('kokoro-js')

  const opts = (device: 'webgpu' | 'wasm') => ({
    dtype: 'q8' as const,
    device,
    progress_callback: (p: { status: string; progress?: number }) => {
      if (p.status === 'progress' && p.progress != null) {
        sendToRequester(tabId, { type: 'TTS_PROGRESS', progress: p.progress })
      }
    },
  })

  tts = await (KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-ONNX', opts('webgpu')) as Promise<KokoroTTS>)
    .catch(() => KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-ONNX', opts('wasm')) as Promise<KokoroTTS>)
}

// ── Text normalization ─────────────────────────────────────────────────────────
// Kokoro mispronounces some words — swap to phonetic equivalents before synthesis.
const PHONETIC: [RegExp, string][] = [
  [/\bworkspaces?\b/gi, 'work spaces'],
]

function normalizeTTS(text: string): string {
  let out = text
  for (const [pattern, replacement] of PHONETIC) out = out.replace(pattern, replacement)
  return out
}

// Abort token for in-flight generation
let currentGenId = 0

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'TTS_GENERATE') {
    const { text, voice, tabId } = msg as { text: string; voice: string; tabId: number | null }
    const genId = ++currentGenId

    ;(async () => {
      try {
        if (!tts) {
          if (!loadingPromise) {
            loadingPromise = loadModel(tabId).finally(() => { loadingPromise = null })
          }
          await loadingPromise
        }

        // Model ready — notify requester so it can hide the loading bar
        sendToRequester(tabId, { type: 'TTS_MODEL_READY' })

        if (genId !== currentGenId) {
          sendResponse({ aborted: true })
          return
        }

        const result = await (tts as KokoroTTS).generate(normalizeTTS(text), { voice })

        if (genId !== currentGenId) {
          sendResponse({ aborted: true })
          return
        }

        const raw = result as Record<string, unknown>
        const audioData: Float32Array = raw.audio instanceof Float32Array
          ? raw.audio
          : ((raw.audio as Record<string, unknown>)?.data as Float32Array ?? raw.data as Float32Array)
        const sampleRate: number =
          ((raw.audio as Record<string, unknown>)?.sampling_rate as number) ??
          (raw.sampling_rate as number) ??
          24000

        sendToRequester(tabId, {
          type: 'TTS_AUDIO',
          data: Array.from(audioData),
          sampleRate,
        })

        sendResponse({ ok: true })
      } catch (e) {
        sendToRequester(tabId, { type: 'TTS_ERROR', error: String(e) })
        sendResponse({ error: String(e) })
      }
    })()

    return true // async response
  }

  if (msg.type === 'TTS_STOP') {
    currentGenId++ // invalidates in-flight generation
    sendResponse({})
    return false
  }

  return false
})
