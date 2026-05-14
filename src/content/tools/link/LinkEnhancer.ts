import { YGG_LINK_ENRICHMENT_EVENT, type LinkEnrichmentDetail } from '../../adapters/_types'
import { ManaBar } from '../shared/ManaBar'
import { pointInRect } from '../shared/positioning'
import { STYLE_ID, STYLES, MANA_MS, OPEN_MODE_LABELS, type OpenMode } from './link.css'
import { createLinkCard, updateCardContent } from './LinkCard'
import { createWikiCard } from './WikiCard'
import { createOpenMenu } from './OpenMenu'
import { createQrPanel } from './QRPanel'
import { positionMainCard, positionWikiCard, positionQrPanel } from './linkPositioning'

export class LinkEnhancer {
  private card:          HTMLDivElement
  private iframe:        HTMLIFrameElement
  private wikiCard:      HTMLDivElement
  private manaBar:       ManaBar
  private openMenu:      HTMLDivElement
  private qrPanel:       HTMLDivElement
  private currentAnchor: HTMLAnchorElement | null = null
  private snoozed = new Map<string, number>()

  private lastOpenMode:       OpenMode = 'tab'
  private openHoverTimer:     ReturnType<typeof setTimeout> | null = null
  private openMenuLeaveTimer: ReturnType<typeof setTimeout> | null = null
  private qrVisible = false

  private mana        = 0
  private manaDir     = 0
  private manaRaf:    number | null = null
  private manaLastTs: number        = 0
  private drainTimer: ReturnType<typeof setTimeout> | null = null

  private pendingEnrichment: LinkEnrichmentDetail | null = null
  private anchorRect:        DOMRect | null = null
  private cardObserver:      ResizeObserver

  constructor() {
    this.injectStyles()
    const { card, iframe } = createLinkCard({
      onClose:        this.onClose,
      onCopy:         this.onCopy,
      onOpen:         this.onOpen,
      onOpenBtnEnter: this.onOpenBtnEnter,
      onOpenBtnLeave: this.onOpenBtnLeave,
      onQrToggle:     this.onQrToggle,
      onCardEnter:    this.onCardEnter,
      onCardLeave:    this.onCardLeave,
    })
    this.card     = card
    this.iframe   = iframe
    this.wikiCard = createWikiCard(this.onCardEnter, this.onCardLeave)
    this.manaBar  = new ManaBar({ gradientId: 'ylc-mana-grad' })
    this.manaBar.mount(document.body)
    this.openMenu = createOpenMenu(
      (mode) => { this.lastOpenMode = mode; this.updateOpenBtnTitle(); this.executeOpen(mode); this.hideOpenMenu() },
      () => { if (this.openMenuLeaveTimer) { clearTimeout(this.openMenuLeaveTimer); this.openMenuLeaveTimer = null } },
      () => { this.openMenuLeaveTimer = setTimeout(() => this.hideOpenMenu(), 200) },
    )
    this.qrPanel = createQrPanel()

    this.cardObserver = new ResizeObserver(() => {
      if (this.wikiCard.classList.contains('visible')) positionWikiCard(this.wikiCard, this.card, this.anchorRect)
      this.updateManaUI()
    })
    this.cardObserver.observe(this.card)

    document.addEventListener('mouseover', this.onMouseOver)
    document.addEventListener('click', this.onDocClick, { capture: true })
    document.addEventListener(YGG_LINK_ENRICHMENT_EVENT, this.onEnrichment)
    window.addEventListener('scroll', this.onScroll, { passive: true, capture: true })
  }

