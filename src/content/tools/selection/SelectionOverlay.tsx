import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { selectionStore, SelectionSnapshot } from './selectionStore'
import { ttsEngine } from '../../features/tts'
import { STORAGE_KEY, DEFAULT_VOICE } from '../../../shared/voices'
import { SelectionToolbar, type TtsState } from './SelectionToolbar'

const BAR_GAP    = 8
const FILL_RATE  = 1.4
const DRAIN_RATE = 0.13

// One color per selection instance (cycles if > length)
const INSTANCE_COLORS = [
  { bg: 'rgba(168, 85, 247, 0.28)',  cursor: '#a855f7',  live: 'rgba(168, 85, 247, 0.18)' },
  { bg: 'rgba(59,  130, 246, 0.28)', cursor: '#3b82f6',  live: 'rgba(59,  130, 246, 0.18)' },
  { bg: 'rgba(16,  185, 129, 0.28)', cursor: '#10b981',  live: 'rgba(16,  185, 129, 0.18)' },
  { bg: 'rgba(245, 158,  11, 0.28)', cursor: '#f59e0b',  live: 'rgba(245, 158,  11, 0.18)' },
]
function colorOf(idx: number) { return INSTANCE_COLORS[idx % INSTANCE_COLORS.length] }

type BarState  = 'hidden' | 'visible' | 'flying'
type Placement = 'top' | 'bottom' | 'left' | 'right'

function pickEdge(mx: number, my: number, r: DOMRect): Placement {
  const dTop    = Math.abs(my - r.top)    * 0.7
  const dBottom = Math.abs(my - r.bottom) * 0.7
  const dLeft   = Math.abs(mx - r.left)
  const dRight  = Math.abs(mx - r.right)
  const min = Math.min(dTop, dBottom, dLeft, dRight)
  if (min === dTop)    return 'top'
  if (min === dBottom) return 'bottom'
  if (min === dLeft)   return 'left'
  return 'right'
}

function rectsFromRange(range: Range) {
  const rects = Array.from(range.getClientRects()).map(r => DOMRect.fromRect(r))
  if (!rects.length) return { rects, cursors: [] }
  const first = rects[0], last = rects[rects.length - 1]
  const cursors: SelectionSnapshot['cursors'] = [
    { rect: DOMRect.fromRect({ x: first.left,  y: first.top, width: 0, height: first.height }), side: 'start' },
    { rect: DOMRect.fromRect({ x: last.right,  y: last.top,  width: 0, height: last.height  }), side: 'end'   },
  ]
  return { rects, cursors }
}

