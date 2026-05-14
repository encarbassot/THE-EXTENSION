export interface SelectionStyleSnapshot {
  fontFamily: string
  fontSize: string
  fontWeight: string
  fontStyle: string
  lineHeight: string
  letterSpacing: string
  color: string
  direction: string
}

export interface SelectionSnapshot {
  text: string
  contentBefore: string
  contentAfter: string
  containerText: string
  containerHtml: string
  containerBackgroundColor: string
  boundingRect: DOMRect
  rects: DOMRect[]
  cursors: Array<{ rect: DOMRect; side: 'start' | 'end' }>
  style: SelectionStyleSnapshot
  containerContentLeft: number
  containerContentWidth: number
  rangeData?: {
    startContainer: Node
    startOffset: number
    endContainer: Node
    endOffset: number
  }
}

type SelectionEvent =
  | { type: 'live';           snapshot: SelectionSnapshot }
  | { type: 'captured';       snapshot: SelectionSnapshot }
  | { type: 'cleared' }
  | { type: 'send-to-omnibar'; snapshot: SelectionSnapshot }

type Listener = (event: SelectionEvent) => void

class SelectionStore {
  private listeners  = new Set<Listener>()
  private _snapshots: SelectionSnapshot[] = []
  private _live: SelectionSnapshot | null = null

  get snapshots(): SelectionSnapshot[]     { return this._snapshots }
  get snapshot():  SelectionSnapshot | null { return this._snapshots[this._snapshots.length - 1] ?? null }
  get live():      SelectionSnapshot | null { return this._live }

  emit(event: SelectionEvent): void {
    if      (event.type === 'live')     this._live = event.snapshot
    else if (event.type === 'captured') { this._snapshots.push(event.snapshot); this._live = null }
    else if (event.type === 'cleared')  { this._snapshots = []; this._live = null }
    this.listeners.forEach(l => l(event))
  }

  on(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
}

export const selectionStore = new SelectionStore()
