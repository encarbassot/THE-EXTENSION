import { useEffect, useRef, useState } from 'react'
import { PopupOmnibar } from './PopupOmnibar'
import { VOICE_GROUPS, STORAGE_KEY, DEFAULT_VOICE } from '../shared/voices'
import { InputDropdown } from '../shared/components/InputDropdown/InputDropdown'
import { popupTTS } from './popupTTS'
import {
  DEFAULT_KEYBINDINGS,
  getKeybindings,
  loadKeybindings,
  saveKeybindings,
  formatBinding,
  eventToBinding,
  type KeybindingAction,
  type KeybindingMap,
} from '../shared/keybindingStore'
import type { ClipboardEntry } from '../background/service-worker'

type Section = 'omnibar' | 'voice' | 'site' | 'clipboard' | 'config'
type ConfigTab = 'blocklist' | 'keybindings' | 'dev'

function getBlacklist(): Promise<string[]> {
  return new Promise(resolve =>
    chrome.storage.local.get('blacklist', r => resolve((r.blacklist as string[]) ?? []))
  )
}
function saveBlacklist(list: string[]): Promise<void> {
  return new Promise(resolve => chrome.storage.local.set({ blacklist: list }, resolve))
}
function normalizeHost(raw: string): string {
  return raw.replace(/^www\./, '')
}
function getSnoozed(): Promise<Record<string, number>> {
  return new Promise(resolve =>
    chrome.storage.local.get('snoozed', r => resolve((r.snoozed as Record<string, number>) ?? {}))
  )
}
function setSnoozed(host: string, minutes: number): Promise<void> {
  return new Promise(resolve =>
    chrome.storage.local.get('snoozed', r => {
      const map = (r.snoozed as Record<string, number>) ?? {}
      map[host] = Date.now() + minutes * 60 * 1000
      chrome.storage.local.set({ snoozed: map }, resolve)
    })
  )
}
function clearSnooze(host: string): Promise<void> {
  return new Promise(resolve =>
    chrome.storage.local.get('snoozed', r => {
      const map = (r.snoozed as Record<string, number>) ?? {}
      delete map[host]
      chrome.storage.local.set({ snoozed: map }, resolve)
    })
  )
}
function snoozeRemainingLabel(expiresAt: number): string {
  const ms = expiresAt - Date.now()
  if (ms <= 0) return ''
  const m = Math.ceil(ms / 60000)
  return `${m}m left`
}

function getClipboardLog(): Promise<ClipboardEntry[]> {
  return new Promise(resolve =>
    chrome.storage.local.get('clipboardLog', r => resolve((r.clipboardLog as ClipboardEntry[]) ?? []))
  )
}
function formatTs(ts: number): string {
  const d = new Date(ts)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}
function getDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

const NAV_ITEMS: { id: Section; label: string; icon: string }[] = [
  { id: 'omnibar',   label: 'Omnibar',   icon: '⬡' },
  { id: 'voice',     label: 'Voice',     icon: '♪' },
  { id: 'site',      label: 'Site',      icon: '◉' },
  { id: 'clipboard', label: 'Clip',      icon: '⊟' },
  { id: 'config',    label: 'Config',    icon: '⚙' },
]

const KEYBINDING_LABELS: Record<KeybindingAction, { label: string; desc: string; modifierOnly?: boolean }> = {
  'select-next':      { label: 'Select Next',   desc: 'Select next occurrence of selection' },
  'multi-select-add': { label: 'Add Selection', desc: 'Hold + drag to add a new selection', modifierOnly: true },
}

