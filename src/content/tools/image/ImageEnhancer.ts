const CARD_ID      = 'ygg-img-card'
const STYLE_ID     = 'ygg-img-card-style'
const IMG_STYLE_ID = 'ygg-img-hover-style'
const IMG_CLS      = 'yig-img-active'

const MIN_W = 150
const MIN_H = 100

const ICON_DL      = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`
const ICON_COPY_IMG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="13" height="13" rx="2"/><path d="M8 21h9a2 2 0 0 0 2-2V8"/><circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" stroke="none"/><polyline points="21 15 16 10 8 18"/></svg>`
const ICON_COPY_URL = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`

const CONV_FORMATS = ['png', 'jpeg', 'webp'] as const
type ConvFormat = typeof CONV_FORMATS[number]

// Common target widths shown in size dropdown (filtered to ≤ naturalWidth)
const SIZE_PRESETS = [240, 480, 720, 1080, 1440, 2160]

const SEP = '|' // size cache key separator

const CARD_CSS = `
#${CARD_ID} {
  position: fixed;
  z-index: 2147483644;
  display: flex;
  align-items: stretch;
  width: max-content;
  height: 22px;
  background: rgba(14, 14, 17, 0.90);
  backdrop-filter: blur(20px) saturate(1.8);
  -webkit-backdrop-filter: blur(20px) saturate(1.8);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 0 0 4px 4px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 8px;
  letter-spacing: 0.05em;
  opacity: 0;
  pointer-events: none;
  user-select: none;
  transition: opacity 0.10s;
  overflow: visible;
}
#${CARD_ID}.yig-visible { opacity: 1; pointer-events: auto; }

/* Download button */
#${CARD_ID} .yig-dl {
  display: flex; align-items: center; gap: 6px;
  background: none; border: none;
  color: rgba(168, 85, 247, 0.85);
  cursor: pointer;
  padding: 0 8px 0 10px;
  font-family: inherit; font-size: inherit; letter-spacing: inherit;
  white-space: nowrap;
  transition: color 0.1s, background 0.1s;
}
#${CARD_ID} .yig-dl:hover { color: rgba(168, 85, 247, 1); background: rgba(168, 85, 247, 0.06); }
#${CARD_ID} .yig-dl.yig-flash { color: #7fff7f; }

/* Icon-only buttons (copy image, copy URL) */
#${CARD_ID} .yig-icon-btn {
  display: flex; align-items: center; justify-content: center;
  background: none; border: none;
  border-right: 1px solid rgba(255, 255, 255, 0.07);
  color: rgba(255, 255, 255, 0.30);
  cursor: pointer;
  width: 24px;
  padding: 0;
  transition: color 0.1s, background 0.1s;
}
#${CARD_ID} .yig-icon-btn:hover { color: rgba(168, 85, 247, 0.85); background: rgba(168, 85, 247, 0.06); }
#${CARD_ID} .yig-icon-btn.yig-flash { color: #7fff7f; }

/* Picker buttons (format + size) — show current value */
#${CARD_ID} .yig-picker {
  display: flex; align-items: center; gap: 3px;
  background: none; border: none;
  border-left: 1px solid rgba(255, 255, 255, 0.07);
  color: rgba(255, 255, 255, 0.30);
  cursor: pointer;
  padding: 0 7px;
  font-family: inherit; font-size: inherit; letter-spacing: inherit;
  white-space: nowrap;
  transition: color 0.1s, background 0.1s;
}
#${CARD_ID} .yig-picker:hover,
#${CARD_ID} .yig-picker.yig-open {
  color: rgba(168, 85, 247, 0.85);
  background: rgba(168, 85, 247, 0.06);
}
#${CARD_ID} .yig-picker-arrow { font-size: 6px; opacity: 0.6; }

/* Dropdowns */
#${CARD_ID} .yig-dropdown {
  display: none;
  position: absolute;
  top: calc(100% + 3px);
  min-width: 100%;
  background: rgba(14, 14, 17, 0.96);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 4px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  z-index: 1;
}
#${CARD_ID} .yig-dropdown.yig-open { display: block; }
#${CARD_ID} .yig-fmt-dropdown { left: 0; }
#${CARD_ID} .yig-size-dropdown { right: 0; }

