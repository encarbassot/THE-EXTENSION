import { useLayoutEffect, useRef } from 'react'

const ICON_COPY    = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`
const ICON_COPY_OK = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
const ICON_SEND    = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`
const ICON_SPEAK   = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`
const ICON_SEARCH  = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
const ICON_PAUSE   = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="3" width="4" height="18" rx="1"/><rect x="15" y="3" width="4" height="18" rx="1"/></svg>`
const ICON_PLAY    = `<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>`
const ICON_STOP    = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`

export type TtsState = 'idle' | 'playing' | 'paused'

export interface SelectionToolbarProps {
  barCls:     string
  barLeft:    number
  barTop:     number
  opacity:    number
  isVert:     boolean
  mana:       number
  activated:  boolean
  copied:     boolean
  isPlaying:  boolean
  ttsState:   TtsState
  ttsProgress: number
  multiCount: number
  onSizeChange:     (w: number, h: number) => void
  onCardMouseEnter: () => void
  onCardMouseLeave: () => void
  onBarKeyDown:     (e: React.KeyboardEvent) => void
  onBarMouseDown:   (e: React.MouseEvent) => void
  onDismiss:        () => void
  onCopy:           () => void
  onSendToOmnibar:  () => void
  onToggleTts:      () => void
  onStopTts:        () => void
  onReadAloud:      () => void
  onGoogleSearch:   () => void
}

export function SelectionToolbar(p: SelectionToolbarProps) {
  const cardRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const obs = new ResizeObserver(() => p.onSizeChange(el.offsetWidth, el.offsetHeight))
    obs.observe(el)
    return () => obs.disconnect()
  }, [p.onSizeChange])

  const w  = cardRef.current?.offsetWidth  ?? 170
  const h  = cardRef.current?.offsetHeight ?? 30
  const rx = 8
  const P  = 2 * (w + h)
  const strokeOffset = P * (1 - p.mana)

  const stopProp = (e: React.MouseEvent) => e.stopPropagation()

  return (
    <div
      ref={cardRef}
      className={p.barCls}
      style={{ left: p.barLeft, top: p.barTop, opacity: p.opacity, overflow: 'visible' }}
      onMouseEnter={p.onCardMouseEnter}
      onMouseLeave={p.onCardMouseLeave}
      onKeyDown={p.onBarKeyDown}
    >
      {p.activated && p.mana > 0 && (
        <svg
          style={{ position: 'absolute', inset: '-2px', width: w + 4, height: h + 4, pointerEvents: 'none', overflow: 'visible' }}
          viewBox={`-2 -2 ${w + 4} ${h + 4}`}
        >
          <defs>
            <linearGradient id="ygg-mana-grad" x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%"   stopColor="#a855f7" />
              <stop offset="50%"  stopColor="#ffe225" />
              <stop offset="100%" stopColor="#00c4e1" />
            </linearGradient>
          </defs>
          <rect
            x="0" y="0" width={w} height={h} rx={rx}
            fill="none"
            stroke="url(#ygg-mana-grad)"
            strokeWidth="1.5"
            strokeDasharray={P}
            strokeDashoffset={strokeOffset}
            strokeLinecap="round"
          />
        </svg>
      )}

      <div
        className={`sel-mirror-actions${p.isVert ? ' sel-mirror-actions--vert' : ''}`}
        onMouseDown={p.onBarMouseDown}
      >
        <button className="sel-icon-btn sel-icon-btn--close" onClick={p.onDismiss} onMouseDown={stopProp} title="Clear all">
          ✕
        </button>
        <button
          className={`sel-icon-btn${p.copied ? ' sel-icon-btn--flash' : ''}`}
          onClick={p.onCopy} onMouseDown={stopProp}
          title={p.multiCount > 1 ? `Copy all ${p.multiCount} selections  ⌘C` : 'Copy  ⌘C'}
        >
          <span dangerouslySetInnerHTML={{ __html: p.copied ? ICON_COPY_OK : ICON_COPY }} />
          {p.multiCount > 1 && (
            <span style={{
              fontSize: 9, color: 'var(--accent)', marginLeft: 2,
              fontWeight: 600, letterSpacing: '0.04em', lineHeight: 1,
            }}>
              ×{p.multiCount}
            </span>
          )}
        </button>
        <button className="sel-icon-btn sel-icon-btn--send" onClick={p.onSendToOmnibar} onMouseDown={stopProp} title="Send to omnibar"
          dangerouslySetInnerHTML={{ __html: ICON_SEND }}
        />
        <button
          className={`sel-icon-btn${p.isPlaying ? ' sel-icon-btn--active' : ''}`}
          onClick={p.isPlaying ? p.onStopTts : p.onReadAloud} onMouseDown={stopProp}
          title={p.isPlaying ? 'Stop' : 'Read aloud'}
          dangerouslySetInnerHTML={{ __html: p.isPlaying ? ICON_STOP : ICON_SPEAK }}
        />
        <button className="sel-icon-btn" onClick={p.onGoogleSearch} onMouseDown={stopProp} title="Search on Google"
          dangerouslySetInnerHTML={{ __html: ICON_SEARCH }}
        />
      </div>

      {p.isPlaying && (
        <div className="sel-tts-row">
          <button
            className="sel-tts-playpause"
            onClick={p.onToggleTts}
            onMouseDown={stopProp}
            title={p.ttsState === 'playing' ? 'Pause' : 'Resume'}
            dangerouslySetInnerHTML={{ __html: p.ttsState === 'playing' ? ICON_PAUSE : ICON_PLAY }}
          />
          <div className="sel-tts-track">
            <div className="sel-tts-fill" style={{ width: `${p.ttsProgress * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  )
}