export function Popup() {
  const [section, setSection]       = useState<Section>('omnibar')
  const [configTab, setConfigTab]   = useState<ConfigTab>('blocklist')
  const [loaded, setLoaded]         = useState(false)

  // site
  const [blacklist, setBlacklist]   = useState<string[]>([])
  const [currentHost, setCurrentHost] = useState<string | null>(null)

  // voice
  const [ttsVoice, setTtsVoice]     = useState<string>(DEFAULT_VOICE)
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null)

  // snooze
  const [snoozeMap, setSnoozeMap]   = useState<Record<string, number>>({})

  // clipboard
  const [clipLog, setClipLog]       = useState<ClipboardEntry[]>([])
  const [copiedIdx, setCopiedIdx]   = useState<number | null>(null)

  // keybindings
  const [bindings, setBindings]     = useState<KeybindingMap>({ ...DEFAULT_KEYBINDINGS })
  const [editingAction, setEditingAction] = useState<KeybindingAction | null>(null)
  const captureRef = useRef<HTMLDivElement>(null)

  // dev flags
  const [selectionMirror, setSelectionMirror]           = useState(true)
  const [selectionInterceptor, setSelectionInterceptor] = useState(true)

  useEffect(() => {
    Promise.all([
      getBlacklist(),
      chrome.tabs.query({ active: true, currentWindow: true }),
      new Promise<string>(resolve =>
        chrome.storage.sync.get(STORAGE_KEY, r => resolve((r[STORAGE_KEY] as string) ?? DEFAULT_VOICE))
      ),
      getClipboardLog(),
      loadKeybindings(),
      getSnoozed(),
      new Promise<boolean>(resolve =>
        chrome.storage.local.get('selectionMirrorEnabled', r =>
          resolve((r.selectionMirrorEnabled as boolean) ?? true)
        )
      ),
      new Promise<boolean>(resolve =>
        chrome.storage.local.get('selectionInterceptorEnabled', r =>
          resolve((r.selectionInterceptorEnabled as boolean) ?? true)
        )
      ),
      new Promise<string>(resolve =>
        chrome.storage.local.get('lastPickedColor', r =>
          resolve((r.lastPickedColor as string) ?? '#ffe225')
        )
      ),
    ]).then(([list, tabs, voice, log, , snoozed, mirrorEnabled, interceptorEnabled, savedColor]) => {
      setBlacklist(list)
      const url = tabs[0]?.url
      if (url) {
        try { setCurrentHost(normalizeHost(new URL(url).hostname)) } catch { /* ignore */ }
      }
      setTtsVoice(voice)
      setClipLog(log)
      setBindings(getKeybindings())
      setSnoozeMap(snoozed)
      setSelectionMirror(mirrorEnabled as boolean)
      setSelectionInterceptor(interceptorEnabled as boolean)
      setPickedColor(savedColor as string)
      setLoaded(true)
    })
  }, [])

  // refresh clipboard when storage changes
  useEffect(() => {
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && 'clipboardLog' in changes) {
        setClipLog((changes.clipboardLog.newValue as ClipboardEntry[]) ?? [])
      }
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  // track TTS preview
  useEffect(() => {
    const onEnd = () => setPreviewingVoice(null)
    popupTTS.on('play:end', onEnd)
    return () => popupTTS.off('play:end', onEnd)
  }, [])

  // capture keybinding keydown
  useEffect(() => {
    if (!editingAction) return
    const onKeydown = (e: KeyboardEvent) => {
      e.preventDefault()
      if (e.key === 'Escape') { setEditingAction(null); return }
      const binding = eventToBinding(e)
      if (!binding) return
      const next = { ...bindings, [editingAction]: binding }
      setBindings(next)
      saveKeybindings({ [editingAction]: binding })
      setEditingAction(null)
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [editingAction, bindings])

  const isBlocked = currentHost ? blacklist.includes(currentHost) : false

  const toggleCurrentSite = async () => {
    if (!currentHost) return
    const next = isBlocked
      ? blacklist.filter(h => h !== currentHost)
      : [...blacklist, currentHost]
    await saveBlacklist(next)
    setBlacklist(next)
  }

  const snoozeCurrentSite = async (minutes: number) => {
    if (!currentHost) return
    await setSnoozed(currentHost, minutes)
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tabs[0]?.id) chrome.tabs.reload(tabs[0].id)
    window.close()
  }

  const cancelSnooze = async () => {
    if (!currentHost) return
    await clearSnooze(currentHost)
    setSnoozeMap(prev => { const m = { ...prev }; delete m[currentHost!]; return m })
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
    if (tabs[0]?.id) chrome.tabs.reload(tabs[0].id)
    window.close()
  }

  const removeFromBlacklist = async (host: string) => {
    const next = blacklist.filter(h => h !== host)
    await saveBlacklist(next)
    setBlacklist(next)
  }

  const previewVoice = (voiceValue: string, voiceLabel: string) => {
    if (previewingVoice === voiceValue) {
      popupTTS.stop(); setPreviewingVoice(null); return
    }
    setPreviewingVoice(voiceValue)
    popupTTS.speak(`Hello, I'm ${voiceLabel}.`, voiceValue).catch(() => setPreviewingVoice(null))
  }

  const recopy = (entry: ClipboardEntry, idx: number) => {
    navigator.clipboard.writeText(entry.text).catch(() => {})
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 1200)
  }

  const clearClipLog = () => {
    chrome.storage.local.set({ clipboardLog: [] })
    setClipLog([])
  }

  const resetBindings = () => {
    saveKeybindings(DEFAULT_KEYBINDINGS)
    setBindings({ ...DEFAULT_KEYBINDINGS })
  }

  // action bar — color picker
  const colorInputRef = useRef<HTMLInputElement>(null)
  const [pickedColor, setPickedColor] = useState<string>('#ffe225')
  const [colorCopied, setColorCopied] = useState(false)

  const onColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value
    setPickedColor(hex)
    chrome.storage.local.set({ lastPickedColor: hex })
    navigator.clipboard.writeText(hex).catch(() => {})
    setColorCopied(true)
    setTimeout(() => setColorCopied(false), 1200)
  }

  if (!loaded) return null

  return (
    <div className="popup">
      <div className="popup-layout">
        {/* Quick action bar */}
        <aside className="popup-actions">
          <div className="action-item-wrap" title={colorCopied ? 'Copied!' : 'Color picker'}>
            <button
              className={`action-btn action-btn--color${colorCopied ? ' action-btn--copied' : ''}`}
              style={{ background: pickedColor }}
              onClick={() => colorInputRef.current?.click()}
              aria-label="Color picker"
            />
            <input
              ref={colorInputRef}
              type="color"
              value={pickedColor}
              onChange={onColorChange}
              style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
            />
          </div>
        </aside>

        {/* Sidebar nav */}
        <nav className="popup-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              className={`popup-nav-item ${section === item.id ? 'popup-nav-active' : ''}`}
              onClick={() => setSection(item.id)}
              title={item.label}
            >
              <span className="popup-nav-icon">{item.icon}</span>
              <span className="popup-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Content */}
        <div className="popup-content">

          {section === 'omnibar' && (
            <div className="popup-omnibar-section">
              <div className="popup-section-header">
                <span className="popup-logo">⬡</span>
                <span className="popup-title">BIFROST</span>
                {currentHost && <span className="popup-site">{currentHost}</span>}
                <div className="status-dot-wrap">
                  <span className={`status-dot ${isBlocked ? 'status-off' : 'status-on'}`} />
                  <span className="status-tooltip">
                    {isBlocked ? 'Disabled for this site' : 'Enabled for this site'}
                  </span>
                </div>
              </div>
              <PopupOmnibar />
            </div>
          )}

          {section === 'voice' && (
            <div className="popup-section-body">
              <div className="cfg-section-title">TTS VOICE</div>
              <InputDropdown
                value={ttsVoice}
                onChange={v => {
                  const voice = v ?? DEFAULT_VOICE
                  setTtsVoice(voice)
                  chrome.storage.sync.set({ [STORAGE_KEY]: voice })
                }}
                groups={VOICE_GROUPS}
                searchable
                style={{ width: '100%' }}
                renderOption={(opt) => (
                  <>
                    <span className="elio-dropdown__option-label">{opt.label}</span>
                    <button
                      type="button"
                      className={`voice-preview-btn${previewingVoice === opt.value ? ' voice-preview-btn--active' : ''}`}
                      onMouseDown={e => e.preventDefault()}
                      onClick={e => { e.stopPropagation(); previewVoice(opt.value, opt.label) }}
                      aria-label={previewingVoice === opt.value ? 'Stop preview' : 'Preview voice'}
                      tabIndex={-1}
                    >
                      {previewingVoice === opt.value ? '■' : '▶'}
                    </button>
                  </>
                )}
              />
            </div>
          )}

          {section === 'site' && (
            <div className="popup-section-body">
              <div className="cfg-section-title">THIS SITE</div>
              {currentHost ? (() => {
                const snoozeExpiry = snoozeMap[currentHost]
                const isSnoozed = !!snoozeExpiry && Date.now() < snoozeExpiry
                return (
                  <>
                    <div className="site-row">
                      <span className="site-host">{currentHost}</span>
                      <button
                        className={`toggle-btn ${isBlocked ? 'toggle-off' : 'toggle-on'}`}
                        onClick={toggleCurrentSite}
                      >
                        {isBlocked ? 'DISABLED' : 'ENABLED'}
                      </button>
                    </div>
                    {!isBlocked && (
                      <div className="snooze-row">
                        <span className="snooze-label">
                          {isSnoozed ? snoozeRemainingLabel(snoozeExpiry) : 'snooze'}
                        </span>
                        {isSnoozed ? (
                          <button className="snooze-cancel-btn" onClick={cancelSnooze}>cancel</button>
                        ) : (
                          <div className="snooze-btns">
                            {[5, 10, 15].map(m => (
                              <button key={m} className="snooze-btn" onClick={() => snoozeCurrentSite(m)}>{m}m</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )
              })() : (
                <div className="empty-hint">No active tab.</div>
              )}
            </div>
          )}

          {section === 'clipboard' && (
            <div className="popup-section-body">
              <div className="cfg-section-header-row">
                <div className="cfg-section-title">CLIPBOARD</div>
                {clipLog.length > 0 && (
                  <button className="clear-all-btn" onClick={clearClipLog}>clear all</button>
                )}
              </div>
              {clipLog.length === 0 ? (
                <div className="empty-hint">No clipboard history yet.</div>
              ) : (
                <div className="clip-list">
                  {clipLog.map((entry, i) => (
                    <div
                      key={`${entry.ts}-${i}`}
                      className={`clip-entry${copiedIdx === i ? ' clip-copied' : ''}`}
                      onClick={() => recopy(entry, i)}
                      title={`${getDomain(entry.url)} · ${formatTs(entry.ts)}`}
                    >
                      <div className="clip-text">
                        {entry.text.length > 80 ? entry.text.slice(0, 80) + '…' : entry.text}
                      </div>
                      <div className="clip-meta">
                        <span className="clip-domain">{getDomain(entry.url)}</span>
                        <span className="clip-time">{formatTs(entry.ts)}</span>
                        {copiedIdx === i && <span className="clip-badge">✓</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'config' && (
            <div className="popup-section-body">
              <div className="cfg-tabs">
                <button
                  className={`cfg-tab ${configTab === 'blocklist' ? 'cfg-tab-active' : ''}`}
                  onClick={() => setConfigTab('blocklist')}
                >Blocklist</button>
                <button
                  className={`cfg-tab ${configTab === 'keybindings' ? 'cfg-tab-active' : ''}`}
                  onClick={() => setConfigTab('keybindings')}
                >Keybindings</button>
                <button
                  className={`cfg-tab ${configTab === 'dev' ? 'cfg-tab-active' : ''}`}
                  onClick={() => setConfigTab('dev')}
                >Dev</button>
              </div>

              {configTab === 'blocklist' && (
                <>
                  <div className="cfg-section-title" style={{ marginTop: 12 }}>BLOCKED SITES</div>
                  {blacklist.length === 0 ? (
                    <div className="empty-hint">No sites blocked.</div>
                  ) : (
                    <div className="blocklist-scroll">
                      {blacklist.map(host => (
                        <div key={host} className="blacklist-row">
                          <span className="blacklist-host">{host}</span>
                          <button className="remove-btn" onClick={() => removeFromBlacklist(host)}>✕</button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {configTab === 'keybindings' && (
                <div ref={captureRef}>
                  <div className="cfg-section-title" style={{ marginTop: 12 }}>KEYBINDINGS</div>
                  <div className="kb-table">
                    {(Object.keys(KEYBINDING_LABELS) as KeybindingAction[]).map(action => {
                      const meta = KEYBINDING_LABELS[action]
                      const isEditing = editingAction === action
                      return (
                        <div key={action} className={`kb-row${isEditing ? ' kb-row-editing' : ''}`}>
                          <div className="kb-info">
                            <span className="kb-label">{meta.label}</span>
                            <span className="kb-desc">{meta.desc}</span>
                          </div>
                          <div className="kb-binding-cell">
                            {isEditing ? (
                              <span className="kb-capture">press key…</span>
                            ) : (
                              <>
                                <kbd className="kb-key">{formatBinding(bindings[action])}</kbd>
                                {meta.modifierOnly && <span className="kb-suffix">+drag</span>}
                                <button className="kb-edit-btn" onClick={() => setEditingAction(action)}>edit</button>
                              </>
                            )}
                          </div>
                        </div>
                      )
                    })}
                    {/* Chrome-managed command */}
                    <div className="kb-row kb-row-readonly">
                      <div className="kb-info">
                        <span className="kb-label">Toggle Omnibar</span>
                        <span className="kb-desc">Open/close Bifrost omnibar</span>
                      </div>
                      <div className="kb-binding-cell">
                        <kbd className="kb-key">⌘K</kbd>
                        <span className="kb-managed">chrome</span>
                      </div>
                    </div>
                  </div>
                  <button className="reset-btn" onClick={resetBindings}>Reset defaults</button>
                </div>
              )}

              {configTab === 'dev' && (
                <div>
                  <div className="cfg-section-title" style={{ marginTop: 12 }}>DEVELOPMENT</div>
                  <div className="kb-table">
                    <div className="kb-row">
                      <div className="kb-info">
                        <span className="kb-label">Custom Selection</span>
                        <span className="kb-desc">Wave highlight + cursors. Off = browser default</span>
                      </div>
                      <button
                        className={`toggle-btn ${selectionInterceptor ? 'toggle-on' : 'toggle-off'}`}
                        onClick={() => {
                          const next = !selectionInterceptor
                          setSelectionInterceptor(next)
                          chrome.storage.local.set({ selectionInterceptorEnabled: next })
                        }}
                      >
                        {selectionInterceptor ? 'on' : 'off'}
                      </button>
                    </div>
                    <div className="kb-row">
                      <div className="kb-info">
                        <span className="kb-label">Selection Mirror</span>
                        <span className="kb-desc">Show floating card when text is selected</span>
                      </div>
                      <button
                        className={`toggle-btn ${selectionMirror ? 'toggle-on' : 'toggle-off'}`}
                        onClick={() => {
                          const next = !selectionMirror
                          setSelectionMirror(next)
                          chrome.storage.local.set({ selectionMirrorEnabled: next })
                        }}
                      >
                        {selectionMirror ? 'on' : 'off'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div style={{ marginTop: 16 }}>
                <div className="cfg-section-title">PIPELINE EDITOR</div>
                <button
                  className="open-editor-btn"
                  onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('src/editor/editor.html') })}
                >
                  Open Editor ↗
                </button>
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  )
}
