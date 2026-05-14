import { CARD_W, WIKI_W, CARD_GAP, COLLAPSED_H } from './link.css'
import { positionNear } from '../shared/positioning'

export function positionMainCard(card: HTMLDivElement, anchor: HTMLAnchorElement): void {
  const rect   = anchor.getBoundingClientRect()
  const cardH  = COLLAPSED_H + 110
  const margin = 10
  const vw     = window.innerWidth
  const vh     = window.innerHeight

  let left = rect.left
  let top  = rect.bottom + margin

  if (top + cardH > vh - margin) top = rect.top - cardH - margin
  if (left + CARD_W > vw - margin) left = vw - CARD_W - margin
  left = Math.max(margin, left)
  top  = Math.max(margin, top)

  card.style.left = `${left}px`
  card.style.top  = `${top}px`
}

export function positionWikiCard(
  wikiCard:   HTMLDivElement,
  mainCard:   HTMLDivElement,
  anchorRect: DOMRect | null,
): void {
  const mainRect = mainCard.getBoundingClientRect()
  const wikiH    = 240

  const excluded: DOMRect[] = [mainRect]
  if (anchorRect) excluded.push(anchorRect)

  const candidates: [number, number][] = [
    [mainRect.right + CARD_GAP, mainRect.top],
    [mainRect.left - WIKI_W - CARD_GAP, mainRect.top],
    [mainRect.left, mainRect.top - wikiH - CARD_GAP],
    [mainRect.left, mainRect.bottom + CARD_GAP],
  ]

  const { left, top } = positionNear(WIKI_W, wikiH, candidates, excluded)
  wikiCard.style.left = `${left}px`
  wikiCard.style.top  = `${top}px`
}

export function positionQrPanel(qrPanel: HTMLDivElement, cardRect: DOMRect): void {
  const QR_W  = 148
  const QR_H  = 164
  const margin = 10
  const vw     = window.innerWidth
  const vh     = window.innerHeight

  let left = cardRect.right + CARD_GAP
  if (left + QR_W > vw - margin) left = cardRect.left - QR_W - CARD_GAP
  left = Math.max(margin, Math.min(left, vw - QR_W - margin))

  let top = cardRect.top
  top = Math.max(margin, Math.min(top, vh - QR_H - margin))

  qrPanel.style.left = `${left}px`
  qrPanel.style.top  = `${top}px`
}
