import { ttsEngine } from './TTSEngine'

const PLAYER_STYLE_ID = 'yggdrasil-player-style'

const PLAYER_CSS = `
.tts-player {
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 284px;
  background: #111111;
  border: 1px solid #2a2a2a;
  border-radius: 6px;
  padding: 11px 14px 10px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.72);
  z-index: 2147483646;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  opacity: 0;
  transform: translateY(10px);
  transition: opacity 0.18s, transform 0.18s;
  pointer-events: none;
}
.tts-player.visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}
.tts-player-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.tts-player-icon { color: #a855f7; flex-shrink: 0; }
.tts-player-text {
  flex: 1;
  font-size: 11px;
  color: #666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.tts-player-close {
  background: none;
  border: none;
  cursor: pointer;
  color: #333;
  font-size: 13px;
  padding: 0 2px;
  line-height: 1;
  flex-shrink: 0;
  transition: color 0.1s;
}
.tts-player-close:hover { color: #888; }
.tts-track {
  height: 3px;
  background: #1e1e1e;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 9px;
  display: none;
}
.tts-fill {
  height: 100%;
  width: 0%;
  background: #a855f7;
  border-radius: 2px;
}
.tts-loading-bar {
  height: 3px;
  background: #1e1e1e;
  border-radius: 2px;
  overflow: hidden;
  margin-bottom: 9px;
  display: none;
}
.tts-loading-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #7c3aed, #a855f7);
  border-radius: 2px;
  transition: width 0.3s;
}
.tts-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tts-time {
  flex: 1;
  font-size: 10px;
  color: #444;
  letter-spacing: 0.04em;
}
.tts-ctrl-btn {
  background: none;
  border: 1px solid #222;
  border-radius: 3px;
  cursor: pointer;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 7px;
  transition: color 0.1s, border-color 0.1s;
}
.tts-ctrl-btn:hover { color: #e0e0e0; border-color: #444; }
.tts-ctrl-btn.active { color: #a855f7; border-color: rgba(168,85,247,0.4); }
`