/* Rows inside dropdowns */
#${CARD_ID} .yig-row {
  display: flex; align-items: center;
  width: 100%; background: none; border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  color: rgba(200, 200, 200, 0.65);
  font-family: inherit; font-size: inherit; letter-spacing: inherit;
  padding: 5px 10px;
  cursor: pointer; text-align: left;
  transition: background 0.08s, color 0.08s;
  white-space: nowrap;
}
#${CARD_ID} .yig-row:last-child { border-bottom: none; }
#${CARD_ID} .yig-row:hover { background: rgba(168, 85, 247, 0.08); color: rgba(168, 85, 247, 0.9); }
#${CARD_ID} .yig-row.yig-active { color: rgba(168, 85, 247, 0.85); }

/* "original" tag */
#${CARD_ID} .yig-orig-tag {
  font-size: 6px; letter-spacing: 0.10em;
  color: rgba(168, 85, 247, 0.55);
  border: 1px solid rgba(168, 85, 247, 0.25);
  border-radius: 2px; padding: 1px 3px; margin-left: 6px;
  text-transform: uppercase;
}

/* Right-aligned dim/size in rows */
#${CARD_ID} .yig-meta-r {
  margin-left: auto; padding-left: 14px;
  color: rgba(255, 255, 255, 0.20); font-size: 7px;
}

