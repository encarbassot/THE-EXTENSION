import { getKeybinding, matchesBinding } from '../../../shared/keybindingStore'

const SEL_STYLE_ID = 'yggdrasil-sel-style'
const HIGHLIGHT_STYLE_ID = 'yggdrasil-highlight-style'

const SEL_CSS = `
.sel-caret {
  position: fixed;
  width: 24px;
  pointer-events: none;
  z-index: 2147483646;
  transform: translateX(-50%);
  opacity: 0;
  transition: opacity 0.1s;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: col-resize;
}
.sel-caret.visible { opacity: 1; pointer-events: auto; }
.sel-caret .cb-line {
  width: 2px;
  background: #a855f7;
  border-radius: 1px;
  box-shadow: 0 0 5px rgba(168, 85, 247, 0.45);
}
.sel-caret .cb-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #a855f7;
  box-shadow: 0 0 5px rgba(168, 85, 247, 0.45);
  margin-top: 4px;
  flex-shrink: 0;
  transition: transform 0.12s, box-shadow 0.12s;
}
.sel-caret:hover .cb-dot {
  transform: scale(1.5);
  box-shadow: 0 0 10px rgba(168, 85, 247, 0.8);
}
.sel-caret.dragging .cb-dot {
  transform: scale(1.8);
  box-shadow: 0 0 14px rgba(168, 85, 247, 1);
}

.sel-caret--front .cb-dot {
  background: #f472b6;
  box-shadow: 0 0 5px rgba(244, 114, 182, 0.45);
  margin-top: 0;
  margin-bottom: 4px;
}
.sel-caret--front .cb-line {
  background: #f472b6;
  box-shadow: 0 0 3px rgba(244, 114, 182, 0.3);
}
.sel-caret--front:hover .cb-dot {
  transform: scale(1.5);
  box-shadow: 0 0 10px rgba(244, 114, 182, 0.8);
}
.sel-caret--front.dragging .cb-dot {
  transform: scale(1.8);
  box-shadow: 0 0 14px rgba(244, 114, 182, 1);
}

.sel-count {
  position: absolute;
  top: -6px;
  right: -14px;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 8px;
  color: #a855f7;
  background: #111;
  border: 1px solid #2a2a2a;
  border-radius: 3px;
  padding: 0 3px;
  pointer-events: none;
  white-space: nowrap;
}
`

export class SelectionEnhancer {
  private shadow: ShadowRoot
  private caret: HTMLDivElement
  private caretLine: HTMLDivElement
  private frontCaret: HTMLDivElement
  private frontCaretLine: HTMLDivElement
  private rafId: number | null = null
  private mouseIsDown = false

  // end-dot drag state
  private dragAnchorNode: Node | null = null
  private dragAnchorOffset: number = 0
  private dotDragRafId: number | null = null

  // front-dot drag state
  private frontDragAnchorNode: Node | null = null
  private frontDragAnchorOffset: number = 0
  private frontDotDragRafId: number | null = null

  // multi-selection state
  private extraRanges: Range[] = []
  private multiClickStart: { x: number; y: number } | null = null
  private highlightStyleInjected = false
  private countBadge: HTMLSpanElement

  constructor(shadow: ShadowRoot) {
    this.shadow = shadow
    this.injectStyle()
    this.injectHighlightStyle()

    const caret = document.createElement('div')
    caret.className = 'sel-caret'
    const line = document.createElement('div')
    line.className = 'cb-line'
    const dot = document.createElement('div')
    dot.className = 'cb-dot'
    const count = document.createElement('span')
    count.className = 'sel-count'
    count.style.display = 'none'
    caret.appendChild(line)
    caret.appendChild(dot)
    caret.appendChild(count)
    shadow.appendChild(caret)
    this.caret = caret
    this.caretLine = line
    this.countBadge = count

    // dot drag (end cursor)
    caret.addEventListener('mousedown', this.onDotMousedown)

    // ── Front (start) cursor — pinkish, dot at top ──────────────────────────
    const frontCaret = document.createElement('div')
    frontCaret.className = 'sel-caret sel-caret--front'
    const frontDot = document.createElement('div')
    frontDot.className = 'cb-dot'
    const frontLine = document.createElement('div')
    frontLine.className = 'cb-line'
    frontCaret.appendChild(frontDot)  // dot first → renders at top
    frontCaret.appendChild(frontLine)
    shadow.appendChild(frontCaret)
    this.frontCaret = frontCaret
    this.frontCaretLine = frontLine

    // front-dot drag
    frontCaret.addEventListener('mousedown', this.onFrontDotMousedown)

    document.addEventListener('mousedown',       this.onDocMousedown)
    document.addEventListener('mouseup',         this.onDocMouseup)
    document.addEventListener('keyup',           this.onKeyup)
    document.addEventListener('selectionchange', this.onSelectionChange)

    // multi-selection
    document.addEventListener('mousedown', this.onDocMousedownMulti)
    document.addEventListener('keydown',   this.onKeydownMulti)
  }

