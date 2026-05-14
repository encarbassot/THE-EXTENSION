export type KeybindingAction = 'select-next' | 'multi-select-add'

export interface KeybindingMap {
  'select-next': string
  'multi-select-add': string
}

export const DEFAULT_KEYBINDINGS: KeybindingMap = {
  'select-next': 'Meta+d',
  'multi-select-add': 'Meta',
}

const KB_STORAGE_KEY = 'keybindings'
let _bindings: KeybindingMap = { ...DEFAULT_KEYBINDINGS }

export function loadKeybindings(): Promise<void> {
  return new Promise(resolve => {
    chrome.storage.sync.get(KB_STORAGE_KEY, r => {
      _bindings = { ...DEFAULT_KEYBINDINGS, ...(r[KB_STORAGE_KEY] ?? {}) }
      resolve()
    })
  })
}

export function saveKeybindings(map: Partial<KeybindingMap>): Promise<void> {
  _bindings = { ..._bindings, ...map }
  return new Promise(resolve =>
    chrome.storage.sync.set({ [KB_STORAGE_KEY]: _bindings }, resolve)
  )
}

export function getKeybindings(): KeybindingMap {
  return { ..._bindings }
}

export function getKeybinding(action: KeybindingAction): string {
  return _bindings[action]
}

export function matchesBinding(e: KeyboardEvent, binding: string): boolean {
  const parts = binding.toLowerCase().split('+')
  const key = parts.at(-1) ?? ''
  const wantMeta  = parts.includes('meta')
  const wantCtrl  = parts.includes('ctrl') || parts.includes('control')
  const wantShift = parts.includes('shift')
  const wantAlt   = parts.includes('alt')
  return (
    e.key.toLowerCase() === key &&
    e.metaKey  === wantMeta &&
    e.ctrlKey  === (wantCtrl && !wantMeta) &&
    e.shiftKey === wantShift &&
    e.altKey   === wantAlt
  )
}

/** Format a stored binding string for display, e.g. 'Meta+d' → '⌘D' */
export function formatBinding(binding: string): string {
  return binding
    .split('+')
    .map(p => {
      switch (p.toLowerCase()) {
        case 'meta':    return '⌘'
        case 'ctrl':
        case 'control': return '⌃'
        case 'shift':   return '⇧'
        case 'alt':     return '⌥'
        default:        return p.toUpperCase()
      }
    })
    .join('')
}

/** Parse a KeyboardEvent into a binding string like 'Meta+d' */
export function eventToBinding(e: KeyboardEvent): string {
  const parts: string[] = []
  if (e.metaKey)  parts.push('Meta')
  if (e.ctrlKey)  parts.push('Ctrl')
  if (e.shiftKey) parts.push('Shift')
  if (e.altKey)   parts.push('Alt')
  const key = e.key
  if (!['Meta', 'Control', 'Shift', 'Alt'].includes(key)) parts.push(key)
  return parts.join('+')
}