export function SelectionOverlay() {
  const [snapshots, setSnapshots]         = useState<SelectionSnapshot[]>([])
  const [liveSnapshot, setLiveSnapshot]   = useState<SelectionSnapshot | null>(null)
  const [barState, setBarState]           = useState<BarState>('hidden')
  const [offset, setOffset]               = useState({ x: 0, y: 0 })
  const [dragging, setDragging]           = useState(false)
  const [copied, setCopied]               = useState(false)
  const [activated, setActivated]         = useState(false)
  const [mirrorEnabled, setMirrorEnabled] = useState(true)
  const [ttsState, setTtsState]           = useState<TtsState>('idle')
  const [ttsProgress, setTtsProgress]     = useState(0)
  const [mana, setMana]                   = useState(0)
  const [cardSize, setCardSize]           = useState({ w: 170, h: 30 })
  const [placement, setPlacement]         = useState<Placement>('top')

  const offsetRef     = useRef({ x: 0, y: 0 })
  const copyTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ttsStateRef   = useRef<TtsState>('idle')
  const ttsSilentRef  = useRef(false)
  const manaRef       = useRef(0)
  const isHoveringRef = useRef(false)
  const activatedRef  = useRef(false)
  const rafIdRef      = useRef<number | null>(null)
  const playRafRef    = useRef<number | null>(null)
  const dragRafRef    = useRef<number | null>(null)
  const lastTsRef     = useRef(0)
  const dismissRef    = useRef<() => void>(() => {})
  const snapshotsRef  = useRef<SelectionSnapshot[]>([])
  const voiceRef      = useRef(DEFAULT_VOICE)
  const mousePosRef   = useRef({ x: 0, y: 0 })

  useEffect(() => { snapshotsRef.current = snapshots }, [snapshots])

  useEffect(() => {
    chrome.storage.local.get(STORAGE_KEY, (r) => {
      if (r[STORAGE_KEY]) voiceRef.current = r[STORAGE_KEY] as string
    })
  }, [])

  useEffect(() => {
    const onMove = (e: MouseEvent) => { mousePosRef.current = { x: e.clientX, y: e.clientY } }
    document.addEventListener('mousemove', onMove, { passive: true })
    return () => document.removeEventListener('mousemove', onMove)
  }, [])

  // ── ttsEngine event bridge ─────────────────────────────────────────────────
  useEffect(() => {
    const stopPlayRaf = () => {
      if (playRafRef.current !== null) { cancelAnimationFrame(playRafRef.current); playRafRef.current = null }
    }
    const startPlayRaf = () => {
      stopPlayRaf()
      const tick = () => {
        const ctx = ttsEngine.audioCtx
        if (!ctx) { playRafRef.current = null; return }
        const dur     = ttsEngine.audioDuration
        const elapsed = ctx.currentTime - ttsEngine.playStartTime
        setTtsProgress(dur > 0 ? Math.min(elapsed / dur, 1) : 0)
        playRafRef.current = requestAnimationFrame(tick)
      }
      playRafRef.current = requestAnimationFrame(tick)
    }

    const onStart    = () => { setTts('playing'); setTtsProgress(0); setActivated(true); startPlayRaf() }
    const onEnd      = () => {
      stopPlayRaf()
      setTts('idle'); setTtsProgress(0)
      if (ttsSilentRef.current) {
        ttsSilentRef.current = false
        setSnapshots([]); setBarState('hidden')
      }
    }
    const onPause    = () => { stopPlayRaf(); setTts('paused') }
    const onResume   = () => { setTts('playing'); startPlayRaf() }
    const onError    = () => { stopPlayRaf(); setTts('idle'); setTtsProgress(0) }
    const onProgress = (p: number) => setTtsProgress(p / 100)

    ttsEngine.on('play:start',    onStart)
    ttsEngine.on('play:end',      onEnd)
    ttsEngine.on('play:pause',    onPause)
    ttsEngine.on('play:resume',   onResume)
    ttsEngine.on('error',         onError)
    ttsEngine.on('load:progress', onProgress)

    return () => {
      ttsEngine.off('play:start',    onStart)
      ttsEngine.off('play:end',      onEnd)
      ttsEngine.off('play:pause',    onPause)
      ttsEngine.off('play:resume',   onResume)
      ttsEngine.off('error',         onError)
      ttsEngine.off('load:progress', onProgress)
      stopPlayRaf()
    }
  }, [])

  const setTts = (s: TtsState) => { ttsStateRef.current = s; setTtsState(s) }

  const updateOffset = useCallback((o: { x: number; y: number }) => {
    offsetRef.current = o; setOffset(o)
  }, [])

  // ── mana rAF tick ──────────────────────────────────────────────────────────
  const tickMana = useCallback((ts: number) => {
    if (!lastTsRef.current) lastTsRef.current = ts
    const dt    = Math.min((ts - lastTsRef.current) / 1000, 0.1)
    lastTsRef.current = ts
    const delta = isHoveringRef.current ? FILL_RATE * dt : -DRAIN_RATE * dt
    const next  = Math.max(0, Math.min(1, manaRef.current + delta))
    manaRef.current = next
    setMana(next)
    if (next <= 0) {
      rafIdRef.current = null
      if (ttsStateRef.current === 'idle') dismissRef.current()
      return
    }
    if (next >= 1 && isHoveringRef.current) { rafIdRef.current = null; return }
    rafIdRef.current = requestAnimationFrame(tickMana)
  }, [])

  const startManaRaf = useCallback(() => {
    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
    lastTsRef.current = 0
    rafIdRef.current  = requestAnimationFrame(tickMana)
  }, [tickMana])

  // ── global Cmd+C intercept ─────────────────────────────────────────────────
  useEffect(() => {
    const handleCopy = (e: ClipboardEvent) => {
      if (!snapshotsRef.current.length) return
      e.preventDefault(); e.stopPropagation()
      e.clipboardData?.setData('text/plain', snapshotsRef.current.map(s => s.text).join('\n'))
    }
    document.addEventListener('copy', handleCopy, true)
    return () => document.removeEventListener('copy', handleCopy, true)
  }, [])

  useEffect(() => {
    chrome.storage.local.get('selectionMirrorEnabled', (r) => {
      setMirrorEnabled((r.selectionMirrorEnabled as boolean) ?? true)
    })
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && 'selectionMirrorEnabled' in changes) {
        setMirrorEnabled((changes.selectionMirrorEnabled.newValue as boolean) ?? true)
      }
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  useEffect(() => {
    return selectionStore.on((event) => {
      if (event.type === 'live') {
        setLiveSnapshot(event.snapshot)
        return
      }
      if (event.type === 'captured') {
        setLiveSnapshot(null)
        const isFirst = selectionStore.snapshots.length === 1
        if (isFirst) {
          if (ttsStateRef.current !== 'idle') {
            ttsEngine.stop(); setTts('idle'); setTtsProgress(0); ttsSilentRef.current = false
          }
          if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
          rafIdRef.current = null
          manaRef.current = 0; isHoveringRef.current = false; activatedRef.current = false
          setMana(0); setActivated(false)
          updateOffset({ x: 0, y: 0 })
          setPlacement(pickEdge(mousePosRef.current.x, mousePosRef.current.y, event.snapshot.boundingRect))
        }
        setSnapshots([...selectionStore.snapshots])
        setBarState('visible')
      } else if (event.type === 'cleared') {
        setLiveSnapshot(null)
        if (ttsStateRef.current !== 'idle') { ttsSilentRef.current = true; return }
        if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
        setSnapshots([]); setBarState('hidden'); updateOffset({ x: 0, y: 0 })
      }
    })
  }, [updateOffset])

  const dismiss = useCallback(() => {
    ttsEngine.stop(); setTts('idle'); setTtsProgress(0); ttsSilentRef.current = false
    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
    rafIdRef.current = null; manaRef.current = 0; setMana(0)
    setBarState('hidden'); setSnapshots([]); setLiveSnapshot(null)
    selectionStore.emit({ type: 'cleared' })
  }, [])
  useEffect(() => { dismissRef.current = dismiss }, [dismiss])

  const removeSnapshot = useCallback((idx: number) => {
    setSnapshots(prev => {
      const next = prev.filter((_, i) => i !== idx)
      if (next.length === 0) {
        setBarState('hidden')
        selectionStore.emit({ type: 'cleared' })
      }
      return next
    })
  }, [])

  // ── cursor drag ────────────────────────────────────────────────────────────
  const updateSnapshot = useCallback((idx: number, range: Range) => {
    const { rects, cursors } = rectsFromRange(range)
    if (!rects.length) return
    const rangeData = {
      startContainer: range.startContainer,
      startOffset:    range.startOffset,
      endContainer:   range.endContainer,
      endOffset:      range.endOffset,
    }
    setSnapshots(prev => prev.map((s, i) => i !== idx ? s : {
      ...s,
      text:        range.toString().trim() || s.text,
      rects,
      cursors,
      rangeData,
      boundingRect: DOMRect.fromRect(range.getBoundingClientRect()),
    }))
  }, [])

  const onCursorMouseDown = useCallback((
    e: React.MouseEvent,
    snapIdx: number,
    side: 'start' | 'end',
  ) => {
    e.preventDefault(); e.stopPropagation()
    const onMove = (me: MouseEvent) => {
      const snap = snapshotsRef.current[snapIdx]
      if (!snap?.rangeData) return
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const caret = (document as any).caretRangeFromPoint?.(me.clientX, me.clientY) as Range | null
      if (!caret) return
      try {
        const range = document.createRange()
        if (side === 'start') {
          range.setStart(caret.startContainer, caret.startOffset)
          range.setEnd(snap.rangeData.endContainer, snap.rangeData.endOffset)
        } else {
          range.setStart(snap.rangeData.startContainer, snap.rangeData.startOffset)
          range.setEnd(caret.startContainer, caret.startOffset)
        }
        if (range.collapsed) return
        // rAF-throttle: cancel pending frame, schedule new one
        if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current)
        dragRafRef.current = requestAnimationFrame(() => {
          dragRafRef.current = null
          updateSnapshot(snapIdx, range)
        })
      } catch { /* stale DOM nodes — ignore */ }
    }
    const onUp = () => {
      if (dragRafRef.current !== null) { cancelAnimationFrame(dragRafRef.current); dragRafRef.current = null }
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup',   onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup',   onUp)
  }, [updateSnapshot])

  // ── toolbar interaction ────────────────────────────────────────────────────
  const onCardMouseEnter = useCallback(() => {
    isHoveringRef.current = true
    if (!activatedRef.current) {
      activatedRef.current = true; setActivated(true)
      manaRef.current = 1; setMana(1)
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    } else {
      startManaRaf()
    }
  }, [startManaRaf])

  const onCardMouseLeave = useCallback(() => {
    isHoveringRef.current = false
    if (activatedRef.current) startManaRaf()
  }, [startManaRaf])

  const onBarMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    const startMx = e.clientX, startMy = e.clientY
    const startOx = offsetRef.current.x, startOy = offsetRef.current.y
    setDragging(true)
    const onMove = (me: MouseEvent) => updateOffset({
      x: startOx + (me.clientX - startMx),
      y: startOy + (me.clientY - startMy),
    })
    const onUp = () => {
      setDragging(false)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup',   onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup',   onUp)
  }, [updateOffset])

  const lastSnapshot = snapshots[snapshots.length - 1] ?? null

  const sendToOmnibar = useCallback(() => {
    if (!lastSnapshot) return
    ttsEngine.stop(); setTts('idle'); setTtsProgress(0)
    setBarState('flying')
    selectionStore.emit({ type: 'send-to-omnibar', snapshot: lastSnapshot })
    setTimeout(() => { setBarState('hidden'); setSnapshots([]); selectionStore.emit({ type: 'cleared' }) }, 380)
  }, [lastSnapshot])

  const copyText = useCallback(() => {
    navigator.clipboard.writeText(snapshotsRef.current.map(s => s.text).join('\n')).catch(() => {})
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    setCopied(true)
    copyTimerRef.current = setTimeout(() => setCopied(false), 1400)
  }, [])

  const readAloud    = useCallback(() => { if (lastSnapshot) ttsEngine.speak(lastSnapshot.text, voiceRef.current).catch(() => {}) }, [lastSnapshot])
  const toggleTts    = useCallback(() => { if (ttsState === 'playing') ttsEngine.pause(); else if (ttsState === 'paused') ttsEngine.resume() }, [ttsState])
  const stopTts      = useCallback(() => { ttsEngine.stop(); setTts('idle'); setTtsProgress(0); ttsSilentRef.current = false }, [])
  const googleSearch = useCallback(() => { if (lastSnapshot) window.open(`https://www.google.com/search?q=${encodeURIComponent(lastSnapshot.text)}`, '_blank') }, [lastSnapshot])
  const onBarKeyDown = useCallback((e: React.KeyboardEvent) => { if (e.key === 'c' && (e.metaKey || e.ctrlKey)) copyText() }, [copyText])
  const onSizeChange = useCallback((w: number, h: number) => setCardSize({ w, h }), [])

  if (snapshots.length === 0 && liveSnapshot === null && barState === 'hidden') return null

  // While only live drag active (no committed selections yet), render just live highlights
  if (snapshots.length === 0 && liveSnapshot !== null) {
    return createPortal(
      liveSnapshot.rects.map((rect, ri) => (
        <div key={ri} style={{ position:'fixed', left:rect.left, top:rect.top, width:rect.width, height:rect.height, background:'rgba(168,85,247,0.22)', borderRadius:2, pointerEvents:'none', zIndex:2147483645 }} />
      )),
      document.body,
    ) as React.ReactElement
  }

  const { boundingRect } = lastSnapshot!
  const isVert = placement === 'left' || placement === 'right'

  let barLeft: number
  let barTop: number
  if (placement === 'top') {
    barLeft = boundingRect.left + offset.x
    barTop  = boundingRect.top - cardSize.h - BAR_GAP + offset.y
  } else if (placement === 'bottom') {
    barLeft = boundingRect.left + offset.x
    barTop  = boundingRect.bottom + BAR_GAP + offset.y
  } else if (placement === 'left') {
    barLeft = boundingRect.left - cardSize.w - BAR_GAP + offset.x
    barTop  = boundingRect.top + offset.y
  } else {
    barLeft = boundingRect.right + BAR_GAP + offset.x
    barTop  = boundingRect.top + offset.y
  }

  const barCls = [
    'sel-mirror sel-mirror--bar',
    barState === 'flying' ? 'sel-mirror--flying' : 'sel-mirror--visible',
    dragging               ? 'sel-mirror--dragging' : '',
  ].filter(Boolean).join(' ')

  const isPlaying = ttsState !== 'idle'
  const opacity   = (activated || isPlaying) ? 1 : 0.45

  return (
    <>
      {/* Highlights + cursor handles — portal to document.body */}
      {(barState === 'visible' || liveSnapshot !== null) && createPortal(
        <>
          {/* Live drag highlight (no cursors while dragging) */}
          {liveSnapshot?.rects.map((rect, ri) => (
            <div key={`live-${ri}`} style={{
              position: 'fixed', left: rect.left, top: rect.top,
              width: rect.width, height: rect.height,
              background: colorOf(snapshots.length).live,
              borderRadius: 2, pointerEvents: 'none', zIndex: 2147483645,
            }} />
          ))}
          {/* Committed highlights + cursor handles, each instance its own color */}
          {snapshots.flatMap((snap, si) => {
            const col = colorOf(si)
            return [
              ...snap.rects.map((rect, ri) => (
                <div key={`h${si}-${ri}`} style={{
                  position: 'fixed', left: rect.left, top: rect.top,
                  width: rect.width, height: rect.height,
                  background: col.bg, borderRadius: 2,
                  pointerEvents: 'none', zIndex: 2147483645,
                }} />
              )),
              ...snap.cursors.map((cur, ci) => (
                <div key={`c${si}-${ci}`}
                  onMouseDown={(e) => onCursorMouseDown(e, si, cur.side)}
                  style={{
                    position: 'fixed', left: cur.rect.left - 1, top: cur.rect.top,
                    width: 2, height: cur.rect.height,
                    background: col.cursor, zIndex: 2147483646,
                    cursor: 'text', pointerEvents: 'auto',
                  }}
                >
                  <div style={{
                    position: 'absolute', width: 8, height: 8,
                    background: col.cursor, cursor: 'grab',
                    ...(cur.side === 'start'
                      ? { top: 0,    left: -3, borderRadius: '4px 4px 4px 0' }
                      : { bottom: 0, left: -3, borderRadius: '0 4px 4px 4px' }),
                  }} />
                </div>
              )),
            ]
          })}
        </>,
        document.body,
      )}

      {/* Top-left persistent action bar */}
      {snapshots.length >= 1 && (
        <div style={{
          position: 'fixed', top: 16, left: 16,
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'rgba(14,14,14,0.96)',
          border: '1px solid #2a2a2a',
          borderRadius: 8, padding: '5px 8px',
          zIndex: 2147483647,
          backdropFilter: 'blur(12px)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.6)',
          fontFamily: 'ui-monospace,"Cascadia Code",Menlo,monospace',
          fontSize: 11, color: '#e0e0e0',
          animation: 'sel-mirror-pop 0.22s cubic-bezier(0.22,1,0.36,1) forwards',
          userSelect: 'none',
        }}>
          {/* Per-selection chips: colored dot + individual × */}
          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {snapshots.map((_, si) => (
              <div key={si} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: colorOf(si).cursor, flexShrink: 0 }} />
                <button
                  onClick={() => removeSnapshot(si)}
                  title={`Remove selection ${si + 1}`}
                  style={{
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: '#4b5563', fontSize: 10, lineHeight: 1,
                    padding: '1px 2px', fontFamily: 'inherit',
                    transition: 'color 0.1s',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#ef4444' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = '#4b5563' }}
                >×</button>
              </div>
            ))}
          </div>
          <div style={{ width: 1, height: 14, background: '#2a2a2a', margin: '0 2px' }} />
          <ActionBtn onClick={copyText}>{copied ? '✓ copied' : 'copy'}</ActionBtn>
          <ActionBtn onClick={readAloud} active={isPlaying}>
            {ttsState === 'playing' ? '⏸' : ttsState === 'paused' ? '▶' : '▶ read'}
          </ActionBtn>
          {isPlaying && <ActionBtn onClick={stopTts}>■</ActionBtn>}
          <ActionBtn onClick={sendToOmnibar} accent>ask</ActionBtn>
        </div>
      )}

      {/* Floating toolbar near selection — full controls, hover-activated */}
      {mirrorEnabled && barState !== 'hidden' && (
        <SelectionToolbar
          barCls={barCls}
          barLeft={barLeft}
          barTop={barTop}
          opacity={opacity}
          isVert={isVert}
          mana={mana}
          activated={activated}
          copied={copied}
          isPlaying={isPlaying}
          ttsState={ttsState}
          ttsProgress={ttsProgress}
          multiCount={snapshots.length}
          onSizeChange={onSizeChange}
          onCardMouseEnter={onCardMouseEnter}
          onCardMouseLeave={onCardMouseLeave}
          onBarKeyDown={onBarKeyDown}
          onBarMouseDown={onBarMouseDown}
          onDismiss={dismiss}
          onCopy={copyText}
          onSendToOmnibar={sendToOmnibar}
          onToggleTts={toggleTts}
          onStopTts={stopTts}
          onReadAloud={readAloud}
          onGoogleSearch={googleSearch}
        />
      )}
    </>
  )
}