  private injectStyle(): void {
    if (this.shadow.getElementById(SEL_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = SEL_STYLE_ID
    style.textContent = SEL_CSS
    this.shadow.appendChild(style)
  }

  private injectHighlightStyle(): void {
    if (this.highlightStyleInjected || document.getElementById(HIGHLIGHT_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = HIGHLIGHT_STYLE_ID
    style.textContent = `
      ::highlight(ygg-multi) { background-color: rgba(168,85,247,0.35); color: #fff; }
      *:not(input):not(textarea):not([contenteditable]):not([contenteditable="true"]):not([contenteditable=""])::selection { background-color: transparent !important; color: inherit !important; }
    `
    document.head.appendChild(style)
    this.highlightStyleInjected = true
  }

  // ── Dot drag ─────────────────────────────────────────────────────────────

  private onDotMousedown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return
    const range = sel.getRangeAt(0)
    this.dragAnchorNode = range.startContainer
    this.dragAnchorOffset = range.startOffset
    this.caret.classList.add('dragging')
    document.addEventListener('mousemove', this.onDotDragMove)
    document.addEventListener('mouseup',   this.onDotDragUp)
  }

  private onDotDragMove = (e: MouseEvent): void => {
    if (this.dotDragRafId !== null) return
    this.dotDragRafId = requestAnimationFrame(() => {
      this.dotDragRafId = null
      const caretRange = document.caretRangeFromPoint(e.clientX, e.clientY)
      if (!caretRange || !this.dragAnchorNode) return
      const sel = window.getSelection()
      if (!sel) return
      try {
        // collapse() + extend() handles both forward and backward correctly
        sel.collapse(this.dragAnchorNode, this.dragAnchorOffset)
        sel.extend(caretRange.startContainer, caretRange.startOffset)
      } catch { /* ignore cross-node errors */ }
      this.scheduleUpdate()
    })
  }

  private onDotDragUp = (): void => {
    this.caret.classList.remove('dragging')
    document.removeEventListener('mousemove', this.onDotDragMove)
    document.removeEventListener('mouseup',   this.onDotDragUp)
    this.dragAnchorNode = null
  }

  // ── Front-dot drag (start cursor) ────────────────────────────────────────

  private onFrontDotMousedown = (e: MouseEvent): void => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return
    const range = sel.getRangeAt(0)
    this.frontDragAnchorNode = range.endContainer
    this.frontDragAnchorOffset = range.endOffset
    this.frontCaret.classList.add('dragging')
    document.addEventListener('mousemove', this.onFrontDotDragMove)
    document.addEventListener('mouseup',   this.onFrontDotDragUp)
  }

  private onFrontDotDragMove = (e: MouseEvent): void => {
    if (this.frontDotDragRafId !== null) return
    this.frontDotDragRafId = requestAnimationFrame(() => {
      this.frontDotDragRafId = null
      const caretRange = document.caretRangeFromPoint(e.clientX, e.clientY)
      if (!caretRange || !this.frontDragAnchorNode) return
      const sel = window.getSelection()
      if (!sel) return
      try {
        // Anchor at end; extend toward start — collapse+extend handles inversion
        sel.collapse(this.frontDragAnchorNode, this.frontDragAnchorOffset)
        sel.extend(caretRange.startContainer, caretRange.startOffset)
      } catch { /* ignore cross-node errors */ }
      this.scheduleUpdate()
    })
  }

  private onFrontDotDragUp = (): void => {
    this.frontCaret.classList.remove('dragging')
    document.removeEventListener('mousemove', this.onFrontDotDragMove)
    document.removeEventListener('mouseup',   this.onFrontDotDragUp)
    this.frontDragAnchorNode = null
  }

  // ── Multi-selection ───────────────────────────────────────────────────────

  private onDocMousedownMulti = (e: MouseEvent): void => {
    const addKey = getKeybinding('multi-select-add')
    const wantMeta = addKey.toLowerCase().includes('meta')
    const wantCtrl = addKey.toLowerCase().includes('ctrl')
    const modifier = wantMeta ? e.metaKey : (wantCtrl ? e.ctrlKey : false)
    if (!modifier || e.button !== 0) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    e.preventDefault()
    this.multiClickStart = { x: e.clientX, y: e.clientY }
    document.addEventListener('mouseup', this.onMultiClickUp, { once: true })
  }

  private onMultiClickUp = (e: MouseEvent): void => {
    if (!this.multiClickStart) return
    const r1 = document.caretRangeFromPoint(this.multiClickStart.x, this.multiClickStart.y)
    const r2 = document.caretRangeFromPoint(e.clientX, e.clientY)
    this.multiClickStart = null
    if (!r1 || !r2) return
    try {
      const range = document.createRange()
      range.setStart(r1.startContainer, r1.startOffset)
      range.setEnd(r2.startContainer, r2.startOffset)
      if (range.toString().trim()) {
        this.extraRanges.push(range)
        this.syncHighlights()
        this.updateCountBadge()
      }
    } catch { /* ignore */ }
  }

  private onKeydownMulti = (e: KeyboardEvent): void => {
    const selectNextKey = getKeybinding('select-next')
    if (!matchesBinding(e, selectNextKey)) return
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0) return
    const searchText = sel.toString().trim()
    if (!searchText) return
    e.preventDefault()
    const lastRange = this.extraRanges.at(-1) ?? sel.getRangeAt(0)
    const next = this.findNextOccurrence(searchText, lastRange)
    if (!next) return
    this.extraRanges.push(next)
    this.syncHighlights()
    this.updateCountBadge()
    this.scheduleUpdate()
  }

  private findNextOccurrence(text: string, after: Range): Range | null {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let node: Text | null
    while ((node = walker.nextNode() as Text | null)) {
      const startAt = node === after.endContainer ? after.endOffset : 0
      const idx = node.textContent!.indexOf(text, startAt)
      if (idx === -1) continue
      if (node === after.endContainer && idx < after.endOffset) continue
      const r = document.createRange()
      r.setStart(node, idx); r.setEnd(node, idx + text.length)
      return r
    }
    // wrap around
    const walker2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while ((node = walker2.nextNode() as Text | null)) {
      const idx = node.textContent!.indexOf(text)
      if (idx === -1) continue
      const r = document.createRange()
      r.setStart(node, idx); r.setEnd(node, idx + text.length)
      return r
    }
    return null
  }

  private syncHighlights(): void {
    if (!('highlights' in CSS)) return
    const hl = CSS as unknown as { highlights: { set(k: string, v: unknown): void; delete(k: string): void } }
    if (this.extraRanges.length === 0) { hl.highlights.delete('ygg-multi'); return }
    hl.highlights.set('ygg-multi', new (window as unknown as { Highlight: new (...r: Range[]) => unknown }).Highlight(...this.extraRanges))
  }

  private updateCountBadge(): void {
    const total = 1 + this.extraRanges.length
    if (total > 1) {
      this.countBadge.textContent = `×${total}`
      this.countBadge.style.display = ''
    } else {
      this.countBadge.style.display = 'none'
    }
  }

  // ── Core ──────────────────────────────────────────────────────────────────

  private onDocMousedown = (): void => { this.mouseIsDown = true }
  private onDocMouseup   = (): void => { this.mouseIsDown = false; setTimeout(() => this.scheduleUpdate(), 10) }

  private onKeyup = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') { this.hide(); return }
    this.scheduleUpdate()
  }

