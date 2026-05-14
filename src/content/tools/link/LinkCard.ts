import { CARD_W, COLLAPSED_H, EXPANDED_H, OPEN_MODE_LABELS, type OpenMode } from './link.css'

export interface LinkCardCallbacks {
  onClose(): void
  onCopy(): void
  onOpen(): void
  onOpenBtnEnter(): void
  onOpenBtnLeave(): void
  onQrToggle(): void
  onCardEnter(): void
  onCardLeave(e: MouseEvent): void
}

const DICE_FACES = [
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="5" cy="7" r="1.2"/></svg>`,
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="2" cy="3" r="1.2"/><circle cx="8" cy="11" r="1.2"/></svg>`,
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="2" cy="2" r="1.2"/><circle cx="5" cy="7" r="1.2"/><circle cx="8" cy="12" r="1.2"/></svg>`,
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="2" cy="3" r="1.2"/><circle cx="8" cy="3" r="1.2"/><circle cx="2" cy="11" r="1.2"/><circle cx="8" cy="11" r="1.2"/></svg>`,
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="2" cy="2" r="1.2"/><circle cx="8" cy="2" r="1.2"/><circle cx="5" cy="7" r="1.2"/><circle cx="2" cy="12" r="1.2"/><circle cx="8" cy="12" r="1.2"/></svg>`,
  `<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" draggable="false"><circle cx="2" cy="2" r="1.2"/><circle cx="8" cy="2" r="1.2"/><circle cx="2" cy="7" r="1.2"/><circle cx="8" cy="7" r="1.2"/><circle cx="2" cy="12" r="1.2"/><circle cx="8" cy="12" r="1.2"/></svg>`,
]
const ICON_DRAG = DICE_FACES[5]
const ICON_COPY = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`
const ICON_OPEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`
const ICON_QR   = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/></svg>`

export function createLinkCard(cb: LinkCardCallbacks): { card: HTMLDivElement; iframe: HTMLIFrameElement } {
  const card = document.createElement('div')
  card.id = 'ygg-link-card'

  // ── Actions row: [drag | close | copy | open | qr] ── favicon ─────────────
  const actions = document.createElement('div')
  actions.className = 'ylc-actions'

  const dragHandle = document.createElement('div')
  dragHandle.className = 'ylc-drag'
  dragHandle.innerHTML = ICON_DRAG
  dragHandle.title = 'Drag'

  const closeBtn = document.createElement('button')
  closeBtn.className = 'ylc-close ylc-icon-btn'
  closeBtn.textContent = '✕'
  closeBtn.title = 'Dismiss for 5 min'

  const copyBtn = document.createElement('button')
  copyBtn.className = 'ylc-icon-btn ylc-copy-btn'
  copyBtn.innerHTML = ICON_COPY
  copyBtn.title = 'Copy URL'

  const openBtn = document.createElement('button')
  openBtn.className = 'ylc-icon-btn ylc-open-btn'
  openBtn.innerHTML = ICON_OPEN
  openBtn.title = 'Open in new tab (hold for options)'

  const qrBtn = document.createElement('button')
  qrBtn.className = 'ylc-icon-btn ylc-qr-btn'
  qrBtn.innerHTML = ICON_QR
  qrBtn.title = 'Show QR code'

  actions.append(dragHandle, closeBtn, copyBtn, openBtn, qrBtn)

  const faviconWrap = document.createElement('div')
  faviconWrap.className = 'ylc-favicon'
  const faviconImg = document.createElement('img')
  faviconImg.alt = ''
  faviconWrap.appendChild(faviconImg)
  actions.appendChild(faviconWrap)

  card.appendChild(actions)

  // ── Content: link clone + url ─────────────────────────────────────────────
  const content = document.createElement('div')
  content.className = 'ylc-content'

  const cloneWrap = document.createElement('div')
  cloneWrap.className = 'ylc-clone-wrap'

  const urlEl = document.createElement('div')
  urlEl.className = 'ylc-url'

  content.append(cloneWrap, urlEl)
  card.appendChild(content)

  // ── iframe preview ─────────────────────────────────────────────────────────
  const previewSection = document.createElement('div')
  previewSection.className = 'ylc-preview-section'
  const iframe = document.createElement('iframe')
  iframe.className = 'ylc-iframe'
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups')
  previewSection.appendChild(iframe)
  card.appendChild(previewSection)

  previewSection.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true })
  previewSection.addEventListener('mouseenter', () => {
    const top       = previewSection.getBoundingClientRect().top
    const available = window.innerHeight - top - 16
    previewSection.style.height = `${Math.max(EXPANDED_H, available)}px`
  })
  previewSection.addEventListener('mouseleave', () => {
    previewSection.style.height = ''
  })

  closeBtn.addEventListener('click', cb.onClose)
  copyBtn.addEventListener('click',  cb.onCopy)
  openBtn.addEventListener('click',  cb.onOpen)
  openBtn.addEventListener('mouseenter', cb.onOpenBtnEnter)
  openBtn.addEventListener('mouseleave', cb.onOpenBtnLeave)
  qrBtn.addEventListener('click', cb.onQrToggle)
  card.addEventListener('mouseenter', cb.onCardEnter)
  card.addEventListener('mouseleave', cb.onCardLeave)

  // ── Drag + dice roll ──────────────────────────────────────────────────────
  let wasDragged = false
  dragHandle.addEventListener('mousedown', (e: MouseEvent) => {
    e.preventDefault()
    wasDragged = false
    const startX = e.clientX - card.getBoundingClientRect().left
    const startY = e.clientY - card.getBoundingClientRect().top
    card.style.transition = 'none'
    const onMove = (ev: MouseEvent) => {
      wasDragged = true
      card.style.left = `${ev.clientX - startX}px`
      card.style.top  = `${ev.clientY - startY}px`
    }
    const onUp = () => {
      card.style.transition = ''
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  })
  dragHandle.addEventListener('click', () => {
    if (wasDragged) return
    if (dragHandle.classList.contains('rolling')) return
    dragHandle.classList.add('rolling')
    const ROLL_MS = 650
    const faceOrder = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0]
    faceOrder.forEach((face, i) => {
      setTimeout(() => { dragHandle.innerHTML = DICE_FACES[face] }, (ROLL_MS / faceOrder.length) * i)
    })
    setTimeout(() => {
      const landed = Math.floor(Math.random() * 5)
      dragHandle.innerHTML = DICE_FACES[landed]
      dragHandle.classList.remove('rolling')
    }, ROLL_MS)
  })

  document.body.appendChild(card)
  return { card, iframe }
}

export function updateCardContent(
  card: HTMLDivElement,
  iframe: HTMLIFrameElement,
  anchor: HTMLAnchorElement,
  lastOpenMode: OpenMode,
): void {
  const cloneWrap  = card.querySelector('.ylc-clone-wrap') as HTMLElement
  const urlEl      = card.querySelector('.ylc-url')        as HTMLElement
  const faviconImg = card.querySelector('.ylc-favicon img') as HTMLImageElement
  const openBtn    = card.querySelector('.ylc-open-btn')    as HTMLButtonElement | null

  cloneWrap.innerHTML = ''
  const clone = anchor.cloneNode(true) as HTMLAnchorElement
  clone.removeAttribute('href')
  clone.removeAttribute('target')
  cloneWrap.appendChild(clone)

  try {
    const u    = new URL(anchor.href)
    const path = u.pathname.length > 1
      ? u.pathname.slice(0, 42) + (u.pathname.length > 42 ? '…' : '')
      : ''
    urlEl.textContent = u.hostname + path
    faviconImg.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=32`
  } catch {
    urlEl.textContent = anchor.href.slice(0, 60)
    faviconImg.src = ''
  }

  if (openBtn) {
    openBtn.title = `${OPEN_MODE_LABELS[lastOpenMode]} (hold for options)`
  }

  const cardMode        = anchor.dataset.yggCardMode
  const iframeInternalW = parseInt(anchor.dataset.yggIframeWidth ?? '900')

  if (cardMode === 'yt-video') {
    card.classList.add('ylc-yt-video')
    card.classList.remove('ylc-iframe-only')
    iframe.style.width  = ''
    iframe.style.height = ''
    iframe.style.zoom   = ''
  } else if (cardMode === 'iframe-only') {
    card.classList.add('ylc-iframe-only')
    card.classList.remove('ylc-yt-video')
    const zoom = CARD_W / iframeInternalW
    iframe.style.width  = `${iframeInternalW}px`
    iframe.style.height = `${Math.round(360 / zoom)}px`
    iframe.style.zoom   = String(zoom)
    if (iframe.src !== anchor.href) iframe.src = anchor.href
  } else {
    card.classList.remove('ylc-iframe-only', 'ylc-yt-video')
    iframe.style.width  = ''
    iframe.style.height = ''
    iframe.style.zoom   = ''
    if (iframe.src !== anchor.href) iframe.src = anchor.href
  }
}
