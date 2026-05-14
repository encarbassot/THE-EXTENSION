import { useEffect, useRef } from 'react'
import type { ElioBlockManifest, ElioNode } from '../blocks/ElioBlock'
import type { PortPos } from './EditorCanvas'

interface Props {
  node: ElioNode
  manifest: ElioBlockManifest
  selected: boolean
  canvasRef: React.RefObject<HTMLDivElement | null>
  onSelect: () => void
  onMove: (x: number, y: number) => void
  onPortDragStart: (nodeId: string, portId: string, side: 'input' | 'output', x: number, y: number) => void
  registerPort: (pos: PortPos) => void
}

export function EditorNode({
  node, manifest, selected, canvasRef, onSelect, onMove, onPortDragStart, registerPort,
}: Props) {
  const nodeRef = useRef<HTMLDivElement>(null)
  const dragOffset = useRef<{ ox: number; oy: number } | null>(null)

  // Report port positions after layout
  useEffect(() => {
    const reportPorts = () => {
      if (!nodeRef.current || !canvasRef.current) return
      const canvasRect = canvasRef.current.getBoundingClientRect()
      const nodeRect = nodeRef.current.getBoundingClientRect()

      manifest.inputs.forEach((port, i) => {
        const y = nodeRect.top - canvasRect.top + 52 + i * 28
        const x = nodeRect.left - canvasRect.left
        registerPort({ nodeId: node.id, portId: port.id, side: 'input', x, y })
      })
      manifest.outputs.forEach((port, i) => {
        const y = nodeRect.top - canvasRect.top + 52 + i * 28
        const x = nodeRect.right - canvasRect.left
        registerPort({ nodeId: node.id, portId: port.id, side: 'output', x, y })
      })
    }

    // Report on mount and whenever node position changes
    reportPorts()
    // Use ResizeObserver to re-report if node size changes
    const ro = new ResizeObserver(reportPorts)
    if (nodeRef.current) ro.observe(nodeRef.current)
    return () => ro.disconnect()
  }, [node.id, node.x, node.y, manifest, registerPort, canvasRef])

  const onMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.port-dot')) return
    e.stopPropagation()
    onSelect()
    dragOffset.current = { ox: e.clientX - node.x, oy: e.clientY - node.y }

    const onMouseMove = (ev: MouseEvent) => {
      if (!dragOffset.current) return
      const x = ev.clientX - dragOffset.current.ox
      const y = ev.clientY - dragOffset.current.oy
      onMove(Math.max(0, x), Math.max(0, y))
    }
    const onMouseUp = () => {
      dragOffset.current = null
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  const onPortMouseDown = (
    e: React.MouseEvent, portId: string, side: 'input' | 'output'
  ) => {
    e.stopPropagation()
    e.preventDefault()
    if (!canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    onPortDragStart(node.id, portId, side, e.clientX - rect.left, e.clientY - rect.top)
  }

  const categoryColor: Record<string, string> = {
    trigger:   '#a855f7',
    action:    '#3b82f6',
    transform: '#10b981',
    filter:    '#f59e0b',
  }
  const color = manifest.color ?? categoryColor[manifest.category] ?? '#666'

  return (
    <div
      ref={nodeRef}
      className={`editor-node${selected ? ' editor-node-selected' : ''}`}
      style={{ left: node.x, top: node.y, '--node-color': color } as React.CSSProperties}
      onMouseDown={onMouseDown}
    >
      {/* Header */}
      <div className="node-header">
        <span className="node-icon">{manifest.icon}</span>
        <span className="node-name">{manifest.name}</span>
      </div>

      {/* Ports row */}
      <div className="node-ports">
        {/* Inputs */}
        <div className="node-ports-col node-ports-inputs">
          {manifest.inputs.map(port => (
            <div key={port.id} className="port-row">
              <div
                className="port-dot port-dot-input"
                onMouseDown={e => onPortMouseDown(e, port.id, 'input')}
                title={`${port.name} (${port.type})`}
              />
              <span className="port-label">{port.name}</span>
            </div>
          ))}
        </div>

        {/* Outputs */}
        <div className="node-ports-col node-ports-outputs">
          {manifest.outputs.map(port => (
            <div key={port.id} className="port-row port-row-output">
              <span className="port-label">{port.name}</span>
              <div
                className="port-dot port-dot-output"
                onMouseDown={e => onPortMouseDown(e, port.id, 'output')}
                title={`${port.name} (${port.type})`}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
