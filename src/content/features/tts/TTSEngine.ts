// Tiny event emitter — replaces single-callback properties so multiple
// consumers (SelectionEnhancer, TTSPlayer, future bars) can all listen.
type Events = {
  'load:progress': [progress: number]
  'load:ready':    []
  'play:start':    []
  'play:end':      []
  'play:pause':    []
  'play:resume':   []
  'error':         [err: unknown]
}

class Emitter {
  private _map = new Map<string, ((...a: unknown[]) => void)[]>()

  on<K extends keyof Events>(event: K, fn: (...a: Events[K]) => void): void {
    const list = this._map.get(event) ?? []
    list.push(fn as (...a: unknown[]) => void)
    this._map.set(event, list)
  }

  off<K extends keyof Events>(event: K, fn: (...a: Events[K]) => void): void {
    const list = this._map.get(event)
    if (list) this._map.set(event, list.filter(f => f !== fn))
  }

  emit<K extends keyof Events>(event: K, ...args: Events[K]): void {
    this._map.get(event)?.forEach(fn => fn(...args))
  }
}

// ── Message-based proxy ────────────────────────────────────────────────────────
// Model lives in the offscreen document (extension origin, never unloads).
// This proxy forwards requests and handles AudioContext locally so AudioContext
// is always created inside a user-gesture stack.

export class TTSEngine extends Emitter {
  private src: AudioBufferSourceNode | null = null
  private actx: AudioContext | null = null
  private _loading = false
  private _ready = false
  private _playing = false
  private _paused = false
  private _playStartTime = 0
  private _audioDuration = 0
  private _abortFn: (() => void) | null = null

  get ready()         { return this._ready }
  get loading()       { return this._loading }
  get playing()       { return this._playing }
  get paused()        { return this._paused }
  get audioCtx()      { return this.actx }
  get playStartTime() { return this._playStartTime }
  get audioDuration() { return this._audioDuration }

  // Stubbed — model loads in offscreen doc, not here
  async ensureReady(): Promise<void> {
    if (this._ready) return
  }

  async speak(text: string, voice = 'af_heart'): Promise<void> {
    this.stop()

    // Set _abortFn BEFORE the first await so that stop() called between
    // speak() and actx.resume() can signal abort via the shared flag.
    let aborted = false
    let cleanupListener: (() => void) | null = null
    this._abortFn = () => {
      aborted = true
      cleanupListener?.()
    }

    // ⚠ Create + resume AudioContext HERE, before any await.
    const actx = new AudioContext()
    this.actx = actx
    await actx.resume()

    // stop() was called during the await above — bail out cleanly.
    if (aborted || !this.actx) return

    // Register listener for incoming offscreen messages before sending request
    const audioPromise = new Promise<
      { data: number[]; sampleRate: number } | { error: string } | { aborted: true }
    >((resolve) => {
      const handler = (msg: { type: string; [k: string]: unknown }) => {
        if (msg.type === 'TTS_AUDIO') {
          chrome.runtime.onMessage.removeListener(handler as Parameters<typeof chrome.runtime.onMessage.addListener>[0])
          cleanupListener = null
          resolve({ data: msg.data as number[], sampleRate: msg.sampleRate as number })
        } else if (msg.type === 'TTS_ERROR') {
          chrome.runtime.onMessage.removeListener(handler as Parameters<typeof chrome.runtime.onMessage.addListener>[0])
          cleanupListener = null
          resolve({ error: msg.error as string })
        } else if (msg.type === 'TTS_PROGRESS') {
          if (!this._ready) this._loading = true
          this.emit('load:progress', msg.progress as number)
        } else if (msg.type === 'TTS_MODEL_READY') {
          this._loading = false
          this._ready = true
          this.emit('load:ready')
        }
      }
      chrome.runtime.onMessage.addListener(handler as Parameters<typeof chrome.runtime.onMessage.addListener>[0])
      cleanupListener = () => {
        chrome.runtime.onMessage.removeListener(handler as Parameters<typeof chrome.runtime.onMessage.addListener>[0])
        resolve({ aborted: true })
      }
    })

    this._abortFn = () => {
      aborted = true
      cleanupListener?.()
    }

    // Ask background to trigger the offscreen doc
    chrome.runtime.sendMessage({ type: 'TTS_SPEAK', text, voice }).catch(() => {})

    try {
      const result = await audioPromise
      this._abortFn = null

      if ('aborted' in result) return
      if ('error' in result) {
        if (this.actx && this.actx.state !== 'closed') { this.actx.close().catch(() => {}); this.actx = null }
        this.emit('error', result.error)
        return
      }
      if (!this.actx) return // stop() was called while awaiting

      const audioData = new Float32Array(result.data)
      const buffer = this.actx.createBuffer(1, audioData.length, result.sampleRate)
      buffer.copyToChannel(audioData, 0)

      const src = this.actx.createBufferSource()
      src.buffer = buffer
      src.connect(this.actx.destination)

      this.src = src
      this._playing = true
      this._paused = false
      this._audioDuration = buffer.duration

      src.start()
      this._playStartTime = this.actx.currentTime
      this.emit('play:start')

      await new Promise<void>(resolve => {
        src.addEventListener('ended', () => {
          this._playing = false
          this._paused = false
          this.src = null
          this.actx = null
          this.emit('play:end')
          resolve()
        })
      })
    } catch (e) {
      this._playing = false
      if (this.actx && this.actx.state !== 'closed') { this.actx.close().catch(() => {}); this.actx = null }
      this.emit('error', e)
    }
  }

  pause(): void {
    if (!this.actx || this.actx.state !== 'running') return
    this.actx.suspend()
    this._paused = true
    this.emit('play:pause')
  }

  resume(): void {
    if (!this.actx || this.actx.state !== 'suspended') return
    this.actx.resume()
    this._paused = false
    this.emit('play:resume')
  }

  stop(): void {
    // Abort pending audio promise
    if (this._abortFn) { this._abortFn(); this._abortFn = null }

    if (this.src) {
      this.src.onended = null
      try { this.src.stop() } catch { /* already stopped */ }
      this.src = null
    }
    if (this.actx && this.actx.state !== 'closed') {
      this.actx.close().catch(() => {})
      this.actx = null
    }
    if (this._playing) {
      this._playing = false
      this._paused = false
      this.emit('play:end')
    }

    // Tell offscreen doc to discard in-flight generation
    chrome.runtime.sendMessage({ type: 'TTS_STOP' }).catch(() => {})
  }
}

export const ttsEngine = new TTSEngine()
