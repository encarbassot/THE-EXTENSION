import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { OmnibarApp } from '../../omnibar/Omnibar'
import { SelectionOverlay } from '../tools/selection/SelectionOverlay'
import { FocusZone } from './focus-zone/FocusZone'

function PlaneHost() {
  return createElement(
    'div',
    { style: { display: 'contents' } },
    createElement(FocusZone),
    createElement(OmnibarApp),
    createElement(SelectionOverlay),
  )
}

export function mountPlaneHost(shadow: ShadowRoot): void {
  const container = document.createElement('div')
  shadow.appendChild(container)
  createRoot(container).render(createElement(PlaneHost))
}
