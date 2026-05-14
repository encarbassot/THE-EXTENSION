import { getActivePipelinesForTrigger } from '../../../pipeline/PipelineStore'
import { getBubbleActions, executePathTo } from '../../../pipeline/PipelineEngine'
import type { ElioExecutionContext } from '../../../blocks/ElioBlock'
import type { SelectionEnhancer } from '../selection/SelectionEnhancer'

const STYLE_ID = 'elio-ctx-style'

const CSS = `
.elio-bubble-ring {
  position: fixed;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 2147483647;
  transform: translateX(-50%);
  pointer-events: auto;
}

.elio-bubble {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #111111;
  border: 1px solid #2a2a2a;
  box-shadow: 0 4px 20px rgba(0,0,0,0.7);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  line-height: 1;
  transition: transform 0.15s cubic-bezier(0.34,1.56,0.64,1), border-color 0.12s, box-shadow 0.12s;
  opacity: 0;
  transform: translateY(10px) scale(0.4);
  animation: elio-bubble-in 0.28s cubic-bezier(0.34,1.56,0.64,1) forwards;
}

.elio-bubble:hover {
  border-color: #a855f7;
  box-shadow: 0 4px 20px rgba(168,85,247,0.35), 0 0 0 1px rgba(168,85,247,0.2);
  transform: scale(1.12) !important;
}

.elio-bubble:active {
  transform: scale(0.92) !important;
  transition-duration: 0.06s;
}

@keyframes elio-bubble-in {
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.elio-bubble-label {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: #111111;
  border: 1px solid #2a2a2a;
  border-radius: 3px;
  padding: 3px 8px;
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
  font-size: 10px;
  color: #e0e0e0;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.12s;
}

.elio-bubble:hover .elio-bubble-label {
  opacity: 1;
}

.elio-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  pointer-events: auto;
}
`

export class ContextMenuEnhancer {
  private shadow: ShadowRoot
  private ctx: ElioExecutionContext
  private selectionEnhancer: SelectionEnhancer | null = null
  private ring: HTMLDivElement | null = null
  private backdrop: HTMLDivElement | null = null

  constructor(shadow: ShadowRoot, ctx: ElioExecutionContext, selectionEnhancer?: SelectionEnhancer) {
    this.shadow = shadow
    this.ctx = ctx
    this.selectionEnhancer = selectionEnhancer ?? null
    this.injectStyle()
    document.addEventListener('contextmenu', this.onContextMenu)
    document.addEventListener('keydown', this.onKeydown)
  }

  private injectStyle(): void {
    if (this.shadow.getElementById(STYLE_ID)) return
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = CSS
    this.shadow.appendChild(style)
  }

  private onContextMenu = async (e: MouseEvent): Promise<void> => {
    const text = this.selectionEnhancer
      ? this.selectionEnhancer.getAllSelectedText().trim()
      : (window.getSelection()?.toString().trim() ?? '')
    if (!text) return   // no selection → use native context menu

    e.preventDefault()
    e.stopPropagation()

    this.dismiss()

    const pipelines = await getActivePipelinesForTrigger('elio-trigger-text-select')
    if (pipelines.length === 0) return

    // Collect all bubble actions across all matching pipelines (dedupe by blockId)
    const seen = new Set<string>()
    const actions: Array<{ nodeId: string; blockId: string; icon: string; name: string; pipelineIdx: number }> = []
    pipelines.forEach((pipeline, pipelineIdx) => {
      for (const a of getBubbleActions(pipeline)) {
        if (!seen.has(a.blockId)) {
          seen.add(a.blockId)
          actions.push({ ...a, pipelineIdx })
        }
      }
    })
    if (actions.length === 0) return

    const triggerData = {
      text,
      url: location.href,
      pageTitle: document.title,
    }

    // Backdrop to catch outside clicks
    const backdrop = document.createElement('div')
    backdrop.className = 'elio-backdrop'
    backdrop.addEventListener('click', () => this.dismiss())
    backdrop.addEventListener('contextmenu', (ev) => { ev.preventDefault(); this.dismiss() })
    this.shadow.appendChild(backdrop)
    this.backdrop = backdrop

    // Bubble ring
    const ring = document.createElement('div')
    ring.className = 'elio-bubble-ring'

    // Position: center ring horizontally on cursor, above cursor
    const vw = window.innerWidth
    const vh = window.innerHeight
    const bubbleW = actions.length * 44 + (actions.length - 1) * 8
    const x = Math.min(Math.max(e.clientX, bubbleW / 2 + 8), vw - bubbleW / 2 - 8)
    const y = e.clientY > 80 ? e.clientY - 60 : e.clientY + 60

    ring.style.left = `${x}px`
    ring.style.top  = `${y}px`

    actions.forEach((action, idx) => {
      const bubble = document.createElement('button')
      bubble.className = 'elio-bubble'
      bubble.style.animationDelay = `${idx * 35}ms`
      bubble.textContent = action.icon

      const label = document.createElement('span')
      label.className = 'elio-bubble-label'
      label.textContent = action.name
      bubble.appendChild(label)

      bubble.addEventListener('click', async (ev) => {
        ev.stopPropagation()
        this.dismiss()
        const pipeline = pipelines[action.pipelineIdx]
        await executePathTo(pipeline, action.nodeId, triggerData, this.ctx)
      })

      ring.appendChild(bubble)
    })

    this.shadow.appendChild(ring)
    this.ring = ring
  }

  private onKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.dismiss()
  }

  private dismiss(): void {
    this.ring?.remove()
    this.backdrop?.remove()
    this.ring = null
    this.backdrop = null
  }
}