/* Custom size row */
#${CARD_ID} .yig-row-custom { cursor: default; }
#${CARD_ID} .yig-row-custom:hover { background: rgba(168, 85, 247, 0.04); color: rgba(200,200,200,0.55); }
#${CARD_ID} .yig-custom-label { color: rgba(255,255,255,0.22); }
#${CARD_ID} .yig-custom-dims { display: flex; align-items: center; gap: 4px; }
#${CARD_ID} .yig-custom-sep { color: rgba(255,255,255,0.18); }
#${CARD_ID} .yig-custom-h { color: rgba(255,255,255,0.30); min-width: 24px; }
#${CARD_ID} .yig-custom-w {
  width: 38px; background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.12); border-radius: 2px;
  color: rgba(200,200,200,0.75); font-family: inherit; font-size: inherit;
  padding: 1px 3px; text-align: right;
  -moz-appearance: textfield;
}
#${CARD_ID} .yig-custom-w::-webkit-outer-spin-button,
#${CARD_ID} .yig-custom-w::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
#${CARD_ID} .yig-custom-w:focus { outline: 1px solid rgba(168,85,247,0.4); border-color: rgba(168,85,247,0.4); }
`

export class ImageEnhancer {
  private card:         HTMLDivElement
  private dlBtn:        HTMLButtonElement
  private copyImgBtn:   HTMLButtonElement
  private copyUrlBtn:   HTMLButtonElement
  private fmtBtn:       HTMLButtonElement
  private sizeBtn:      HTMLButtonElement
  private fmtDropdown:  HTMLDivElement
  private sizeDropdown: HTMLDivElement

  private currentImg:   HTMLImageElement | null = null
  private currentFmt:   ConvFormat | 'original' = 'original'
  private currentScale  = 1.0          // 1.0 = 100%, 0.5 = 50%, etc.
  private fmtOpen       = false
  private sizeOpen      = false
  private pinned        = false         // true after any click inside card — only outside click can hide
  private showTimer:    ReturnType<typeof setTimeout> | null = null
  private hideTimer:    ReturnType<typeof setTimeout> | null = null
  private previewCanvas: HTMLCanvasElement | null = null

  // flat key: `${src}|${scale}|${fmt}` → human-readable size string
  private sizeCache = new Map<string, string>()

  constructor() {
    this.injectStyle()
    const els         = this.createCard()
    this.card         = els.card
    this.dlBtn        = els.dlBtn
    this.copyImgBtn   = els.copyImgBtn
    this.copyUrlBtn   = els.copyUrlBtn
    this.fmtBtn       = els.fmtBtn
    this.sizeBtn      = els.sizeBtn
    this.fmtDropdown  = els.fmtDropdown
    this.sizeDropdown = els.sizeDropdown

    document.addEventListener('mouseover', this.onMouseOver, { capture: true })
    window.addEventListener('scroll', this.onScroll, { passive: true, capture: true })
    document.addEventListener('click', this.onDocClick)
  }

  destroy(): void {
    document.removeEventListener('mouseover', this.onMouseOver, { capture: true })
    window.removeEventListener('scroll', this.onScroll, { capture: true } as EventListenerOptions)
    document.removeEventListener('click', this.onDocClick)
    if (this.showTimer) clearTimeout(this.showTimer)
    if (this.hideTimer) clearTimeout(this.hideTimer)
    this.removePreview()
    this.card.remove()
  }

  // ── setup ─────────────────────────────────────────────────────────────────────

  private injectStyle(): void {
    if (!document.getElementById(STYLE_ID)) {
      const s = document.createElement('style')
      s.id = STYLE_ID; s.textContent = CARD_CSS
      document.head.appendChild(s)
    }
    if (!document.getElementById(IMG_STYLE_ID)) {
      const si = document.createElement('style')
      si.id = IMG_STYLE_ID
      si.textContent = `
        .${IMG_CLS} {
          transform-origin: center center !important;
          box-shadow: 0 8px 24px rgba(0,0,0,0.28) !important;
          transition: transform 0.24s cubic-bezier(0.34,1.56,0.64,1),
                      box-shadow 0.24s ease !important;
          position: relative !important; z-index: 1 !important;
        }
        .yig-img-flash {
          outline: 2px solid #7fff7f !important;
          outline-offset: 2px !important;
          transition: outline-color 0.6s ease !important;
        }
        .yig-img-flash-out {
          outline-color: transparent !important;
        }
      `
      document.head.appendChild(si)
    }
  }

  private createCard() {
    const card = document.createElement('div')
    card.id = CARD_ID

    // Copy image to clipboard
    const copyImgBtn = document.createElement('button')
    copyImgBtn.className = 'yig-icon-btn'
    copyImgBtn.title     = 'Copy image'
    copyImgBtn.innerHTML = ICON_COPY_IMG

    // Copy image URL
    const copyUrlBtn = document.createElement('button')
    copyUrlBtn.className = 'yig-icon-btn'
    copyUrlBtn.title     = 'Copy URL'
    copyUrlBtn.innerHTML = ICON_COPY_URL

    const dlBtn = document.createElement('button')
    dlBtn.className = 'yig-dl'

    // Format picker — shows current format, opens fmt dropdown
    const fmtBtn = document.createElement('button')
    fmtBtn.className = 'yig-picker'
    fmtBtn.title = 'Choose format'

    // Size picker — shows current scale, opens size dropdown
    const sizeBtn = document.createElement('button')
    sizeBtn.className = 'yig-picker'
    sizeBtn.title = 'Choose size'

    const fmtDropdown  = document.createElement('div')
    fmtDropdown.className  = 'yig-dropdown yig-fmt-dropdown'

    const sizeDropdown = document.createElement('div')
    sizeDropdown.className = 'yig-dropdown yig-size-dropdown'

    // Wrap pickers so each can anchor its own dropdown
    const fmtWrap  = document.createElement('div')
    fmtWrap.style.cssText  = 'position:relative;display:flex;'
    fmtWrap.append(fmtBtn, fmtDropdown)

    const sizeWrap = document.createElement('div')
    sizeWrap.style.cssText = 'position:relative;display:flex;'
    sizeWrap.append(sizeBtn, sizeDropdown)

    card.append(copyImgBtn, copyUrlBtn, dlBtn, fmtWrap, sizeWrap)
    document.body.appendChild(card)

    copyImgBtn.addEventListener('click', (e) => { e.stopPropagation(); this.onCopyImage() })
    copyUrlBtn.addEventListener('click', (e) => { e.stopPropagation(); this.onCopyUrl() })
    dlBtn.addEventListener('click',   this.onDownload)
    fmtBtn.addEventListener('click',  (e) => { e.stopPropagation(); this.toggleFmt() })
    sizeBtn.addEventListener('click', (e) => { e.stopPropagation(); this.toggleSize() })
    card.addEventListener('mouseenter', this.onCardEnter)
    card.addEventListener('mouseleave', this.onCardLeave)

    return { card, dlBtn, copyImgBtn, copyUrlBtn, fmtBtn, sizeBtn, fmtDropdown, sizeDropdown }
  }

  // ── detection ─────────────────────────────────────────────────────────────────

  private isBigImage(el: Element): el is HTMLImageElement {
    if (!(el instanceof HTMLImageElement)) return false
    if (el.dataset.yggNoExpand) return false  // adapter-suppressed
    const src = el.src
    if (!src || src === window.location.href) return false
    if (src.startsWith('data:image/svg') || /\.svg(\?|#|$)/i.test(src)) return false
    const rect = el.getBoundingClientRect()
    if (rect.width < MIN_W || rect.height < MIN_H) return false
    if (el.naturalWidth > 0 && (el.naturalWidth < MIN_W || el.naturalHeight < MIN_H)) return false
    return true
  }

  // ── events ────────────────────────────────────────────────────────────────────

  private onMouseOver = (e: MouseEvent): void => {
    const target = e.target as Element
    if (target.closest(`#${CARD_ID}`)) return
    if (target.closest('#yggdrasil-bifrost-host')) return
    const img = target instanceof HTMLImageElement ? target : target.closest('img') as HTMLImageElement | null
    if (!img || !this.isBigImage(img)) return
    e.stopPropagation()
    if (img === this.currentImg) return
    this.clearHideTimer()
    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    this.hide()
    this.currentImg = img
    img.addEventListener('mouseleave', this.onImgLeave, { once: true })
    this.showTimer = setTimeout(() => {
      this.showTimer = null
      if (this.currentImg === img) this.show(img)
    }, 220)
  }

  private onImgLeave  = (): void => { /* no-op: only outside click or scroll hides the card */ }
  private onCardEnter = (): void  => { this.clearHideTimer() }
  private onCardLeave = (): void  => { /* no-op */ }
  private onScroll    = (): void  => { if (this.card.classList.contains('yig-visible')) this.hide() }
  private onDocClick  = (e: MouseEvent): void => {
    if ((e.target as Element).closest(`#${CARD_ID}`)) {
      this.pinned = true  // click inside → pin
    } else {
      this.pinned = false // click outside → unpin + hide
      this.closeAll()
      this.hide()
    }
  }

  private clearHideTimer(): void {
    if (this.hideTimer) { clearTimeout(this.hideTimer); this.hideTimer = null }
  }

  // ── show / hide ───────────────────────────────────────────────────────────────

  private show(img: HTMLImageElement): void {
    const rect    = img.getBoundingClientRect()
    // Exact 5px extra on each side regardless of image dimensions
    const scaleX  = (rect.width  + 10) / rect.width
    const scaleY  = (rect.height + 10) / rect.height
    this.currentFmt   = 'original'
    this.currentScale = 1.0
    this.dlBtn.innerHTML = `${ICON_DL} ${this.getFilename(img.src)}`
    this.refreshPickerLabels()
    // Card follows scaled bottom: center origin → bottom grows +5px
    this.card.style.left = `${rect.left - 5}px`
    this.card.style.top  = `${rect.bottom + 5 - 1}px`
    this.card.classList.add('yig-visible')
    // Apply computed scale (class provides transition + origin, inline provides value)
    img.style.transform = `scaleX(${scaleX.toFixed(5)}) scaleY(${scaleY.toFixed(5)})`
    img.classList.add(IMG_CLS)
  }

  private hide(): void {
    if (this.showTimer) { clearTimeout(this.showTimer); this.showTimer = null }
    const img = this.currentImg
    if (img) {
      img.classList.remove(IMG_CLS)
      img.style.transform = ''
    }
    this.removePreview()
    this.card.classList.remove('yig-visible')
    this.closeAll()
    this.pinned     = false
    this.currentImg = null
    this.dlBtn.classList.remove('yig-flash')
  }

  // ── picker labels ─────────────────────────────────────────────────────────────

  private refreshPickerLabels(): void {
    const fmtLabel  = this.currentFmt === 'original'
      ? this.detectFormat(this.currentImg?.src ?? '')
      : this.currentFmt
    this.fmtBtn.innerHTML  = `${fmtLabel} <span class="yig-picker-arrow">▾</span>`
    const img = this.currentImg
    const w   = img ? Math.round(img.naturalWidth  * this.currentScale) : 0
    const h   = img ? Math.round(img.naturalHeight * this.currentScale) : 0
    const sizeLabel = (w && h) ? `${w}×${h}` : '—'
    this.sizeBtn.innerHTML = `${sizeLabel} <span class="yig-picker-arrow">▾</span>`
  }

  // ── format dropdown ───────────────────────────────────────────────────────────

  private toggleFmt(): void {
    if (this.fmtOpen) { this.closeFmt(); return }
    this.closeSize()
    this.fmtOpen = true
    this.fmtBtn.classList.add('yig-open')
    this.fmtDropdown.classList.add('yig-open')
    const img = this.currentImg
    if (img) { this.renderFmtDropdown(img); this.loadFmtSizes(img) }
  }

  private closeFmt(): void {
    this.fmtOpen = false
    this.fmtBtn.classList.remove('yig-open')
    this.fmtDropdown.classList.remove('yig-open')
  }

  private renderFmtDropdown(img: HTMLImageElement): void {
    const origFmt = this.detectFormat(img.src)
    this.fmtDropdown.innerHTML = ''
    for (const fmt of this.buildFormatList(origFmt)) {
      const isOrig = fmt === origFmt
      const cached = this.sizeCache.get(`${img.src}${SEP}${this.currentScale}${SEP}${fmt}`)
      const size   = cached ?? '…'
      const active = fmt === this.currentFmt || (this.currentFmt === 'original' && isOrig)
      const btn    = document.createElement('button')
      btn.className   = `yig-row${active ? ' yig-active' : ''}`
      btn.dataset.fmt = fmt
      btn.innerHTML   = `
        <span>${fmt}</span>
        ${isOrig ? `<span class="yig-orig-tag">original</span>` : ''}
        <span class="yig-meta-r yig-fmt-size">${size}</span>
      `
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.selectFmt(fmt as ConvFormat | 'original', img) })
      this.fmtDropdown.appendChild(btn)
    }
  }

  private selectFmt(fmt: ConvFormat | 'original', _img: HTMLImageElement): void {
    this.currentFmt = fmt
    this.closeFmt()
    this.refreshPickerLabels()
  }

  private buildFormatList(origFmt: string): string[] {
    const base = [...CONV_FORMATS] as string[]
    if (!base.includes(origFmt)) return [origFmt, ...base]
    return [origFmt, ...base.filter(f => f !== origFmt)]
  }

  // ── size dropdown ─────────────────────────────────────────────────────────────

  private toggleSize(): void {
    if (this.sizeOpen) { this.closeSize(); return }
    this.closeFmt()
    this.sizeOpen = true
    this.sizeBtn.classList.add('yig-open')
    this.sizeDropdown.classList.add('yig-open')
    this.renderSizeDropdown()
  }

  private closeSize(): void {
    this.sizeOpen = false
    this.sizeBtn.classList.remove('yig-open')
    this.sizeDropdown.classList.remove('yig-open')
  }

  private renderSizeDropdown(): void {
    const img = this.currentImg
    const nw  = img?.naturalWidth  ?? 0
    const nh  = img?.naturalHeight ?? 0
    this.sizeDropdown.innerHTML = ''

    // Original resolution first
    const origScale  = 1.0
    const origActive = Math.abs(origScale - this.currentScale) < 0.001
    const origBtn    = document.createElement('button')
    origBtn.className = `yig-row${origActive ? ' yig-active' : ''}`
    origBtn.innerHTML = `
      <span>${nw && nh ? `${nw}×${nh}` : 'original'}</span>
      <span class="yig-orig-tag">original</span>
    `
    origBtn.addEventListener('click', (e) => { e.stopPropagation(); this.selectScale(1.0) })
    this.sizeDropdown.appendChild(origBtn)

    // Presets smaller than the image
    for (const targetW of SIZE_PRESETS) {
      if (targetW >= nw) continue // skip if not actually smaller
      const scale  = targetW / nw
      const targetH = Math.round(nh * scale)
      const active  = Math.abs(scale - this.currentScale) < 0.001
      const btn     = document.createElement('button')
      btn.className = `yig-row${active ? ' yig-active' : ''}`
      btn.innerHTML = `<span>${targetW}×${targetH}</span>`
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.selectScale(scale) })
      this.sizeDropdown.appendChild(btn)
    }

    // Custom size row
    const curW = Math.round(nw * this.currentScale)
    const curH = Math.round(nh * this.currentScale)
    const customRow = document.createElement('div')
    customRow.className = 'yig-row yig-row-custom'
    customRow.innerHTML = `
      <span class="yig-custom-label">custom</span>
      <span class="yig-meta-r yig-custom-dims">
        <input class="yig-custom-w" type="number" min="1" max="${nw || 9999}" value="${curW || ''}" placeholder="w" />
        <span class="yig-custom-sep">×</span>
        <span class="yig-custom-h">${curH || ''}</span>
      </span>
    `
    const wInput = customRow.querySelector('.yig-custom-w') as HTMLInputElement
    const hSpan  = customRow.querySelector('.yig-custom-h') as HTMLSpanElement
    wInput.addEventListener('click',    e => e.stopPropagation())
    wInput.addEventListener('keydown',  e => e.stopPropagation())
    wInput.addEventListener('input', () => {
      if (!img) return
      const w = parseInt(wInput.value)
      if (!w || w <= 0) return
      const newScale = w / nw
      hSpan.textContent = String(Math.round(nh * newScale))
      this.currentScale = newScale
      this.refreshPickerLabels()
      this.updatePreview(img)
    })
    this.sizeDropdown.appendChild(customRow)
  }

  private selectScale(scale: number): void {
    this.currentScale = scale
    this.closeSize()
    this.refreshPickerLabels()
    const img = this.currentImg
    if (img) this.updatePreview(img)
  }

  private closeAll(): void { this.closeFmt(); this.closeSize() }

  // ── live resolution preview ───────────────────────────────────────────────────

  private updatePreview(img: HTMLImageElement): void {
    if (this.currentScale >= 1.0) { this.removePreview(); return }
    const rect  = img.getBoundingClientRect()
    const nw    = img.naturalWidth
    const nh    = img.naturalHeight
    const scale = this.currentScale
    if (!this.previewCanvas) {
      this.previewCanvas = document.createElement('canvas')
      this.previewCanvas.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483643;image-rendering:pixelated;image-rendering:crisp-edges;'
      document.body.appendChild(this.previewCanvas)
    }
    const c     = this.previewCanvas
    const pw    = Math.max(1, Math.round(nw * scale))
    const ph    = Math.max(1, Math.round(nh * scale))
    c.width     = pw
    c.height    = ph
    c.style.left   = `${rect.left}px`
    c.style.top    = `${rect.top}px`
    c.style.width  = `${rect.width}px`
    c.style.height = `${rect.height}px`
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, pw, ph)
    const drawSrc = (src: string) => {
      const tmp = new Image(); tmp.crossOrigin = 'anonymous'
      tmp.onload  = () => ctx.drawImage(tmp, 0, 0, pw, ph)
      tmp.onerror = () => {
        // CORS taint — fetch via background
        chrome.runtime.sendMessage({ type: 'FETCH_IMAGE_BYTES', url: img.src })
          .then((resp: { ok: false } | { ok: true; base64: string; mime: string }) => {
            if (!resp.ok) return
            const binary = atob(resp.base64)
            const bytes  = new Uint8Array(binary.length)
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
            const blobUrl = URL.createObjectURL(new Blob([bytes], { type: resp.mime }))
            const tmp2    = new Image()
            tmp2.onload   = () => { ctx.drawImage(tmp2, 0, 0, pw, ph); URL.revokeObjectURL(blobUrl) }
            tmp2.src      = blobUrl
          }).catch(() => {/* ignore */})
      }
      tmp.src = src
    }
    drawSrc(img.src)
  }

  private removePreview(): void {
    if (this.previewCanvas) { this.previewCanvas.remove(); this.previewCanvas = null }
  }

  // ── copy actions ──────────────────────────────────────────────────────────────

  private onCopyUrl(): void {
    const src = this.currentImg?.src
    if (!src) return
    navigator.clipboard.writeText(src).then(() => {
      this.flashBtn(this.copyUrlBtn)
    }).catch(() => {/* ignore */})
  }

  private async onCopyImage(): Promise<void> {
    const img = this.currentImg
    if (!img) return
    const blob = await this.toBlob(img, 'image/png', 1.0)
    if (!blob) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      this.flashBtn(this.copyImgBtn)
      this.flashDomImage(img)
    } catch {/* ignore */}
  }

  private flashBtn(btn: HTMLButtonElement): void {
    btn.classList.add('yig-flash')
    setTimeout(() => btn.classList.remove('yig-flash'), 900)
  }

  private flashDomImage(img: HTMLImageElement): void {
    img.classList.remove('yig-img-flash', 'yig-img-flash-out')
    void img.offsetWidth // reflow to restart transition
    img.classList.add('yig-img-flash')
    setTimeout(() => img.classList.add('yig-img-flash-out'), 80)
    setTimeout(() => img.classList.remove('yig-img-flash', 'yig-img-flash-out'), 700)
  }

  // ── download ──────────────────────────────────────────────────────────────────

  private onDownload = (): void => {
    const img = this.currentImg
    if (img) this.triggerDownload(img)
  }

  private async triggerDownload(img: HTMLImageElement): Promise<void> {
    const origFmt  = this.detectFormat(img.src)
    const realFmt  = this.currentFmt === 'original' ? origFmt : this.currentFmt
    const filename = this.buildFilename(img.src, realFmt, origFmt)

    const isOrigFmt   = realFmt === origFmt
    const isFullScale = this.currentScale === 1.0

    if (isOrigFmt && isFullScale) {
      this.download(img.src, filename)
      this.flash(); return
    }

    const mimeType = realFmt === 'jpeg' ? 'image/jpeg' : `image/${realFmt}`
    const blob     = await this.toBlob(img, mimeType, this.currentScale)
    if (blob) {
      const url = URL.createObjectURL(blob)
      this.download(url, filename)
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } else {
      this.download(img.src, this.buildFilename(img.src, origFmt, origFmt))
    }
    this.flash()
  }

  private flash(): void { this.flashBtn(this.dlBtn) }

  // ── sizes loader (format dropdown) ────────────────────────────────────────────

  private async loadFmtSizes(img: HTMLImageElement): Promise<void> {
    const src      = img.src
    const scale    = this.currentScale
    const origFmt  = this.detectFormat(src)

    // Original file size (doesn't change with scale — it's the raw file)
    const origKey = `${src}${SEP}${scale}${SEP}${origFmt}`
    if (!this.sizeCache.has(origKey)) {
      this.fetchWeight(src).then(s => {
        this.sizeCache.set(origKey, s)
        this.patchFmtSize(origFmt, s)
      })
    } else {
      this.patchFmtSize(origFmt, this.sizeCache.get(origKey)!)
    }

    // Converted sizes at current scale
    for (const fmt of CONV_FORMATS) {
      if (fmt === origFmt) continue
      const key = `${src}${SEP}${scale}${SEP}${fmt}`
      if (this.sizeCache.has(key)) {
        this.patchFmtSize(fmt, this.sizeCache.get(key)!); continue
      }
      const mime = fmt === 'jpeg' ? 'image/jpeg' : `image/${fmt}`
      this.toBlob(img, mime, scale).then(blob => {
        const s = blob ? this.formatBytes(blob.size) : '—'
        this.sizeCache.set(key, s)
        this.patchFmtSize(fmt, s)
      })
    }
  }

  private patchFmtSize(fmt: string, size: string): void {
    const el = this.fmtDropdown.querySelector(`[data-fmt="${fmt}"] .yig-fmt-size`) as HTMLElement | null
    if (el) el.textContent = size
  }

  // ── conversion ────────────────────────────────────────────────────────────────

  private async toBlob(img: HTMLImageElement, mimeType: string, scale = 1): Promise<Blob | null> {
    const direct = await this.canvasToBlob(img.src, mimeType, scale)
    if (direct) return direct
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'FETCH_IMAGE_BYTES', url: img.src }) as
        { ok: false } | { ok: true; base64: string; mime: string }
      if (!resp.ok) return null
      const binary = atob(resp.base64)
      const bytes  = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
      const blobUrl = URL.createObjectURL(new Blob([bytes], { type: resp.mime }))
      const result  = await this.canvasToBlob(blobUrl, mimeType, scale)
      URL.revokeObjectURL(blobUrl)
      return result
    } catch { return null }
  }

  private canvasToBlob(src: string, mimeType: string, scale = 1): Promise<Blob | null> {
    return new Promise(resolve => {
      const tmp = new Image(); tmp.crossOrigin = 'anonymous'
      tmp.onload = () => {
        try {
          const c = document.createElement('canvas')
          c.width  = Math.round(tmp.naturalWidth  * scale)
          c.height = Math.round(tmp.naturalHeight * scale)
          c.getContext('2d')!.drawImage(tmp, 0, 0, c.width, c.height)
          c.toBlob(b => resolve(b), mimeType, 0.92)
        } catch { resolve(null) }
      }
      tmp.onerror = () => resolve(null)
      tmp.src = src
    })
  }

  // ── helpers ───────────────────────────────────────────────────────────────────

  private detectFormat(src: string): string {
    const m = src.match(/\.(\w{2,5})(?:[?#]|$)/i)
    if (m) {
      const ext = m[1].toLowerCase()
      if (['jpg','jpeg','png','webp','gif','avif','bmp','tiff'].includes(ext))
        return ext === 'jpg' ? 'jpeg' : ext
    }
    return 'jpeg'
  }

  private getFilename(src: string, maxLen = 20): string {
    try {
      const name = new URL(src).pathname.split('/').pop() ?? 'image'
      if (name.length <= maxLen) return name
      const dot  = name.lastIndexOf('.')
      const ext  = dot > 0 ? name.slice(dot) : ''
      const keep = maxLen - ext.length - 1
      return name.slice(0, keep) + '…' + ext
    } catch { return 'image' }
  }

  private buildFilename(src: string, targetFmt: string, origFmt: string): string {
    try {
      const name  = new URL(src).pathname.split('/').pop() ?? 'image'
      if (targetFmt === origFmt && this.currentScale === 1) return name
      const ext   = targetFmt === 'jpeg' ? 'jpg' : targetFmt
      const scale = this.currentScale < 1 ? `@${Math.round(this.currentScale * 100)}` : ''
      return `${name.replace(/\.\w+$/, '')}${scale}.${ext}`
    } catch { return 'image' }
  }

  private async fetchWeight(src: string): Promise<string> {
    try {
      const resp = await fetch(src, { method: 'HEAD' })
      const len  = resp.headers.get('content-length')
      if (len) return this.formatBytes(parseInt(len))
    } catch { /* CORS */ }
    return '—'
  }

  private formatBytes(b: number): string {
    if (b < 1024)        return `${b}b`
    if (b < 1024 * 1024) return `${Math.round(b / 1024)}kb`
    return `${(b / (1024 * 1024)).toFixed(1)}mb`
  }

  private download(href: string, filename: string): void {
    const a = document.createElement('a')
    a.href = href; a.download = filename; a.style.display = 'none'
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
  }
}
