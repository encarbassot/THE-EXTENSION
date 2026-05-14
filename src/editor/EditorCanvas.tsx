import { useCallback, useEffect, useRef, useState } from 'react'
import type { ElioPipeline, ElioEdge } from '../blocks/ElioBlock'
import { getBlock } from '../blocks/registry'
import { EditorNode } from './EditorNode'
import { EditorConnection } from './EditorConnection'

interface Props {
  pipeline: ElioPipeline
  selected: { type: 'node' | 'edge'; id: string } | null
  onDropBlock: (blockId: string, x: number, y: number) => void
  onMoveNode: (id: string, x: number, y: number) => void
  onAddEdge: (edge: Omit<ElioEdge, 'id'>) => void
  onSelect: (sel: { type: 'node' | 'edge'; id: string } | null) => void
  onDeleteSelected: () => void
}

export interface PortPos {
  nodeId: string
  portId: string
  side: 'input' | 'output'
  x: number
  y: number
}

export function EditorCanvas({
  pipeline, selected, onDropBlock, onMoveNode, onAddEdge, onSelect, onDeleteSelected,
}: Props) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  // Port positions reported by EditorNode children
  const portPositions = useRef<Map<string, PortPos>>(new Map())

  // Pending connection drag state
  const [pendingEdge, setPendingEdge] = useState<{
    fromNodeId: string; fromPortId: string; fromSide: 'input' | 'output'
    x1: number; y1: number; x2: number; y2: number
  } | null>(null)

  const [, forceUpdate] = useState(0)

  const registerPort = useCallback((pos: PortPos) => {
    portPositions.current.set(`${pos.nodeId}:${pos.portId}:${pos.side}`, pos)
    forceUpdate(n => n + 1)
  }, [])

  // Drop block from sidebar
  const onDragOver = (e: React.DragEvent) => e.preventDefault()
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const blockId = e.dataTransfer.getData('blockId')
    if (!blockId) return
    const rect = canvasRef.current!.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    onDropBlock(blockId, x, y)
  }

  // Click canvas background → deselect
  const onCanvasClick = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current || e.target === svgRef.current) {
      onSelect(null)
    }
  }

  // Pending edge drag from port
  const onPortDragStart = useCallback((
    nodeId: string, portId: string, side: 'input' | 'output', x: number, y: number
  ) => {
    setPendingEdge({ fromNodeId: nodeId, fromPortId: portId, fromSide: side, x1: x, y1: y, x2: x, y2: y })
  }, [])

  useEffect(() => {
    if (!pendingEdge) return

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvasRef.current!.getBoundingClientRect()
      setPendingEdge(pe => pe ? { ...pe, x2: e.clientX - rect.left, y2: e.clientY - rect.top } : null)
    }

    const onMouseUp = (e: MouseEvent) => {
      if (!pendingEdge) { setPendingEdge(null); return }

      // Find port under cursor
      const rect = canvasRef.current!.getBoundingClientRect()
      const cx = e.clientX - rect.left
      const cy = e.clientY - rect.top
      const HIT = 14

      let target: PortPos | null = null
      for (const pos of portPositions.current.values()) {
        if (Math.abs(pos.x - cx) < HIT && Math.abs(pos.y - cy) < HIT) {
          target = pos; break
        }
      }

      if (target && target.nodeId !== pendingEdge.fromNodeId) {
        const isOutputToInput = pendingEdge.fromSide === 'output' && target.side === 'input'
        const isInputToOutput = pendingEdge.fromSide === 'input' && target.side === 'output'

        if (isOutputToInput) {
          onAddEdge({
            sourceNode: pendingEdge.fromNodeId, sourcePort: pendingEdge.fromPortId,
            targetNode: target.nodeId, targetPort: target.portId,
          })
        } else if (isInputToOutput) {
          onAddEdge({
            sourceNode: target.nodeId, sourcePort: target.portId,
            targetNode: pendingEdge.fromNodeId, targetPort: pendingEdge.fromPortId,
          })
        }
      }

      setPendingEdge(null)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [pendingEdge, onAddEdge])

  return (
    <div
      ref={canvasRef}
      className="editor-canvas"
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onCanvasClick}
    >
      {/* SVG layer for connections */}
      <svg ref={svgRef} className="editor-canvas-svg" onClick={onCanvasClick}>
        {pipeline.edges.map(edge => {
          const src = portPositions.current.get(`${edge.sourceNode}:${edge.sourcePort}:output`)
          const tgt = portPositions.current.get(`${edge.targetNode}:${edge.targetPort}:input`)
          if (!src || !tgt) return null
          return (
            <EditorConnection
              key={edge.id}
              x1={src.x} y1={src.y}
              x2={tgt.x} y2={tgt.y}
              selected={selected?.type === 'edge' && selected.id === edge.id}
              onClick={() => onSelect({ type: 'edge', id: edge.id })}
            />
          )
        })}
        {pendingEdge && (
          <EditorConnection
            x1={pendingEdge.x1} y1={pendingEdge.y1}
            x2={pendingEdge.x2} y2={pendingEdge.y2}
            pending
          />
        )}
      </svg>

      {/* Nodes */}
      {pipeline.nodes.map(node => {
        const block = getBlock(node.blockId)
        if (!block) return null
        return (
          <EditorNode
            key={node.id}
            node={node}
            manifest={block.manifest}
            selected={selected?.type === 'node' && selected.id === node.id}
            canvasRef={canvasRef}
            onSelect={() => onSelect({ type: 'node', id: node.id })}
            onMove={(x, y) => onMoveNode(node.id, x, y)}
            onPortDragStart={onPortDragStart}
            registerPort={registerPort}
          />
        )
      })}

      {pipeline.nodes.length === 0 && (
        <div className="canvas-empty-hint">
          Drag blocks from the sidebar to build your pipeline
        </div>
      )}
    </div>
  )
}
