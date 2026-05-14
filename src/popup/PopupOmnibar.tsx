import { useCallback, useEffect, useRef, useState } from 'react'
import { popupTTS } from './popupTTS'
import { STORAGE_KEY, DEFAULT_VOICE, VALID_VOICES } from '../shared/voices'
import { PLUGINS, getActivePlugin } from '../omnibar/plugins'
import type { OmnibarPlugin, PluginRenderProps } from '../omnibar/OmnibarPlugin'
import type { HistoryItem } from '../shared/types'
import '../omnibar/omnibar.css'

export function PopupOmnibar() {
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [activatedPlugin, setActivatedPlugin] = useState<OmnibarPlugin | null>(null)
  const [ttsPlaying, setTtsPlaying] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Fullscreen plugin wins over query-detected plugin
  const activePlugin = activatedPlugin ?? getActivePlugin(query)
  const isFullscreen = activePlugin?.layout === 'fullscreen'

  const visibleCommands = activePlugin === null
    ? (query.trim()
        ? PLUGINS.filter(p => p.label.toLowerCase().startsWith(query.toLowerCase()))
        : PLUGINS)
    : []

  const reset = useCallback(() => {
    setQuery('')
    setSelectedIdx(0)
    setActivatedPlugin(null)
  }, [])

  useEffect(() => {
    if (!isFullscreen) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [isFullscreen])

  // Track TTS playing state
  useEffect(() => {
    const onStart = () => setTtsPlaying(true)
    const onEnd   = () => setTtsPlaying(false)
    popupTTS.on('play:start', onStart)
    popupTTS.on('play:end',   onEnd)
    return () => {
      popupTTS.off('play:start', onStart)
      popupTTS.off('play:end',   onEnd)
    }
  }, [])

  const handleInject = useCallback((value: string) => {
    navigator.clipboard.writeText(value).catch(() => {})
    reset()
  }, [reset])

  const handleHistorySelect = useCallback((item: HistoryItem) => {
    chrome.runtime.sendMessage({ type: 'OPEN_TAB', payload: { url: item.url } })
    reset()
  }, [reset])

  const speakText = useCallback((text: string) => {
    if (!text) return
    if (popupTTS.playing) { popupTTS.stop(); return }
    chrome.storage.sync.get(STORAGE_KEY, (r) => {
      const stored = r[STORAGE_KEY] as string ?? DEFAULT_VOICE
      const voice = VALID_VOICES.has(stored) ? stored : DEFAULT_VOICE
      popupTTS.speak(text, voice).catch(console.error)
    })
  }, [])

  const activatePlugin = useCallback((plugin: OmnibarPlugin) => {
    const q = plugin.getActivationQuery(undefined)
    if (q === null) {
      setActivatedPlugin(plugin)
      setQuery('')
    } else {
      setQuery(q)
      setSelectedIdx(0)
    }
  }, [])

  const buildRenderProps = useCallback((): PluginRenderProps => ({
    query,
    selectedIdx,
    contextText: undefined,
    onInject: handleInject,
    onClose: reset,
    onHistorySelect: handleHistorySelect,
    speakText,
    ttsPlaying,
    setSelectedIdx,
  }), [query, selectedIdx, handleInject, reset, handleHistorySelect, speakText, ttsPlaying])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (ttsPlaying) { popupTTS.stop(); return }
      if (query) setQuery('')
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIdx((i) => Math.min(i + 1, (activePlugin === null ? visibleCommands.length : 1) - 1))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIdx((i) => Math.max(0, i - 1))
      return
    }
    if (e.key === 'Enter') {
      if (activePlugin?.handleEnter) {
        e.preventDefault()
        activePlugin.handleEnter(query, buildRenderProps())
        return
      }
      if (activePlugin === null && visibleCommands.length > 0) {
        e.preventDefault()
        activatePlugin(visibleCommands[selectedIdx] ?? visibleCommands[0])
      }
      return
    }
    if (e.key === 'Tab') {
      if (activePlugin === null && visibleCommands.length > 0) {
        e.preventDefault()
        activatePlugin(visibleCommands[selectedIdx] ?? visibleCommands[0])
      }
      return
    }
  }, [query, activePlugin, visibleCommands, selectedIdx, activatePlugin, speakText, ttsPlaying, buildRenderProps])

  const renderProps = buildRenderProps()

  // ── Fullscreen plugin (e.g. translate) ──────────────────────────────────────
  if (isFullscreen && activePlugin) {
    return (
      <div className="popup-omnibar">
        <div className="input-row">
          <span className="mode-badge">{activePlugin.label.toUpperCase()}</span>
          <span style={{ flex: 1, color: 'var(--text-muted)', fontSize: 12 }}>{activePlugin.icon} mymemory</span>
          <button className="clear-btn" onClick={reset}>✕</button>
        </div>
        {activePlugin.render(renderProps)}
        <div className="footer">
          <span className="footer-hint"><kbd>esc</kbd> back</span>
        </div>
      </div>
    )
  }

  // ── Normal view ─────────────────────────────────────────────────────────────
  return (
    <div className="popup-omnibar">
      <div className="input-row">
        <span className="mode-badge">{activePlugin ? activePlugin.label.toUpperCase() : 'BIFROST'}</span>
        <input
          ref={inputRef}
          className="input"
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setSelectedIdx(0) }}
          onKeyDown={handleKeyDown}
          placeholder={placeholderFor(activePlugin)}
          spellCheck={false}
          autoComplete="off"
        />
        {query && (
          <button className="clear-btn" onClick={() => setQuery('')}>✕</button>
        )}
      </div>

      {activePlugin
        ? activePlugin.render(renderProps)
        : (
          <ul className="results">
            {visibleCommands.map((p, i) => (
              <li
                key={p.id}
                className={`result-item${selectedIdx === i ? ' selected' : ''}`}
                onClick={() => activatePlugin(p)}
                onMouseEnter={() => setSelectedIdx(i)}
              >
                <span className="result-icon">{p.icon}</span>
                <span className="result-main">
                  <strong>{p.label}</strong>
                  <span className="result-sub" style={{ marginLeft: 8 }}>{p.desc}</span>
                </span>
                <span className="result-hint"><kbd>tab</kbd></span>
              </li>
            ))}
            {visibleCommands.length === 0 && (
              <div className="empty-state">no commands match</div>
            )}
          </ul>
        )
      }

      <div className="footer">
        <span className="footer-hint"><kbd>↑↓</kbd> navigate</span>
        <span className="footer-hint"><kbd>tab</kbd> activate</span>
        <span className="footer-hint"><kbd>esc</kbd> clear</span>
      </div>
    </div>
  )
}

function placeholderFor(plugin: OmnibarPlugin | null): string {
  if (!plugin) return 'translate  ·  math  ·  history  ·  read'
  const map: Record<string, string> = {
    math:    'expression…',
    history: 'search history…',
    tts:     'type text to speak…',
  }
  return map[plugin.id] ?? `${plugin.label.toLowerCase()}…`
}
