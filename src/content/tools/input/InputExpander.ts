// ── InputExpander ─────────────────────────────────────────────────────────────
// • Left tab (⤢) on focused inputs → popup CM6 MD editor synced with input.
// • Hover input → 360° mana border fills → enters focus mode on complete.
// • Click/focus input → immediately enters focus mode.
// • Focus mode: page darkens, input spotlit — rendered by FocusZone in shadow DOM.

import { EditorView, keymap } from '@codemirror/view'
import { createEditorState } from '../../../../elio-react-components/components/elio-inputs/TextEditor/engine/createEditorState'
import editorCss from '../../../../elio-react-components/components/elio-inputs/TextEditor/engine/editor.css?inline'
import { ManaBar } from '../shared/ManaBar'
import { focusZoneStore } from '../../planes/focus-zone/focusZoneStore'

const STYLE_ID    = 'ygg-expander-style'
const ED_STYLE_ID = 'ygg-expander-editor-style'
const BUBBLE_ID   = 'ygg-expander-bubble'
const POPUP_ID    = 'ygg-expander-popup'

const MANA_MS = 900

// Walk up from input to find its visual wrapper (bordered/flex container).
// Returns the highest ancestor that still looks like a single input component,
// not a full-width block or a section wrapper.
function findInputWrapper(input: HTMLInputElement): HTMLElement {
  const inputRect = input.getBoundingClientRect()
  let el: HTMLElement = input

  for (let i = 0; i < 5; i++) {
    const parent = el.parentElement
    if (!parent || parent === document.body || parent === document.documentElement) break

    const r  = parent.getBoundingClientRect()
    const cs = getComputedStyle(parent)

    // Stop if parent is much taller than the input (it's a container, not wrapper)
    if (r.height > inputRect.height * 2.5) break
    // Stop if parent spans nearly full viewport width (block container)
    if (r.width > window.innerWidth * 0.85) break
    // Stop if parent has block-level layout with multiple children that aren't input-related
    if (cs.display === 'block' && parent.children.length > 3) break

    const hasBorder = parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderTopWidth) > 0
    const hasBg     = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent'
    const isFlex    = cs.display === 'flex' || cs.display === 'inline-flex'
    const hasRadius = parseFloat(cs.borderRadius) > 0

    if (hasBorder || hasBg || isFlex || hasRadius) el = parent
  }

  return el
}

// ── CM6 extensions ────────────────────────────────────────────────────────────

