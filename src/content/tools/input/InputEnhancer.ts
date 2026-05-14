const CARET_ID = 'yggdrasil-bifrost-caret'
const CARET_STYLE_ID = 'yggdrasil-caret-style'

const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
const SHORTCUT = isMac ? '⌘K' : 'Ctrl+K'

const CARET_CSS = `
#${CARET_ID} {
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
  cursor: pointer;
}
#${CARET_ID}.visible {
  opacity: 1;
  pointer-events: auto;
}
#${CARET_ID} .cb-line {
  width: 2px;
  background: #a855f7;
  border-radius: 1px;
  box-shadow: 0 0 5px rgba(168, 85, 247, 0.45);
  transition: transform 0.15s, box-shadow 0.15s;
}
#${CARET_ID} .cb-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #a855f7;
  box-shadow: 0 0 5px rgba(168, 85, 247, 0.45);
  margin-top: 4px;
  flex-shrink: 0;
  transition: transform 0.15s, box-shadow 0.15s;
}
#${CARET_ID}:hover .cb-line {
  transform: scaleX(2.5);
  box-shadow: 0 0 10px rgba(168, 85, 247, 0.85);
}
#${CARET_ID}:hover .cb-dot {
  transform: scale(1.6);
  box-shadow: 0 0 10px rgba(168, 85, 247, 0.85);
}
#${CARET_ID} .cb-tip {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  background: #111111;
  border: 1px solid #2a2a2a;
  border-radius: 3px;
  padding: 3px 8px;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 11px;
  color: #a855f7;
  white-space: nowrap;
  letter-spacing: 0.05em;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s;
}
#${CARET_ID}:hover .cb-tip {
  opacity: 1;
}
`

export class InputEnhancer {
  private caret: HTMLDivElement
  private line: HTMLDivElement
  private hideTimer: ReturnType<typeof setTimeout> | null = null
  private showTimer: ReturnType<typeof setTimeout> | null = null
  private showAllowed = false
  private rafId: number | null = null
  private currentInput: HTMLInputElement | HTMLTextAreaElement | null = null

  // drag state
  private dragAnchor = 0
  private dragMoved = false
  private pendingDragX = 0
  private pendingDragY = 0
  private dragRafId: number | null = null

  constructor() {
    this.injectStyle()
    const { caret, line } = this.createCaret()
    this.caret = caret
    this.line = line
    document.addEventListener('focusin', this.onFocusIn)
    document.addEventListener('focusout', this.onFocusOut)
    document.addEventListener('selectionchange', this.onSelectionChange)
  }

  private injectStyle(): void {
    if (document.getElementById(CARET_STYLE_ID)) return
    const style = document.createElement('style')
    style.id = CARET_STYLE_ID
    style.textContent = CARET_CSS
    document.head.appendChild(style)
  }

  private createCaret(): { caret: HTMLDivElement; line: HTMLDivElement } {
    const caret = document.createElement('div')
    caret.id = CARET_ID

    const line = document.createElement('div')
    line.className = 'cb-line'

    const dot = document.createElement('div')
    dot.className = 'cb-dot'

    const tip = document.createElement('div')
    tip.className = 'cb-tip'
    tip.textContent = SHORTCUT

    caret.appendChild(line)
    caret.appendChild(dot)
    caret.appendChild(tip)

    caret.addEventListener('mousedown', this.onMousedown)

    document.body.appendChild(caret)
    return { caret, line }
  }

  private onMousedown = (e: MouseEvent): void => {
    e.preventDefault() // keep input focused
    const el = this.currentInput
    if (!el) return

    this.dragAnchor = el.selectionStart ?? 0
    this.dragMoved = false

    document.addEventListener('mousemove', this.onDragMove)
    document.addEventListener('mouseup', this.onMouseup)
  }

  private onDragMove = (e: MouseEvent): void => {
    this.dragMoved = true
    this.pendingDragX = e.clientX
    this.pendingDragY = e.clientY

    if (this.dragRafId !== null) return
    this.dragRafId = requestAnimationFrame(() => {
      this.dragRafId = null
      const el = this.currentInput
      if (!el) return
      const dragPos = getCharIndexFromPoint(el, this.pendingDragX, this.pendingDragY)
      el.setSelectionRange(
        Math.min(this.dragAnchor, dragPos),
        Math.max(this.dragAnchor, dragPos),
      )
    })
  }

  private onMouseup = (): void => {
    document.removeEventListener('mousemove', this.onDragMove)
    document.removeEventListener('mouseup', this.onMouseup)

    if (!this.dragMoved) {
      // plain click → open omnibar
      chrome.runtime.sendMessage({ type: 'TOGGLE_OMNIBAR' })
    }

    this.dragMoved = false
  }

  private onFocusIn = (e: FocusEvent): void => {
    const target = e.target
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) return
    if (target instanceof HTMLInputElement && target.type === 'password') return
    if (target.closest('#yggdrasil-bifrost-host')) return