function ActionBtn({ children, onClick, active, accent, danger }: {
  children: React.ReactNode
  onClick: () => void
  active?: boolean
  accent?: boolean
  danger?: boolean
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? 'rgba(168,85,247,0.15)' : accent ? 'rgba(255,226,37,0.08)' : 'transparent',
        border: '1px solid',
        borderColor: active ? 'rgba(168,85,247,0.4)' : accent ? 'rgba(255,226,37,0.25)' : '#2a2a2a',
        borderRadius: 4, color: danger ? '#6b7280' : accent ? '#ffe225' : active ? '#a855f7' : '#a0a0a0',
        cursor: 'pointer', padding: '2px 8px',
        fontFamily: 'inherit', fontSize: 10, lineHeight: '16px',
        whiteSpace: 'nowrap', letterSpacing: '0.04em',
        transition: 'color 0.1s, background 0.1s',
      }}
      onMouseEnter={e => {
        const t = e.currentTarget
        if (danger) { t.style.color = '#ef4444'; t.style.borderColor = 'rgba(239,68,68,0.4)' }
        else { t.style.background = 'rgba(255,255,255,0.06)' }
      }}
      onMouseLeave={e => {
        const t = e.currentTarget
        if (danger) { t.style.color = '#6b7280'; t.style.borderColor = '#2a2a2a' }
        else { t.style.background = active ? 'rgba(168,85,247,0.15)' : accent ? 'rgba(255,226,37,0.08)' : 'transparent' }
      }}
    >
      {children}
    </button>
  )
}
