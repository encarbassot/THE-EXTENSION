import { useCallback, useEffect, useRef, useState } from 'react'
import { injectIntoFocusedInput, refocusFocusedInput, getFocusedInput } from '../shared/focusedInputStore'
import { ttsEngine } from '../content/features/tts'
import { STORAGE_KEY, DEFAULT_VOICE, VALID_VOICES } from '../shared/voices'
import { selectionStore } from '../content/tools/selection/selectionStore'
import { PLUGINS, getActivePlugin } from './plugins'
import type { OmnibarPlugin, PluginRenderProps } from './OmnibarPlugin'
import type { HistoryItem } from '../shared/types'

const BUBBLE_MAX = 120

export function OmnibarApp() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [activatedPlugin, setActivatedPlugin] = useState<OmnibarPlugin | null>(null)
  const [contextText, setContextText] = useState<string | null>(null)
  const [contextSource, setContextSource] = useState<'input' | 'page'>('input')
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

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setSelectedIdx(0)
    setActivatedPlugin(null)
    setContextText(null)
    setContextSource('input')
    refocusFocusedInput()
  }, [])

  useEffect(() => {
    const listener = (message: { type: string }) => {
      if (message.type !== 'TOGGLE_OMNIBAR') return
      setOpen((o) => {
        if (o) {
          setQuery(''); setSelectedIdx(0); setActivatedPlugin(null)
          setContextText(null); setContextSource('input')
        } else {
          const pageText = selectionStore.snapshot?.text ?? window.getSelection()?.toString().trim()
          if (pageText) {
            setContextText(pageText)
            setContextSource('page')
          } else {
            const inputEl = getFocusedInput()?.element
            const sel0 = inputEl?.selectionStart ?? 0
            const sel1 = inputEl?.selectionEnd ?? 0
            const val = (sel0 !== sel1)
              ? inputEl?.value?.slice(sel0, sel1)
              : inputEl?.value?.trim()
            setContextText(val || null)
            setContextSource('input')
          }
        }
        return !o
      })
    }
    chrome.runtime.onMessage.addListener(listener)
    return () => chrome.runtime.onMessage.removeListener(listener)
  }, [])

  // ⚠️  CRITICAL — KEYBOARD ISOLATION GUARD
  // When omnibar is open, intercept ALL keyboard events at window capture phase
  // BEFORE they reach any page element. Events whose composedPath() includes our
  // shadow root are from the omnibar itself → let them through. Everything else
  // (page inputs, textareas, contenteditable, etc.) gets stopped.
  //
  // Why composedPath() works: shadow root is 'open', so composedPath() at window
  // capture includes ShadowRoot when the event targets an element inside it.
  // Page-targeted events will never include our shadow root → block those.
  //
  // ⛔ DO NOT REMOVE — without this, typing in the omnibar simultaneously types
  //    into whatever form field was focused underneath. This broke when the
  //    keyboard guard was absent; guard must persist for every open state.
  useEffect(() => {
    if (!open) return
    const host = document.getElementById('yggdrasil-bifrost-host')
    const shadow = host?.shadowRoot ?? null

    const blockKeyboard = (e: KeyboardEvent) => {
      if (!shadow) return
      if (e.composedPath().includes(shadow as EventTarget)) return
      e.stopPropagation()
      e.stopImmediatePropagation()
      e.preventDefault()
    }

    window.addEventListener('keydown',  blockKeyboard, { capture: true })
    window.addEventListener('keyup',    blockKeyboard, { capture: true })
    window.addEventListener('keypress', blockKeyboard, { capture: true })

    return () => {
      window.removeEventListener('keydown',  blockKeyboard, { capture: true })
      window.removeEventListener('keyup',    blockKeyboard, { capture: true })
      window.removeEventListener('keypress', blockKeyboard, { capture: true })
    }
  }, [open])

  // ⚠️  CRITICAL — FOCUS TRANSFER
  // Move focus into the omnibar input immediately on open. requestAnimationFrame
  // ensures the DOM has rendered. onBlur re-steals focus if something takes it away.
  // ⛔ DO NOT REMOVE the rAF focus call — it is the primary mechanism that routes
  //    keystrokes to the shadow DOM input instead of the page.
  useEffect(() => {
    if (open && !isFullscreen) {
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open, isFullscreen])

  // Track TTS playing state
  useEffect(() => {
    const onStart = () => setTtsPlaying(true)
    const onEnd   = () => setTtsPlaying(false)
    ttsEngine.on('play:start', onStart)
    ttsEngine.on('play:end',   onEnd)
    return () => {
      ttsEngine.off('play:start', onStart)
      ttsEngine.off('play:end',   onEnd)
    }
  }, [])

  // Receive text bubbles sent from the selection mirror card
  useEffect(() => {
    return selectionStore.on((event) => {
      if (event.type !== 'send-to-omnibar') return
      setContextText(event.snapshot.text)
      setContextSource('page')
      setOpen(true)
      requestAnimationFrame(() => inputRef.current?.focus())
    })
  }, [])

  const handleInject = useCallback((value: string) => {
    injectIntoFocusedInput(value)
    navigator.clipboard.writeText(value).catch(() => {})
    close()
  }, [close])

  const handleHistorySelect = useCallback((item: HistoryItem) => {
    chrome.runtime.sendMessage({ type: 'OPEN_TAB', payload: { url: item.url } })
    close()
  }, [close])

  const speakText = useCallback((text: string) => {
    if (!text) return
    if (ttsEngine.playing) { ttsEngine.stop(); return }
    chrome.storage.sync.get(STORAGE_KEY, (r) => {
      const stored = r[STORAGE_KEY] as string ?? DEFAULT_VOICE
      const voice = VALID_VOICES.has(stored) ? stored : DEFAULT_VOICE
      ttsEngine.speak(text, voice).catch(console.error)
    })
  }, [])

  const activatePlugin = useCallback((plugin: OmnibarPlugin) => {
    const q = plugin.getActivationQuery(contextText ?? undefined)
    if (q === null) {
      setActivatedPlugin(plugin)
      setQuery('')
    } else {
      setQuery(q)
      setSelectedIdx(0)
    }
  }, [contextText])

  const buildRenderProps = useCallback((): PluginRenderProps => ({
    query,
    selectedIdx,
    contextText: contextText ?? undefined,
    onInject: handleInject,
    onClose: close,
    onHistorySelect: handleHistorySelect,
    speakText,
    ttsPlaying,
    setSelectedIdx,
  }), [query, selectedIdx, contextText, handleInject, close, handleHistorySelect, speakText, ttsPlaying])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (ttsPlaying) { ttsEngine.stop(); return }
      if (query) setQuery('')
      else close()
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
  }, [query, activePlugin, visibleCommands, selectedIdx, close, activatePlugin, ttsPlaying, buildRenderProps])

  const backdropClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) close()
  }, [close])

  if (!open) return null

  const renderProps = buildRenderProps()

  // ── Fullscreen plugin (e.g. translate) ──────────────────────────────────────
  if (isFullscreen && activePlugin) {
    return (
      <div className="overlay" onClick={backdropClick}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="input-row">
            <span className="mode-badge">{activePlugin.label.toUpperCase()}</span>
            <span style={{ flex: 1, color: 'var(--text-muted)', fontSize: 12 }}>{activePlugin.icon} mymemory</span>
            <button className="clear-btn" onClick={close}>✕</button>
          </div>
          {activePlugin.render(renderProps)}
          <div className="footer">
            <span className="footer-hint"><kbd>esc</kbd> close</span>
          </div>
        </div>
      </div>
    )
  }

  // ── Normal view ─────────────────────────────────────────────────────────────
  return (
    <div className="overlay" onClick={backdropClick}>
      <div className="modal-stack" onClick={(e) => e.stopPropagation()}>

        {contextText && activePlugin === null && (
          <div className={`context-popup${contextSource === 'page' ? ' context-popup--from-page' : ''}`}>
            <span className="context-popup-label">{contextSource === 'page' ? 'page' : 'input'}</span>
            <span className="context-popup-text">
              {contextText.length > BUBBLE_MAX
                ? contextText.slice(0, BUBBLE_MAX) + '…'
                : contextText}
            </span>
            <button
              className="context-popup-action"
              onClick={() => activatePlugin(PLUGINS.find(p => p.id === 'translate')!)}
              title="Open in Translate"
            >
              ⇄ translate
            </button>
            <button className="context-popup-dismiss" onClick={() => setContextText(null)}>✕</button>
          </div>
        )}

        <div className="modal">
          <div className="input-row">
            <span className="mode-badge">{activePlugin ? activePlugin.label.toUpperCase() : 'BIFROST'}</span>
            <input
              ref={inputRef}
              className="input"
              type="text"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSelectedIdx(0) }}
              onKeyDown={handleKeyDown}
              // ⚠️  CRITICAL: if something steals focus while omnibar is open (page
              // script, browser extension, etc.) steal it back immediately.
              // ⛔ DO NOT REMOVE — this is the fallback for the keyboard isolation guard.
              onBlur={(e) => {
                const related = e.relatedTarget as Node | null
                const sh = document.getElementById('yggdrasil-bifrost-host')?.shadowRoot ?? null
                if (related && sh?.contains(related)) return
                requestAnimationFrame(() => {
                  if (open && document.hasFocus()) inputRef.current?.focus()
                })
              }}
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
            <span className="footer-hint"><kbd>esc</kbd> close</span>
          </div>
        </div>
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