  private injectStyles(): void {
    if (document.getElementById(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = STYLES
    document.head.appendChild(style)
  }

  // ── Mouse events ─────────────────────────────────────────────────────────────

  private onMouseOver = (e: MouseEvent): void => {
    const anchor = (e.target as Element).closest('a[href]') as HTMLAnchorElement | null
    if (!anchor) return
    if (anchor.closest('#yggdrasil-bifrost-host')) return
    if (anchor.closest('#ygg-link-card')) return
    if (anchor.closest('#ygg-wiki-card')) return

    const expiry = this.snoozed.get(anchor.href)
    if (expiry && Date.now() < expiry) return

    if (anchor === this.currentAnchor) {
      this.cancelDrain()
      this.setManaDir(1)
      anchor.addEventListener('mouseleave', this.onAnchorLeave, { once: true })
      return
    }

    this.resetCardState()
    this.currentAnchor = anchor
    this.mana = 0
    this.updateManaUI()
    this.iframe.src = anchor.href
    this.setManaDir(1)
    anchor.addEventListener('mouseleave', this.onAnchorLeave, { once: true })
  }

  private onAnchorLeave = (e: MouseEvent): void => {
    const related = e.relatedTarget as Node | null
    if (related) {
      for (const el of this.floatingEls()) {
        if (el === related || el.contains(related)) return
      }
    }
    this.scheduleDrain()
  }

  private onCardEnter = (): void => {
    this.cancelDrain()
    this.setManaDir(1)
  }

  private onCardLeave = (e: MouseEvent): void => {
    const related = e.relatedTarget as Node | null
    if (related) {
      for (const el of this.floatingEls()) {
        if (el === related || el.contains(related)) return
      }
      if (this.currentAnchor && (this.currentAnchor === related || this.currentAnchor.contains(related))) return
    }
    if (!related) {
      const { clientX: x, clientY: y } = e
      for (const el of this.floatingEls()) {
        if (pointInRect(x, y, el.getBoundingClientRect())) return
      }
      if (this.currentAnchor && pointInRect(x, y, this.currentAnchor.getBoundingClientRect())) return
    }
    this.scheduleDrain()
  }

  private floatingEls(): HTMLElement[] {
    return [this.card, this.wikiCard, this.openMenu, this.qrPanel].filter(Boolean)
  }

  private onScroll = (): void => {
    if (this.card.classList.contains('visible')) this.hideCard()
  }

  private onEnrichment = (e: Event): void => {
    const detail = (e as CustomEvent<LinkEnrichmentDetail>).detail
    if (this.card.classList.contains('visible')) {
      this.showWikiCard(detail)
    } else {
      this.pendingEnrichment = detail
    }
  }

  // ── Open-mode submenu ─────────────────────────────────────────────────────────

  private onOpenBtnEnter = (): void => {
    if (this.openMenuLeaveTimer) { clearTimeout(this.openMenuLeaveTimer); this.openMenuLeaveTimer = null }
    this.openHoverTimer = setTimeout(() => {
      this.openHoverTimer = null
      this.showOpenMenu()
    }, 1000)
  }

  private onOpenBtnLeave = (): void => {
    if (this.openHoverTimer) { clearTimeout(this.openHoverTimer); this.openHoverTimer = null }
    this.openMenuLeaveTimer = setTimeout(() => this.hideOpenMenu(), 200)
  }

  private showOpenMenu(): void {
    const openBtn = this.card.querySelector('.ylc-open-btn') as HTMLElement | null
    if (!openBtn) return
    const rect = openBtn.getBoundingClientRect()
    this.openMenu.querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('ylc-mode-active', (btn as HTMLButtonElement).dataset.mode === this.lastOpenMode)
    })
    this.openMenu.style.left = `${rect.left}px`
    this.openMenu.style.top  = `${rect.bottom + 2}px`
    this.openMenu.classList.add('visible')
  }

  private hideOpenMenu(): void {
    this.openMenu.classList.remove('visible')
  }

  private updateOpenBtnTitle(): void {
    const openBtn = this.card.querySelector('.ylc-open-btn') as HTMLButtonElement | null
    if (openBtn) openBtn.title = `${OPEN_MODE_LABELS[this.lastOpenMode]} (hold for options)`
  }

