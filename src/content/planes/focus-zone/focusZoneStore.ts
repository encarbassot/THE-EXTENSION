type FocusZoneState = {
  active:     boolean
  targetRect: DOMRect | null
  exitFn:     (() => void) | null
}

type Listener = (s: FocusZoneState) => void

let state: FocusZoneState = { active: false, targetRect: null, exitFn: null }
const listeners = new Set<Listener>()

function notify() { listeners.forEach(l => l({ ...state })) }

export const focusZoneStore = {
  get state(): FocusZoneState { return { ...state } },

  activate(targetRect: DOMRect, exitFn: () => void): void {
    state = { active: true, targetRect, exitFn }
    notify()
  },

  update(targetRect: DOMRect): void {
    if (!state.active) return
    state = { ...state, targetRect }
    notify()
  },

  deactivate(): void {
    state = { active: false, targetRect: null, exitFn: null }
    notify()
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
