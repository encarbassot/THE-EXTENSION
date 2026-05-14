import { selectionStore, SelectionSnapshot } from './selectionStore'

const SUPPRESS_STYLE_ID = 'ygg-sel-suppress'
const NOT_EDITABLE = ':not(input):not(textarea):not([contenteditable]):not([contenteditable="true"]):not([contenteditable=""])'
const SUPPRESS_CSS =
  `html body *${NOT_EDITABLE}::selection{background-color:transparent!important;color:inherit!important}` +
  `html body *${NOT_EDITABLE}::-moz-selection{background-color:transparent!important;color:inherit!important}`

const BLOCK_DISPLAY = new Set([
  'block', 'flex', 'grid', 'table', 'table-cell', 'list-item',
  'table-row', 'table-caption',
])

/** Walk up the DOM to find the first non-transparent background color. */
function getEffectiveBgColor(el: HTMLElement): string {
  let cur: HTMLElement | null = el
  while (cur && cur !== document.documentElement) {
    const bg = window.getComputedStyle(cur).backgroundColor
    if (bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') return bg
    cur = cur.parentElement
  }
  const bodyBg = window.getComputedStyle(document.body).backgroundColor
  return (bodyBg && bodyBg !== 'transparent' && bodyBg !== 'rgba(0, 0, 0, 0)')
    ? bodyBg
    : 'rgb(255, 255, 255)'
}

/** Walk up the DOM to find the nearest block-level ancestor that controls line wrapping. */
function nearestBlock(el: HTMLElement): HTMLElement {
  let cur: HTMLElement | null = el
  while (cur && cur !== document.body) {
    const d = window.getComputedStyle(cur).display
    if (BLOCK_DISPLAY.has(d)) return cur
    cur = cur.parentElement
  }
  return document.body
}

/** True if the node lives inside an interactive editable element. */
function isInEditable(node: Node | null): boolean {
  if (!node) return false
  const el = node.nodeType === Node.ELEMENT_NODE
    ? (node as Element)
    : (node as Node).parentElement
  if (!el) return false
  return !!el.closest('input, textarea, [contenteditable="true"], [contenteditable=""]')
}

/**
 * Clone an element and inline every font-metric computed style on every
 * descendant so the HTML can be rendered in any context (e.g. shadow DOM)
 * and produce byte-identical line-break positions.
 *
 * Only the properties that affect text shaping / metrics are copied.
 * Box-model props (margin, padding, border) are zeroed so they don't
 * introduce extra space inside the card.
 */
function cloneWithInlineMetrics(source: Element, depth = 0): HTMLElement {
  const clone = source.cloneNode(false) as HTMLElement

  // Strip all attributes — we don't want ids, classes, hrefs, event handlers
  for (const { name } of Array.from(clone.attributes)) {
    if (name !== 'dir') clone.removeAttribute(name)
  }

  const cs = window.getComputedStyle(source)

  // Normalize display: block children become inline so they don't create
  // extra block-formatting contexts inside our flat card div.
  const origDisplay = cs.display
  const display = origDisplay.startsWith('inline') ? origDisplay : 'inline'

  clone.style.cssText = [
    `font-family: ${cs.fontFamily}`,
    `font-size: ${cs.fontSize}`,
    `font-weight: ${cs.fontWeight}`,
    `font-style: ${cs.fontStyle}`,
    `font-variant: ${cs.fontVariant}`,
    `font-stretch: ${cs.fontStretch}`,
    `line-height: ${cs.lineHeight}`,
    `letter-spacing: ${cs.letterSpacing}`,
    `word-spacing: ${cs.wordSpacing}`,
    `text-transform: ${cs.textTransform}`,
    `text-indent: ${cs.textIndent}`,
    `direction: ${cs.direction}`,
    `vertical-align: ${cs.verticalAlign}`,
    `white-space: ${cs.whiteSpace}`,
    `display: ${display}`,
    `margin: 0`,
    `padding: 0`,
    `border: none`,
    `background: transparent`,
    `color: inherit`,
    `text-decoration: none`,
    `text-shadow: none`,
    `box-shadow: none`,
  ].join(';')

  // Recurse into children (text nodes copy automatically via cloneNode)
  if (depth < 12) {
    for (const child of Array.from(source.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        clone.appendChild(child.cloneNode())
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        clone.appendChild(cloneWithInlineMetrics(child as Element, depth + 1))
      }
      // Skip comments, PIs, etc.
    }
  } else {
    // At max depth just copy text
    clone.textContent = (source as HTMLElement).innerText ?? source.textContent ?? ''
  }

  return clone
}

export class SelectionInterceptor {
  private suppressStyle: HTMLStyleElement | null = null
  private rafId: number | null = null
  private mouseDown = false
  private mouseDownFromHost = false
  private enabled = true
  private lastCapturedAt = 0

  private isFromHost(e: Event): boolean {
    return e.composedPath().some(
      n => (n as Element).id === 'yggdrasil-bifrost-host'
    )
  }

  constructor() {
    // Read initial enabled state, default true
    chrome.storage.local.get('selectionInterceptorEnabled', (r) => {
      this.enabled = (r.selectionInterceptorEnabled as boolean) ?? true
      if (this.enabled) this.setSuppressStyle(true)
    })
    // React to toggle changes live
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !('selectionInterceptorEnabled' in changes)) return
      this.enabled = (changes.selectionInterceptorEnabled.newValue as boolean) ?? true
      if (this.enabled) {
        this.setSuppressStyle(true)
      } else {
        this.setSuppressStyle(false)
        this.clear()
      }
    })
    document.addEventListener('mousedown',       this.onMouseDown,       { capture: true })
    document.addEventListener('mouseup',         this.onMouseUp,         { capture: true })
    document.addEventListener('selectionchange', this.onSelectionChange)
    document.addEventListener('keyup',           this.onKeyUp)
    window.addEventListener('scroll',            this.onScroll, { passive: true, capture: true })
  }

  private onMouseDown = (e: MouseEvent): void => {
    this.mouseDownFromHost = this.isFromHost(e)
    if (!this.mouseDownFromHost) this.mouseDown = true
  }

  private onMouseUp = (e: MouseEvent): void => {
    this.mouseDown = false
    if (!this.mouseDownFromHost) setTimeout(() => this.schedule(), 10)
    this.mouseDownFromHost = false
  }

  private onSelectionChange = (): void => {
    this.schedule()
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') { this.clear(); return }
    this.schedule()
  }

  private onScroll = (): void => { this.schedule() }

  private schedule(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.rafId = requestAnimationFrame(() => { this.rafId = null; this.evaluate() })
  }

  private evaluate(): void {
    if (!this.enabled) return
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      if (Date.now() - this.lastCapturedAt < 200) return
      return  // only Escape clears — not clicks
    }

    const text = sel.toString().trim()
    if (!text) return

    if (isInEditable(sel.anchorNode)) return

    const range = sel.getRangeAt(0)
    const boundingRect = range.getBoundingClientRect()
    if (boundingRect.width === 0 && boundingRect.height === 0) return

    // Derive element from commonAncestorContainer — tighter than anchorNode,
    // which can be body when the drag starts in inter-element whitespace.
    const commonNode = range.commonAncestorContainer
    const el: HTMLElement = (
      commonNode.nodeType === Node.ELEMENT_NODE
        ? commonNode as HTMLElement
        : (commonNode as Node).parentElement
    ) ?? document.body

    // Block ancestor: controls line-wrap width and card position.
    // If it resolves to body the selection is spanning page-level whitespace
    // (mid-drag artifact) — keep old snapshot visible and wait for next frame.
    const blockEl = nearestBlock(el)
    if (blockEl === document.body || blockEl === document.documentElement) {
      const prev = selectionStore.snapshot ?? selectionStore.live
      if (prev) {
        const freshRects = Array.from({ length: sel.rangeCount }, (_, i) => sel.getRangeAt(i))
          .flatMap(r => Array.from(r.getClientRects()).map(c => DOMRect.fromRect(c)))
        const freshCursors = Array.from({ length: sel.rangeCount }, (_, i) => {
          const rr = Array.from(sel.getRangeAt(i).getClientRects())
          if (rr.length === 0) return []
          const first = rr[0]; const last = rr[rr.length - 1]
          return [
            { rect: DOMRect.fromRect({ x: first.left,  y: first.top, width: 0, height: first.height }), side: 'start' as const },
            { rect: DOMRect.fromRect({ x: last.right,  y: last.top,  width: 0, height: last.height  }), side: 'end'   as const },
          ]
        }).flat()
        const updated = { ...prev, text, boundingRect: DOMRect.fromRect(boundingRect), rects: freshRects, cursors: freshCursors }
        selectionStore.emit(this.mouseDown
          ? { type: 'live',     snapshot: updated }
          : { type: 'captured', snapshot: updated }
        )
      }
      return
    }

    const cs = window.getComputedStyle(blockEl)
    const blockRect = blockEl.getBoundingClientRect()
    const padLeft  = parseFloat(cs.paddingLeft)  || 0
    const padRight = parseFloat(cs.paddingRight) || 0
    const containerContentLeft  = blockRect.left + padLeft
    const containerContentWidth = blockEl.clientWidth - padLeft - padRight

    // containerText: short plain-text for omnibar context pill
    const containerEl: Element = el.closest
      ? (el.closest('p,li,td,h1,h2,h3,h4,h5,h6,blockquote,pre,div') ?? el)
      : el
    const rawContainerText = containerEl.textContent?.trim() ?? text
    const containerText = rawContainerText.length > 1200
      ? rawContainerText.slice(0, 1200) + '…'
      : rawContainerText

    // contentBefore / contentAfter: plain-text split at selection boundaries
    // Used for ghost-word detection in SelectionOverlay
    let contentBefore = ''
    let contentAfter  = ''
    try {
      const rb = document.createRange()
      rb.selectNodeContents(blockEl)
      rb.setEnd(range.startContainer, range.startOffset)
      contentBefore = rb.toString()

      const ra = document.createRange()
      ra.selectNodeContents(blockEl)
      ra.setStart(range.endContainer, range.endOffset)
      contentAfter = ra.toString()
    } catch {
      const blockText = blockEl.textContent ?? ''
      const idx = blockText.indexOf(text)
      contentBefore = idx >= 0 ? blockText.slice(0, idx)              : ''
      contentAfter  = idx >= 0 ? blockText.slice(idx + text.length)   : ''
    }

    // containerHtml: cloned block with inlined font-metric styles.
    // Rendering this at containerContentWidth reproduces identical line breaks.
    const clone = cloneWithInlineMetrics(blockEl)
    const containerHtml = clone.innerHTML

    const elCs = window.getComputedStyle(el)
    const snapshot: SelectionSnapshot = {
      text,
      contentBefore,
      contentAfter,
      containerText,
      containerHtml,
      containerBackgroundColor: getEffectiveBgColor(blockEl),
      boundingRect: DOMRect.fromRect(boundingRect),
      rects: Array.from({ length: sel.rangeCount }, (_, i) => sel.getRangeAt(i))
        .flatMap(r => Array.from(r.getClientRects()).map(c => DOMRect.fromRect(c))),
      cursors: Array.from({ length: sel.rangeCount }, (_, i) => {
        const rects = Array.from(sel.getRangeAt(i).getClientRects())
        if (rects.length === 0) return []
        const first = rects[0]
        const last  = rects[rects.length - 1]
        return [
          { rect: DOMRect.fromRect({ x: first.left,  y: first.top, width: 0, height: first.height }), side: 'start' as const },
          { rect: DOMRect.fromRect({ x: last.right,  y: last.top,  width: 0, height: last.height  }), side: 'end'   as const },
        ]
      }).flat(),
      containerContentLeft,
      containerContentWidth,
      style: {
        fontFamily:    elCs.fontFamily,
        fontSize:      elCs.fontSize,
        fontWeight:    elCs.fontWeight,
        fontStyle:     elCs.fontStyle,
        lineHeight:    elCs.lineHeight,
        letterSpacing: elCs.letterSpacing,
        color:         elCs.color,
        direction:     elCs.direction,
      },
      rangeData: {
        startContainer: range.startContainer,
        startOffset:    range.startOffset,
        endContainer:   range.endContainer,
        endOffset:      range.endOffset,
      },
    }

    this.setSuppressStyle(true)

    if (this.mouseDown) {
      // Mid-drag: live preview — don't accumulate, don't clear browser selection
      selectionStore.emit({ type: 'live', snapshot })
    } else {
      // Mouse released: commit to list, then clear browser selection
      this.lastCapturedAt = Date.now()
      selectionStore.emit({ type: 'captured', snapshot })
      window.getSelection()?.removeAllRanges()
    }
  }

  private clear(): void {
    if (this.enabled) this.setSuppressStyle(true)
    if (selectionStore.snapshots.length > 0 || selectionStore.live !== null) {
      selectionStore.emit({ type: 'cleared' })
    }
  }

  private setSuppressStyle(on: boolean): void {
    if (on) {
      if (this.suppressStyle) return
      const s = document.createElement('style')
      s.id = SUPPRESS_STYLE_ID
      s.textContent = SUPPRESS_CSS
      document.head.appendChild(s)
      this.suppressStyle = s
    } else {
      this.suppressStyle?.remove()
      this.suppressStyle = null
    }
  }

  destroy(): void {
    document.removeEventListener('mousedown',       this.onMouseDown,       { capture: true })
    document.removeEventListener('mouseup',         this.onMouseUp,         { capture: true })
    document.removeEventListener('selectionchange', this.onSelectionChange)
    document.removeEventListener('keyup',           this.onKeyUp)
    window.removeEventListener('scroll',            this.onScroll, { capture: true })
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.setSuppressStyle(false)  // restore native selection on teardown
    if (selectionStore.snapshot !== null) selectionStore.emit({ type: 'cleared' })
  }
}
