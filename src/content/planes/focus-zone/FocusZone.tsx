import { useCallback, useEffect, useState } from 'react'
import { focusZoneStore } from './focusZoneStore'

const OVERLAY_Z = 2147483638
const RING_Z    = 2147483639
const EXIT_Z    = 2147483645
const PAD       = 3
const BG        = 'rgba(0,0,0,0.72)'

export function FocusZone() {
  const [s, setS] = useState(() => focusZoneStore.state)
  useEffect(() => focusZoneStore.subscribe(setS), [])

  const onExit = useCallback(() => { s.exitFn?.() }, [s.exitFn])

  useEffect(() => {
    if (!s.active) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onExit() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [s.active, onExit])

  if (!s.active || !s.targetRect) return null

  const r  = s.targetRect
  const vw = window.innerWidth
  const vh = window.innerHeight

  // Hole coords (with padding)
  const hx1 = r.left   - PAD
  const hx2 = r.right  + PAD
  const hy1 = r.top    - PAD
  const hy2 = r.bottom + PAD

  const stripStyle = { position: 'fixed' as const, background: BG, zIndex: OVERLAY_Z }

  return (
    <>
      {/* 4 strips leave input area uncovered */}
      <div style={{ ...stripStyle, top: 0,   left: 0,   width: vw,        height: hy1,      }} onClick={onExit} />
      <div style={{ ...stripStyle, top: hy2,  left: 0,   width: vw,        height: vh - hy2, }} onClick={onExit} />
      <div style={{ ...stripStyle, top: hy1,  left: 0,   width: hx1,       height: hy2 - hy1,}} onClick={onExit} />
      <div style={{ ...stripStyle, top: hy1,  left: hx2, width: vw - hx2,  height: hy2 - hy1,}} onClick={onExit} />

      {/* Focus ring */}
      <div
        style={{
          position: 'fixed',
          left: hx1, top: hy1,
          width: r.width + PAD * 2, height: r.height + PAD * 2,
          border: '1.5px solid rgba(168,85,247,0.55)',
          borderRadius: 4,
          boxShadow: '0 0 0 4px rgba(168,85,247,0.10), 0 0 28px rgba(168,85,247,0.18)',
          zIndex: RING_Z,
          pointerEvents: 'none',
        }}
      />

      {/* Exit button */}
      <button
        style={{
          position: 'fixed',
          right: window.innerWidth - r.right,
          top: r.top < 28 ? r.bottom + 6 : r.top - 24,
          zIndex: EXIT_Z,
          background: '#0e0e0e',
          border: '1px solid #333',
          borderRadius: 4,
          color: '#666',
          cursor: 'pointer',
          fontSize: 10,
          fontFamily: "ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace",
          padding: '2px 7px',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          letterSpacing: '0.04em',
        }}
        onClick={onExit}
        onMouseEnter={e => { const t = e.currentTarget; t.style.color = '#e0e0e0'; t.style.borderColor = '#a855f7' }}
        onMouseLeave={e => { const t = e.currentTarget; t.style.color = '#666';    t.style.borderColor = '#333' }}
      >
        ✕ esc
      </button>
    </>
  )
}