const ICON_PLAY   = `<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor"><path d="M4 3l10 5-10 5V3z"/></svg>`
const ICON_PAUSE  = `<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="4" height="10" rx="1"/><rect x="9" y="3" width="4" height="10" rx="1"/></svg>`
const ICON_STOP   = `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="10" height="10" rx="1.5"/></svg>`
const ICON_WAVE   = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 6h2l4-3v10L5 10H3V6z" fill="currentColor" stroke="none"/><path d="M11 5a5 5 0 0 1 0 6"/></svg>`

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export class TTSPlayer {
  private player: HTMLDivElement
  private textEl: HTMLDivElement
  private fill: HTMLDivElement
  private loadFill: HTMLDivElement
  private timeEl: HTMLDivElement
  private playPauseBtn: HTMLButtonElement
  private loadingBar: HTMLDivElement
  private trackBar: HTMLDivElement
  private rafId: number | null = null

  constructor(shadow: ShadowRoot) {
    this.injectStyle(shadow)

    const player = document.createElement('div')
    player.className = 'tts-player'

    // top row
    const top = document.createElement('div')
    top.className = 'tts-player-top'
    const icon = document.createElement('div')
    icon.className = 'tts-player-icon'
    icon.innerHTML = ICON_WAVE
    const text = document.createElement('div')
    text.className = 'tts-player-text'
    text.textContent = '…'
    const closeBtn = document.createElement('button')
    closeBtn.className = 'tts-player-close'
    closeBtn.textContent = '✕'
    closeBtn.addEventListener('click', () => ttsEngine.stop())
    top.appendChild(icon); top.appendChild(text); top.appendChild(closeBtn)

    // loading bar
    const loadingBar = document.createElement('div')
    loadingBar.className = 'tts-loading-bar'
    const loadFill = document.createElement('div')
    loadFill.className = 'tts-loading-fill'
    loadingBar.appendChild(loadFill)

    // progress track
    const track = document.createElement('div')
    track.className = 'tts-track'
    const fill = document.createElement('div')
    fill.className = 'tts-fill'
    track.appendChild(fill)

    // controls
    const controls = document.createElement('div')
    controls.className = 'tts-controls'
    const timeEl = document.createElement('div')
    timeEl.className = 'tts-time'
    timeEl.textContent = '0:00'
    const playPauseBtn = document.createElement('button')
    playPauseBtn.className = 'tts-ctrl-btn'
    playPauseBtn.innerHTML = ICON_PAUSE
    playPauseBtn.addEventListener('click', () => {
      if (ttsEngine.paused) ttsEngine.resume(); else ttsEngine.pause()
    })
    const stopBtn = document.createElement('button')
    stopBtn.className = 'tts-ctrl-btn'
    stopBtn.innerHTML = ICON_STOP
    stopBtn.addEventListener('click', () => ttsEngine.stop())
    controls.appendChild(timeEl); controls.appendChild(playPauseBtn); controls.appendChild(stopBtn)

    player.appendChild(top)
    player.appendChild(loadingBar)
    player.appendChild(track)
    player.appendChild(controls)
    shadow.appendChild(player)

    this.player = player
    this.textEl = text
    this.fill = fill
    this.loadFill = loadFill
    this.timeEl = timeEl
    this.playPauseBtn = playPauseBtn
    this.loadingBar = loadingBar
    this.trackBar = track

    ttsEngine.on('load:progress', (p) => {
      this.player.classList.add('visible')
      this.textEl.textContent = `Loading… ${Math.round(p)}%`
      this.loadingBar.style.display = 'block'
      this.trackBar.style.display = 'none'
      this.loadFill.style.width = `${p}%`
    })
    ttsEngine.on('load:ready', () => {
      this.loadingBar.style.display = 'none'
    })
    ttsEngine.on('play:start', () => {
      this.trackBar.style.display = 'block'
      this.loadingBar.style.display = 'none'
      this.player.classList.add('visible')
      this.playPauseBtn.innerHTML = ICON_PAUSE
      this.playPauseBtn.classList.remove('active')
      this.startRAF()
    })
    ttsEngine.on('play:end', () => {
      this.stopRAF()
      this.fill.style.width = '100%'
      setTimeout(() => {
        this.player.classList.remove('visible')
        this.fill.style.width = '0%'
        this.trackBar.style.display = 'none'
      }, 600)
    })
    ttsEngine.on('play:pause', () => {
      this.playPauseBtn.innerHTML = ICON_PLAY
      this.playPauseBtn.classList.add('active')
      this.stopRAF()
    })
    ttsEngine.on('play:resume', () => {
      this.playPauseBtn.innerHTML = ICON_PAUSE
      this.playPauseBtn.classList.remove('active')
      this.startRAF()
    })
    ttsEngine.on('error', (e) => {
      console.error('[bifrost tts]', e)
      this.textEl.textContent = 'TTS error — check console'
      this.loadingBar.style.display = 'none'
      setTimeout(() => this.player.classList.remove('visible'), 3000)
    })
  }

  setPreviewText(text: string): void {
    this.textEl.textContent = text.length > 55 ? text.slice(0, 55) + '…' : text
  }

  private injectStyle(shadow: ShadowRoot): void {
    if (shadow.getElementById(PLAYER_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = PLAYER_STYLE_ID
    style.textContent = PLAYER_CSS
    shadow.appendChild(style)
  }

  private startRAF(): void {
    if (this.rafId !== null) return
    const tick = (): void => {
      const ctx = ttsEngine.audioCtx
      if (!ctx) { this.rafId = null; return }
      const elapsed = ctx.currentTime - ttsEngine.playStartTime
      const dur = ttsEngine.audioDuration
      this.fill.style.width = `${dur > 0 ? Math.min(elapsed / dur, 1) * 100 : 0}%`
      this.timeEl.textContent = `${fmt(elapsed)} / ${fmt(dur)}`
      this.rafId = requestAnimationFrame(tick)
    }
    this.rafId = requestAnimationFrame(tick)
  }

  private stopRAF(): void {
    if (this.rafId !== null) { cancelAnimationFrame(this.rafId); this.rafId = null }
  }
}
