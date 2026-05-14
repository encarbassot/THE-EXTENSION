import type { OpenMode } from './link.css'

export function createOpenMenu(
  onSelect:    (mode: OpenMode) => void,
  onMenuEnter: () => void,
  onMenuLeave: () => void,
): HTMLDivElement {
  const menu = document.createElement('div')
  menu.className = 'ylc-open-menu'

  const items: Array<{ mode: OpenMode; icon: string; label: string }> = [
    { mode: 'tab',     icon: '↗', label: 'New tab'    },
    { mode: 'current', icon: '→', label: 'This tab'   },
    { mode: 'window',  icon: '⬚', label: 'New window' },
  ]

  for (const { mode, icon, label } of items) {
    const btn = document.createElement('button')
    btn.dataset.mode = mode
    btn.innerHTML = `<span>${icon}</span><span>${label}</span>`
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      onSelect(mode)
    })
    menu.appendChild(btn)
  }

  menu.addEventListener('mouseenter', onMenuEnter)
  menu.addEventListener('mouseleave', onMenuLeave)

  document.body.appendChild(menu)
  return menu
}