  private executeOpen(mode: OpenMode): void {
    const anchor = this.currentAnchor
    if (!anchor) return
    const url = anchor.href
    if (mode === 'tab') {
      chrome.runtime.sendMessage({ type: 'OPEN_TAB', payload: { url } })
    } else if (mode === 'current') {
      window.location.href = url
    } else if (mode === 'window') {
      chrome.runtime.sendMessage({ type: 'OPEN_WINDOW', payload: { url } })
    }
  }

  // ── QR panel ──────────────────────────────────────────────────────────────────

  private onQrToggle = (): void => {
    if (this.qrVisible) { this.hideQr() } else { this.showQr() }
  }

  private showQr(): void {
    const anchor = this.currentAnchor
    if (!anchor) return
    try {
      const u        = new URL(anchor.href)
      const img      = this.qrPanel.querySelector('img')          as HTMLImageElement
      const urlLabel = this.qrPanel.querySelector('.ylc-qr-url')  as HTMLElement
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=128x128&data=${encodeURIComponent(anchor.href)}&format=svg&margin=2`
      urlLabel.textContent = u.hostname
    } catch { return }
    positionQrPanel(this.qrPanel, this.card.getBoundingClientRect())
    this.qrPanel.classList.add('visible')
    this.qrVisible = true
    this.card.querySelector('.ylc-qr-btn')?.classList.add('active')
  }

  private hideQr(): void {
    this.qrPanel.classList.remove('visible')
    this.qrVisible = false
    this.card.querySelector('.ylc-qr-btn')?.classList.remove('active')
  }

  // ── Card show/hide ────────────────────────────────────────────────────────────

  private showCard(anchor: HTMLAnchorElement): void {
    updateCardContent(this.card, this.iframe, anchor, this.lastOpenMode)
    this.anchorRect = anchor.getBoundingClientRect()
    positionMainCard(this.card, anchor)
    this.card.classList.add('visible')

    requestAnimationFrame(() => {
      if (this.pendingEnrichment) {
        this.showWikiCard(this.pendingEnrichment)
        this.pendingEnrichment = null
      }
    })
  }

  private showWikiCard(data: LinkEnrichmentDetail): void {
    if (!data.imageUrl && !data.text) return
    this.wikiCard.innerHTML = ''
    if (data.imageUrl) {
      const img = document.createElement('img')
      img.className = 'ywc-img'
      img.src = data.imageUrl
      img.alt = ''
      this.wikiCard.appendChild(img)
    }
    if (data.text) {
      const p = document.createElement('p')
      p.className = 'ywc-text'
      p.textContent = data.text
      this.wikiCard.appendChild(p)
    }
    positionWikiCard(this.wikiCard, this.card, this.anchorRect)
    this.wikiCard.classList.add('visible')
  }

  private hideCard(): void {
    this.resetCardState()
  }

  private resetCardState(): void {
    this.card.classList.remove('visible')
    this.wikiCard.classList.remove('visible')
    this.wikiCard.innerHTML = ''
    this.currentAnchor = null
    this.iframe.src = 'about:blank'
    this.card.classList.remove('ylc-iframe-only', 'ylc-yt-video')
    this.iframe.style.width  = ''
    this.iframe.style.height = ''
    this.iframe.style.zoom   = ''
    this.card.querySelectorAll('.ylc-icon-btn').forEach(b => b.classList.remove('flash', 'active'))
    this.pendingEnrichment = null
    this.anchorRect        = null
    this.stopMana()
    this.hideOpenMenu()
    this.hideQr()
    if (this.openHoverTimer)     { clearTimeout(this.openHoverTimer);     this.openHoverTimer     = null }
    if (this.openMenuLeaveTimer) { clearTimeout(this.openMenuLeaveTimer); this.openMenuLeaveTimer = null }
  }

  // ── Mana system ───────────────────────────────────────────────────────────────

  private setManaDir(dir: number): void {
    this.manaDir = dir
    if (this.manaRaf !== null) return
    this.manaLastTs = performance.now()
    this.manaRaf = requestAnimationFrame(this.manaTick)
  }

  private manaTick = (ts: number): void => {
    const dt = ts - this.manaLastTs
    this.manaLastTs = ts
    this.mana = Math.max(0, Math.min(1, this.mana + this.manaDir * (dt / MANA_MS)))
    this.updateManaUI()

    if (this.mana >= 1 && this.manaDir > 0) {
      this.manaDir = 0
      this.manaRaf = null
      if (this.currentAnchor && !this.card.classList.contains('visible')) {
        this.showCard(this.currentAnchor)
      }
      return
    }

    if (this.mana <= 0) {
      this.manaRaf = null
      this.hideCard()
      return
    }

    this.manaRaf = requestAnimationFrame(this.manaTick)
  }

  private updateManaUI(): void {
    const cardVisible = this.card.classList.contains('visible')
    if (cardVisible && this.mana > 0) {
      this.manaBar.update(this.card.getBoundingClientRect(), 3, 8)
      this.manaBar.setProgress(this.mana)
      this.manaBar.show('drop-shadow(0 0 6px rgba(168,85,247,0.6))')
    } else if (!cardVisible && this.currentAnchor && this.mana > 0) {
      this.manaBar.update(this.currentAnchor.getBoundingClientRect(), 4, 3)
      this.manaBar.setProgress(this.mana)
      this.manaBar.show()
    } else {
      this.manaBar.hide()
    }
  }

  private scheduleDrain(): void {
    if (this.drainTimer) return
    this.drainTimer = setTimeout(() => {
      this.drainTimer = null
      this.setManaDir(-1)
    }, 200)
  }

  private cancelDrain(): void {
    if (this.drainTimer) { clearTimeout(this.drainTimer); this.drainTimer = null }
  }

  private stopMana(): void {
    this.cancelDrain()
    if (this.manaRaf !== null) { cancelAnimationFrame(this.manaRaf); this.manaRaf = null }
    this.mana    = 0
    this.manaDir = 0
    this.manaBar.hide()
  }

  // ── Click outside ─────────────────────────────────────────────────────────────

  private onDocClick = (e: MouseEvent): void => {
    if (!this.card.classList.contains('visible')) return
    const target = e.target as Node
    if (this.card.contains(target)) return
    if (this.currentAnchor?.contains(target)) return
    for (const el of this.floatingEls()) {
      if (el.contains(target)) return
    }
    this.hideCard()
  }

  // ── Actions ───────────────────────────────────────────────────────────────────

  private onClose = (): void => {
    const href = this.currentAnchor?.href
    if (href) this.snoozed.set(href, Date.now() + 5 * 60 * 1000)
    this.hideCard()
  }

  private onCopy = async (): Promise<void> => {
    const anchor = this.currentAnchor
    if (!anchor) return
    const btn = this.card.querySelector('.ylc-copy-btn') as HTMLButtonElement
    try {
      await navigator.clipboard.writeText(anchor.href)
      btn.classList.add('flash')
      btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
      setTimeout(() => {
        btn.classList.remove('flash')
        btn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`
      }, 1500)
    } catch { /* clipboard denied */ }
  }

  private onOpen = (): void => {
    this.executeOpen(this.lastOpenMode)
  }

  destroy(): void {
    this.stopMana()
    this.cardObserver.disconnect()
    this.manaBar.unmount()
    document.removeEventListener('mouseover', this.onMouseOver)
    document.removeEventListener('click', this.onDocClick, { capture: true })
    document.removeEventListener(YGG_LINK_ENRICHMENT_EVENT, this.onEnrichment)
    window.removeEventListener('scroll', this.onScroll, { capture: true })
    this.card.remove()
    this.wikiCard.remove()
    this.openMenu.remove()
    this.qrPanel.remove()
  }
}