  private onSelectionChange = (): void => {
    this.scheduleUpdate()
  }

  private scheduleUpdate(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.rafId = requestAnimationFrame(() => { this.rafId = null; this.update() })
  }

  private update(): void {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) { this.hide(); return }
    const range = sel.getRangeAt(0)
    if (!sel.toString().trim()) { this.hide(); return }

    // getClientRects() returns per-line rects — robust for keyboard selections
    // where getBoundingClientRect() on a collapsed range can return zero.
    const rects = Array.from(range.getClientRects())
    if (rects.length === 0) { this.hide(); return }

    const firstRect = rects[0]
    const lastRect  = rects[rects.length - 1]

    // ── End cursor (purple) — right edge of last selection rect ───────────
    this.caret.style.left = `${lastRect.right}px`
    this.caret.style.top  = `${lastRect.top}px`
    this.caretLine.style.height = `${lastRect.height || 16}px`
    this.caret.classList.add('visible')

    // ── Front cursor (pink) — left edge of first selection rect ──────────
    const FRONT_DOT_OFFSET = 12  // 8px dot + 4px margin-bottom
    this.frontCaret.style.left = `${firstRect.left}px`
    this.frontCaret.style.top  = `${firstRect.top - FRONT_DOT_OFFSET}px`
    this.frontCaretLine.style.height = `${firstRect.height || 16}px`
    this.frontCaret.classList.add('visible')
  }

  private hide(): void {
    this.caret.classList.remove('visible')
    this.frontCaret.classList.remove('visible')
    this.extraRanges = []
    this.syncHighlights()
    this.updateCountBadge()
  }

  destroy(): void {
    document.removeEventListener('mousedown',       this.onDocMousedown)
    document.removeEventListener('mouseup',         this.onDocMouseup)
    document.removeEventListener('keyup',           this.onKeyup)
    document.removeEventListener('selectionchange', this.onSelectionChange)
    document.removeEventListener('mousedown',       this.onDocMousedownMulti)
    document.removeEventListener('keydown',         this.onKeydownMulti)
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.extraRanges = []
    this.syncHighlights()
    this.caret.remove()
    this.frontCaret.remove()
  }

  /** Returns all selected text (primary + extras) joined by newline */
  getAllSelectedText(): string {
    const primary = window.getSelection()?.toString() ?? ''
    return [primary, ...this.extraRanges.map(r => r.toString())].filter(Boolean).join('\n')
  }
}
