import { WIKI_CARD_ID } from './link.css'

export function createWikiCard(
  onCardEnter: () => void,
  onCardLeave: (e: MouseEvent) => void,
): HTMLDivElement {
  const card = document.createElement('div')
  card.id = WIKI_CARD_ID
  card.addEventListener('mouseenter', onCardEnter)
  card.addEventListener('mouseleave', onCardLeave)
  document.body.appendChild(card)
  return card
}