const purpleTheme = EditorView.theme(
  {
    '&': { height: '100%', background: 'transparent' },
    '.cm-content': { caretColor: '#a855f7', padding: '8px 10px' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#a855f7', borderLeftWidth: '2px' },
    '.cm-selectionBackground':                        { background: 'rgba(168,85,247,0.18) !important' },
    '&.cm-focused .cm-selectionBackground, ::selection': { background: 'rgba(168,85,247,0.22) !important' },
    '.cm-scroller': { fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit' },
    '.cm-activeLine': { background: 'rgba(168,85,247,0.04)' },
    '.cm-gutters':   { display: 'none' },
  },
  { dark: true },
)

const quoteWrapHandler = EditorView.inputHandler.of((view, _from, _to, text) => {
  const EXTRA: Record<string, string> = { '"': '"', "'": "'", '`': '`' }
  const close = EXTRA[text]
  if (!close) return false
  const { state } = view
  if (state.selection.ranges.every(r => r.empty)) return false
  const changes = state.changeByRange(range => {
    if (range.empty) return { range }
    const selected = state.doc.sliceString(range.from, range.to)
    return {
      changes: { from: range.from, to: range.to, insert: `${text}${selected}${close}` },
      range:   { anchor: range.from + 1, head: range.from + 1 + selected.length } as never,
    }
  })
  view.dispatch(view.state.update(changes, { scrollIntoView: true, userEvent: 'input' }))
  return true
})

function makeListKeymap(onClose: () => void) {
  return keymap.of([
    {
      key: 'Mod-Enter',
      run: () => { onClose(); return true },
    },
    {
      key: 'Enter',
      run: (view) => {
        const { state } = view
        const range = state.selection.main
        if (!range.empty) return false
        const line = state.doc.lineAt(range.head)
        const text = line.text
        if (text === '- ') {
          view.dispatch({
            changes: { from: line.from, to: line.to, insert: '' },
            selection: { anchor: line.from },
          })
          return true
        }
        if (text.startsWith('- ') && text.length > 2) {
          view.dispatch({
            changes: { from: range.head, to: range.head, insert: '\n- ' },
            selection: { anchor: range.head + 3 },
          })
          return true
        }
        return false
      },
    },
  ])
}

// ── CSS ───────────────────────────────────────────────────────────────────────

const CSS = `
#${BUBBLE_ID} {
  position: fixed;
  width: 16px;
  border-radius: 4px 0 0 4px;
  background: #111;
  border: 1px solid #2a2a2a;
  border-right: none;
  box-shadow: -2px 0 8px rgba(0,0,0,0.5);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  line-height: 1;
  color: #555;
  z-index: 2147483643;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s, border-color 0.12s, color 0.12s, background 0.12s;
  user-select: none;
}
#${BUBBLE_ID}.visible { opacity: 1; pointer-events: auto; }
#${BUBBLE_ID}:hover {
  border-color: #a855f7;
  color: #a855f7;
  background: #140820;
  box-shadow: -2px 0 10px rgba(168,85,247,0.3);
}
#${BUBBLE_ID}.active {
  border-color: #a855f7;
  color: #a855f7;
  background: #1a0a2e;
}

#${POPUP_ID} {
  position: fixed;
  z-index: 2147483644;
  background: #0e0e0e;
  border: 1px solid #2a2a2a;
  border-radius: 6px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.8), 0 0 0 1px rgba(168,85,247,0.12);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
  pointer-events: none;
  transition: opacity 0.14s, transform 0.14s cubic-bezier(0.34,1.2,0.64,1);
  --elio-primary: #a855f7;
  --elio-text: #e0e0e0;
  --elio-muted: #555;
}
#${POPUP_ID}.visible {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}
#${POPUP_ID} .exp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px 4px;
  border-bottom: 1px solid #1e1e1e;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 9px;
  color: #555;
  user-select: none;
  flex-shrink: 0;
}
#${POPUP_ID} .exp-label { color: #a855f7; letter-spacing: 0.06em; }
#${POPUP_ID} .exp-close {
  cursor: pointer;
  color: #555;
  font-size: 11px;
  line-height: 1;
  padding: 1px 3px;
  border-radius: 3px;
  transition: color 0.1s, background 0.1s;
}
#${POPUP_ID} .exp-close:hover { color: #e0e0e0; background: #1e1e1e; }
#${POPUP_ID} .exp-editor {
  flex: 1;
  min-height: 120px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
#${POPUP_ID} .mde-container { flex: 1; }
`

// ── Class ─────────────────────────────────────────────────────────────────────

export class InputExpander {
  private bubble:     HTMLDivElement
  private popup:      HTMLDivElement
  private editorWrap: HTMLDivElement
  private manaBar:    ManaBar

  private view:         EditorView | null = null
  private currentInput: HTMLInputElement | null = null
  private hoveredInput: HTMLInputElement | null = null

  private locked    = false
  private focusMode = false

  private hideTimer:  ReturnType<typeof setTimeout> | null = null
  private showTimer:  ReturnType<typeof setTimeout> | null = null
  private drainTimer: ReturnType<typeof setTimeout> | null = null

  private syncingFromInput  = false
  private syncingFromEditor = false

  private _savedPosition   = ''
  private _savedZIndex     = ''
  private _savedBackground = ''

  private mana    = 0
  private manaDir = 0
  private manaRaf: number | null = null
  private manaTs  = 0

  constructor() {
    this.injectStyle()
    const els     = this.buildElements()
    this.bubble    = els.bubble
    this.popup     = els.popup
    this.editorWrap = els.editorWrap
    this.manaBar   = new ManaBar({ gradientId: 'ygg-inp-grad' })
    this.manaBar.mount(document.body)

    document.addEventListener('focusin',   this.onFocusIn)
    document.addEventListener('focusout',  this.onFocusOut)
    document.addEventListener('scroll',    this.onScroll, true)
    window.addEventListener('resize',      this.onScroll)
  }

  destroy(): void {
    this.stopMana()
    this.manaBar.unmount()
    document.removeEventListener('focusin',   this.onFocusIn)
    document.removeEventListener('focusout',  this.onFocusOut)
    document.removeEventListener('scroll',    this.onScroll, true)
    window.removeEventListener('resize',      this.onScroll)
    this.bubble.remove()
    this.popup.remove()
    if (this.focusMode) focusZoneStore.deactivate()
  }

  // ── DOM ───────────────────────────────────────────────────────────────────

  private injectStyle(): void {
    if (!document.getElementById(STYLE_ID)) {
      const s = document.createElement('style')
      s.id = STYLE_ID; s.textContent = CSS
      document.head.appendChild(s)
    }
    if (!document.getElementById(ED_STYLE_ID)) {
      const s = document.createElement('style')
      s.id = ED_STYLE_ID; s.textContent = editorCss
      document.head.appendChild(s)
    }
  }

  private buildElements() {
    const bubble = document.createElement('div')
    bubble.id = BUBBLE_ID
    bubble.textContent = '⤢'
    bubble.title = 'Expand to editor'
    bubble.addEventListener('mousedown', (e) => { e.preventDefault() })
    bubble.addEventListener('click', this.onBubbleClick)
    document.body.appendChild(bubble)

    const popup = document.createElement('div')
    popup.id = POPUP_ID

    const header = document.createElement('div')
    header.className = 'exp-header'

    const label = document.createElement('span')
    label.className = 'exp-label'
    label.textContent = 'EXPAND'

    const hints = document.createElement('span')
    hints.style.cssText = 'color:#333;font-size:8px;letter-spacing:0.04em'
    hints.textContent = '⌘B bold · ⌘I italic · ⌘E code · ⌘K link'

    const closeBtn = document.createElement('span')
    closeBtn.className = 'exp-close'
    closeBtn.textContent = '✕'
    closeBtn.addEventListener('mousedown', (e) => { e.preventDefault() })
    closeBtn.addEventListener('click',     () => this.closePopup())

    header.append(label, hints, closeBtn)

    const editorWrap = document.createElement('div')
    editorWrap.className = 'exp-editor'

    const mdeContainer = document.createElement('div')
    mdeContainer.className = 'mde-container'
    mdeContainer.setAttribute('data-rich', 'true')
    editorWrap.appendChild(mdeContainer)

    popup.append(header, editorWrap)
    document.body.appendChild(popup)

    return { bubble, popup, editorWrap }
  }

  // ── CM editor lifecycle ───────────────────────────────────────────────────

  private mountEditor(initialValue: string): void {
    const container = this.editorWrap.querySelector('.mde-container') as HTMLDivElement
    this.view = new EditorView({
      state: createEditorState({
        doc: initialValue,
        onChange: (val) => {
          if (this.syncingFromInput) return
          this.syncingFromEditor = true
          this.writeToInput(val)
          this.syncingFromEditor = false
        },
        extraExtensions: [purpleTheme, quoteWrapHandler, makeListKeymap(() => this.closePopup())],
      }),
      parent: container,
    })
    this.view.dom.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); this.closePopup() }
    }, true)
  }

  private destroyEditor(): void {
    this.view?.destroy()
    this.view = null
    const container = this.editorWrap.querySelector('.mde-container') as HTMLDivElement
    while (container.firstChild) container.removeChild(container.firstChild)
  }

  // ── Hover → mana ─────────────────────────────────────────────────────────

  private onMouseOver = (e: MouseEvent): void => {
    if (this.focusMode) return
    const t = e.target
    if (!(t instanceof HTMLInputElement)) return
    if (['password','hidden','file','checkbox','radio','submit','button'].includes(t.type)) return
    if (t.closest('#yggdrasil-bifrost-host')) return

    if (t === this.hoveredInput) return
    this.stopMana()
    this.hoveredInput = t
    t.addEventListener('mouseleave', this.onInputMouseLeave, { once: true })
    this.setManaDir(1)
  }

  private onInputMouseLeave = (): void => {
    this.scheduleDrain()
  }

  // ── Mana system ──────────────────────────────────────────────────────────

  private setManaDir(dir: number): void {
    this.manaDir = dir
    if (this.manaRaf !== null) return
    this.manaTs  = performance.now()
    this.manaRaf = requestAnimationFrame(this.manaTick)
  }

  private manaTick = (ts: number): void => {
    const dt = ts - this.manaTs
    this.manaTs = ts
    this.mana = Math.max(0, Math.min(1, this.mana + this.manaDir * (dt / MANA_MS)))
    this.updateManaUI()

    if (this.mana >= 1 && this.manaDir > 0) {
      this.manaDir = 0; this.manaRaf = null
      return
    }
    if (this.mana <= 0) {
      this.manaRaf = null; this.hoveredInput = null
      this.manaBar.hide()
      return
    }
    this.manaRaf = requestAnimationFrame(this.manaTick)
  }

  private updateManaUI(): void {
    if (!this.hoveredInput || this.mana <= 0) {
      this.manaBar.hide()
      return
    }
    const r = this.hoveredInput.getBoundingClientRect()
    this.manaBar.update(r, 4, 3)
    this.manaBar.setProgress(this.mana)
    this.manaBar.show()
  }

  private scheduleDrain(): void {
    if (this.drainTimer) return
    this.drainTimer = setTimeout(() => {
      this.drainTimer = null
      this.setManaDir(-1)
    }, 150)
  }

  private stopMana(): void {
    if (this.drainTimer) { clearTimeout(this.drainTimer); this.drainTimer = null }
    if (this.manaRaf !== null) { cancelAnimationFrame(this.manaRaf); this.manaRaf = null }
    this.mana = 0; this.manaDir = 0
    this.manaBar.hide()
  }

  // ── Focus mode ───────────────────────────────────────────────────────────

  private enterFocusMode(): void {
    if (this.focusMode || !this.currentInput) return
    this.focusMode = true
    this.stopMana()

    this._savedPosition   = ''
    this._savedZIndex     = ''
    this._savedBackground = ''

    focusZoneStore.activate(
      findInputWrapper(this.currentInput).getBoundingClientRect(),
      () => this.exitFocusMode(),
    )
  }

  private exitFocusMode(): void {
    if (!this.focusMode) return
    this.focusMode = false

    if (this.currentInput) {
      // no-op: z-index lift removed, FocusZone uses 4-strip layout
    }

    focusZoneStore.deactivate()

    if (this.locked) this.closePopup()
    else this.scheduleHide()
  }

  // ── Focus tracking ────────────────────────────────────────────────────────

  private onFocusIn = (e: FocusEvent): void => {
    if (this.locked) return

    const t = e.target
    if (!(t instanceof HTMLInputElement)) return
    if (['password','hidden','file','checkbox','radio','submit','button'].includes(t.type)) return
    if (t.closest('#yggdrasil-bifrost-host')) return

    this.currentInput = t
    t.addEventListener('input', this.onInputInput)

    if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null }
    this.showTimer = setTimeout(() => {
      this.showTimer = null
      this.positionBubble()
      this.bubble.classList.add('visible')
    }, 80)
  }

  private onFocusOut = (e: FocusEvent): void => {
    if (this.locked) return

    const t = e.target
    if (t instanceof HTMLElement) t.removeEventListener('input', this.onInputInput)

    const next = e.relatedTarget as Element | null
    if (next && (next === this.bubble || this.bubble.contains(next))) return

    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    this.exitFocusMode()
    this.scheduleHide()
  }

  // ── Bubble ────────────────────────────────────────────────────────────────

  private onBubbleClick = (): void => {
    if (this.locked) this.closePopup()
    else             this.openPopup()
  }

  // ── Popup open / close ────────────────────────────────────────────────────

  private openPopup(): void {
    if (!this.currentInput) return
    this.locked = true
    this.bubble.classList.add('active')

    const cs = getComputedStyle(this.currentInput)
    this.editorWrap.style.fontFamily = cs.fontFamily
    this.editorWrap.style.fontSize   = cs.fontSize
    this.editorWrap.style.lineHeight = cs.lineHeight

    this.positionPopup()
    this.popup.classList.add('visible')
    this.mountEditor(this.currentInput.value)
    requestAnimationFrame(() => this.view?.focus())
  }

  private closePopup(): void {
    this.locked = false
    this.bubble.classList.remove('active')
    this.popup.classList.remove('visible')
    this.destroyEditor()
    this.currentInput?.focus()
  }

  // ── Sync ──────────────────────────────────────────────────────────────────

  private onInputInput = (): void => {
    if (this.syncingFromEditor || !this.locked || !this.view) return
    const newVal  = this.currentInput?.value ?? ''
    const current = this.view.state.doc.toString()
    if (current === newVal) return
    this.syncingFromInput = true
    this.view.dispatch({ changes: { from: 0, to: current.length, insert: newVal } })
    this.syncingFromInput = false
  }

  private writeToInput(value: string): void {
    if (!this.currentInput) return
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    nativeSetter?.call(this.currentInput, value)
    this.currentInput.dispatchEvent(new Event('input',  { bubbles: true }))
    this.currentInput.dispatchEvent(new Event('change', { bubbles: true }))
  }

  // ── Positioning ───────────────────────────────────────────────────────────

  private positionBubble(): void {
    if (!this.currentInput) return
    const r = findInputWrapper(this.currentInput).getBoundingClientRect()
    this.bubble.style.height = `${r.height}px`
    this.bubble.style.left   = `${r.left - 16}px`
    this.bubble.style.top    = `${r.top}px`
  }

  private positionPopup(): void {
    if (!this.currentInput) return
    const r     = findInputWrapper(this.currentInput).getBoundingClientRect()
    const vw    = window.innerWidth
    const width = Math.max(r.width, 280)
    const left  = Math.min(Math.max(r.left, 4), vw - width - 4)
    this.popup.style.width = `${width}px`
    this.popup.style.left  = `${left}px`
    this.popup.style.top   = `${r.top}px`
  }

  private onScroll = (): void => {
    if (!this.currentInput) return
    this.positionBubble()
    if (this.focusMode) {
      focusZoneStore.update(findInputWrapper(this.currentInput).getBoundingClientRect())
    }
    if (this.locked) this.positionPopup()
  }

  // ── Bubble hide ───────────────────────────────────────────────────────────

  private scheduleHide(): void {
    this.hideTimer = setTimeout(() => {
      if (this.locked || this.focusMode) return
      this.bubble.classList.remove('visible')
      if (this.currentInput) {
        this.currentInput.removeEventListener('input', this.onInputInput)
        this.currentInput = null
      }
    }, 150)
  }
}