    this.currentInput = target
    if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null }
    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    this.showAllowed = false
    target.addEventListener('scroll', this.onInputScroll)
    target.addEventListener('mousedown', this.onInputMousedown)
    this.showTimer = setTimeout(() => {
      this.showTimer = null
      this.showAllowed = true
      this.scheduleUpdate()
    }, 100)
  }

  private onFocusOut = (e: FocusEvent): void => {
    const target = e.target
    if (target instanceof HTMLElement) {
      target.removeEventListener('scroll', this.onInputScroll)
      target.removeEventListener('mousedown', this.onInputMousedown)
    }
    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    this.showAllowed = false
    this.hideTimer = setTimeout(() => {
      this.caret.classList.remove('visible')
      this.currentInput = null
    }, 200)
  }

  private onInputMousedown = (): void => {
    // Reset appear delay on every click so triple-click sequences don't
    // show the caret mid-sequence and intercept the third click.
    this.caret.classList.remove('visible')
    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    this.showAllowed = false
    this.showTimer = setTimeout(() => {
      this.showTimer = null
      this.showAllowed = true
      this.scheduleUpdate()
    }, 100)
  }

  private onSelectionChange = (): void => {
    if (document.activeElement !== this.currentInput) return
    this.scheduleUpdate()
  }

  private onInputScroll = (): void => {
    this.scheduleUpdate()
  }

  private scheduleUpdate(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null
      this.updateCaretPosition()
    })
  }

  private updateCaretPosition(): void {
    const el = this.currentInput
    if (!el || !this.showAllowed) return

    // Track selection end so the indicator follows the active drag handle
    const pos = el.selectionEnd ?? el.selectionStart ?? 0
    const coords = getCaretCoordinates(el, pos)
    if (!coords) { this.caret.classList.remove('visible'); return }

    const rect = el.getBoundingClientRect()
    if (
      coords.x < rect.left || coords.x > rect.right ||
      coords.y < rect.top  || coords.y > rect.bottom
    ) {
      this.caret.classList.remove('visible')
      return
    }

    this.caret.style.left = `${coords.x}px`
    this.caret.style.top = `${coords.y}px`
    this.line.style.height = `${coords.lineHeight}px`
    this.caret.classList.add('visible')
  }
}

// ── Mirror-div helpers ────────────────────────────────────────────────────

function buildMirrorDiv(
  el: HTMLInputElement | HTMLTextAreaElement,
  style: CSSStyleDeclaration,
  isInput: boolean,
): HTMLDivElement {
  const div = document.createElement('div')
  div.style.cssText = [
    'position:fixed', 'top:0', 'left:0', 'margin:0',
    'visibility:hidden', 'pointer-events:none',
    `width:${style.width}`,
    `font-family:${style.fontFamily}`,
    `font-size:${style.fontSize}`,
    `font-weight:${style.fontWeight}`,
    `font-style:${style.fontStyle}`,
    `font-variant:${style.fontVariant}`,
    `letter-spacing:${style.letterSpacing}`,
    `line-height:${style.lineHeight}`,
    `text-transform:${style.textTransform}`,
    `word-spacing:${style.wordSpacing}`,
    `padding-top:${style.paddingTop}`,
    `padding-right:${style.paddingRight}`,
    `padding-bottom:${style.paddingBottom}`,
    `padding-left:${style.paddingLeft}`,
    `border-top-width:${style.borderTopWidth}`,
    `border-right-width:${style.borderRightWidth}`,
    `border-bottom-width:${style.borderBottomWidth}`,
    `border-left-width:${style.borderLeftWidth}`,
    'border-style:solid', 'border-color:transparent',
    `box-sizing:${style.boxSizing}`,
    isInput ? 'white-space:nowrap' : 'white-space:pre-wrap',
    isInput ? 'overflow:hidden' : 'overflow:auto',
    isInput ? '' : 'word-break:break-word',
  ].filter(Boolean).join(';')
  return div
}

function measureAtPos(
  el: HTMLInputElement | HTMLTextAreaElement,
  pos: number,
  div: HTMLDivElement,
  isInput: boolean,
): { left: number; top: number } {
  // Replace div content up to pos, add zero-width marker
  while (div.firstChild) div.removeChild(div.firstChild)
  div.textContent = el.value.slice(0, pos)
  const marker = document.createElement('span')
  marker.textContent = '\u200b'
  div.appendChild(marker)

  if (!isInput) {
    div.scrollTop = el.scrollTop
    div.scrollLeft = el.scrollLeft
  }

  const mr = marker.getBoundingClientRect()
  return { left: mr.left, top: mr.top }
}

function getCaretCoordinates(
  el: HTMLInputElement | HTMLTextAreaElement,
  pos: number,
): { x: number; y: number; lineHeight: number } | null {
  const style = getComputedStyle(el)
  const rect = el.getBoundingClientRect()
  const isInput = el.nodeName === 'INPUT'

  const div = buildMirrorDiv(el, style, isInput)
  document.body.appendChild(div)
  const mr = measureAtPos(el, pos, div, isInput)
  document.body.removeChild(div)

  const lh = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5
  return {
    x: rect.left + mr.left - (isInput ? el.scrollLeft : 0),
    y: rect.top  + mr.top,
    lineHeight: lh,
  }
}

// Binary search for the character index closest to a viewport point.
// Reuses a single mirror div across all iterations for performance.
function getCharIndexFromPoint(
  el: HTMLInputElement | HTMLTextAreaElement,
  clientX: number,
  clientY: number,
): number {
  const len = el.value.length
  if (len === 0) return 0

  const style = getComputedStyle(el)
  const rect = el.getBoundingClientRect()
  const isInput = el.nodeName === 'INPUT'
  const lh = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5

  const div = buildMirrorDiv(el, style, isInput)
  document.body.appendChild(div)

  let lo = 0, hi = len
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    const mr = measureAtPos(el, mid, div, isInput)
    const x = rect.left + mr.left - (isInput ? el.scrollLeft : 0)
    const y = rect.top  + mr.top

    const above    = y + lh <= clientY
    const sameLine = y <= clientY && clientY < y + lh

    if (above || (sameLine && x <= clientX)) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }

  document.body.removeChild(div)
  return Math.max(0, Math.min(lo, len))
}
