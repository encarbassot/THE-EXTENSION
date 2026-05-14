import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { ElioPipeline, ElioNode, ElioEdge } from '../blocks/ElioBlock'
import { getAllBlocks } from '../blocks/registry'
import { loadPipelines, savePipelines } from '../pipeline/PipelineStore'
import { EditorCanvas } from './EditorCanvas'
import { PipelineToolbar } from './PipelineToolbar'
import { registerAllBlocks } from '../blocks/index'

// Ensure blocks registered
registerAllBlocks()

function newId(): string {
  return Math.random().toString(36).slice(2, 9)
}

type EditorState = {
  pipelines: ElioPipeline[]
  activeIdx: number
  selected: { type: 'node' | 'edge'; id: string } | null
  saved: boolean
}

type EditorAction =
  | { type: 'LOAD'; pipelines: ElioPipeline[] }
  | { type: 'SELECT_PIPELINE'; idx: number }
  | { type: 'NEW_PIPELINE' }
  | { type: 'RENAME_PIPELINE'; name: string }
  | { type: 'DELETE_PIPELINE' }
  | { type: 'ADD_NODE'; blockId: string; x: number; y: number }
  | { type: 'MOVE_NODE'; id: string; x: number; y: number }
  | { type: 'DELETE_NODE'; id: string }
  | { type: 'ADD_EDGE'; edge: Omit<ElioEdge, 'id'> }
  | { type: 'DELETE_EDGE'; id: string }
  | { type: 'SELECT'; sel: EditorState['selected'] }
  | { type: 'MARK_SAVED' }

function reducer(state: EditorState, action: EditorAction): EditorState {
  const activePipeline = state.pipelines[state.activeIdx]

  switch (action.type) {
    case 'LOAD':
      return { ...state, pipelines: action.pipelines, activeIdx: 0, saved: true }

    case 'SELECT_PIPELINE':
      return { ...state, activeIdx: action.idx, selected: null, saved: true }

    case 'NEW_PIPELINE': {
      const newPipeline: ElioPipeline = {
        id: newId(),
        name: 'New Pipeline',
        nodes: [],
        edges: [],
      }
      return {
        ...state,
        pipelines: [...state.pipelines, newPipeline],
        activeIdx: state.pipelines.length,
        selected: null,
        saved: false,
      }
    }

    case 'RENAME_PIPELINE': {
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx ? { ...p, name: action.name } : p
      )
      return { ...state, pipelines: updated, saved: false }
    }

    case 'DELETE_PIPELINE': {
      if (state.pipelines.length <= 1) return state
      const updated = state.pipelines.filter((_, i) => i !== state.activeIdx)
      return {
        ...state,
        pipelines: updated,
        activeIdx: Math.min(state.activeIdx, updated.length - 1),
        selected: null,
        saved: false,
      }
    }

    case 'ADD_NODE': {
      const node: ElioNode = { id: newId(), blockId: action.blockId, x: action.x, y: action.y }
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx ? { ...p, nodes: [...p.nodes, node] } : p
      )
      return { ...state, pipelines: updated, saved: false }
    }

    case 'MOVE_NODE': {
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx
          ? { ...p, nodes: p.nodes.map(n => n.id === action.id ? { ...n, x: action.x, y: action.y } : n) }
          : p
      )
      return { ...state, pipelines: updated, saved: false }
    }

    case 'DELETE_NODE': {
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx
          ? {
              ...p,
              nodes: p.nodes.filter(n => n.id !== action.id),
              edges: p.edges.filter(e => e.sourceNode !== action.id && e.targetNode !== action.id),
            }
          : p
      )
      return { ...state, pipelines: updated, selected: null, saved: false }
    }

    case 'ADD_EDGE': {
      // prevent duplicate connections
      const exists = activePipeline.edges.some(
        e => e.sourceNode === action.edge.sourceNode &&
             e.sourcePort === action.edge.sourcePort &&
             e.targetNode === action.edge.targetNode &&
             e.targetPort === action.edge.targetPort
      )
      if (exists) return state
      const edge: ElioEdge = { id: newId(), ...action.edge }
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx ? { ...p, edges: [...p.edges, edge] } : p
      )
      return { ...state, pipelines: updated, saved: false }
    }

    case 'DELETE_EDGE': {
      const updated = state.pipelines.map((p, i) =>
        i === state.activeIdx ? { ...p, edges: p.edges.filter(e => e.id !== action.id) } : p
      )
      return { ...state, pipelines: updated, selected: null, saved: false }
    }

    case 'SELECT':
      return { ...state, selected: action.sel }

    case 'MARK_SAVED':
      return { ...state, saved: true }

    default:
      return state
  }
}

export function Editor() {
  const [state, dispatch] = useReducer(reducer, {
    pipelines: [],
    activeIdx: 0,
    selected: null,
    saved: true,
  })

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Load pipelines on mount
  useEffect(() => {
    loadPipelines().then(pipelines => dispatch({ type: 'LOAD', pipelines }))
  }, [])

  // Auto-save with debounce
  useEffect(() => {
    if (state.saved || state.pipelines.length === 0) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      savePipelines(state.pipelines).then(() => dispatch({ type: 'MARK_SAVED' }))
    }, 800)
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current) }
  }, [state.pipelines, state.saved])

  // Keyboard delete
  useEffect(() => {
    const onKeydown = (e: KeyboardEvent) => {
      if (!state.selected) return
      if (e.key !== 'Backspace' && e.key !== 'Delete') return
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (state.selected.type === 'node') dispatch({ type: 'DELETE_NODE', id: state.selected.id })
      else dispatch({ type: 'DELETE_EDGE', id: state.selected.id })
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  }, [state.selected])

  const allBlocks = getAllBlocks()
  const pipeline = state.pipelines[state.activeIdx] ?? null

  const onDropBlock = useCallback((blockId: string, x: number, y: number) => {
    dispatch({ type: 'ADD_NODE', blockId, x, y })
  }, [])

  const onMoveNode = useCallback((id: string, x: number, y: number) => {
    dispatch({ type: 'MOVE_NODE', id, x, y })
  }, [])

  const onAddEdge = useCallback((edge: Omit<ElioEdge, 'id'>) => {
    dispatch({ type: 'ADD_EDGE', edge })
  }, [])

  const onSelect = useCallback((sel: EditorState['selected']) => {
    dispatch({ type: 'SELECT', sel })
  }, [])

  const onDeleteSelected = useCallback(() => {
    if (!state.selected) return
    if (state.selected.type === 'node') dispatch({ type: 'DELETE_NODE', id: state.selected.id })
    else dispatch({ type: 'DELETE_EDGE', id: state.selected.id })
  }, [state.selected])

  if (state.pipelines.length === 0) {
    return <div className="editor-loading">Loading…</div>
  }

  return (
    <div className="editor-root">
      {/* Sidebar: block palette */}
      <aside className="editor-sidebar">
        <div className="sidebar-title">BLOCKS</div>
        {['trigger', 'action', 'transform', 'filter'].map(cat => {
          const blocks = allBlocks.filter(b => b.manifest.category === cat)
          if (blocks.length === 0) return null
          return (
            <div key={cat} className="sidebar-group">
              <div className="sidebar-cat">{cat.toUpperCase()}</div>
              {blocks.map(block => (
                <div
                  key={block.manifest.id}
                  className="sidebar-block"
                  draggable
                  onDragStart={e => e.dataTransfer.setData('blockId', block.manifest.id)}
                  title={block.manifest.description}
                >
                  <span className="sidebar-block-icon">{block.manifest.icon}</span>
                  <span className="sidebar-block-name">{block.manifest.name}</span>
                </div>
              ))}
            </div>
          )
        })}
      </aside>

      {/* Main area */}
      <div className="editor-main">
        <PipelineToolbar
          pipelines={state.pipelines}
          activeIdx={state.activeIdx}
          saved={state.saved}
          onSelectPipeline={idx => dispatch({ type: 'SELECT_PIPELINE', idx })}
          onNewPipeline={() => dispatch({ type: 'NEW_PIPELINE' })}
          onRenamePipeline={name => dispatch({ type: 'RENAME_PIPELINE', name })}
          onDeletePipeline={() => dispatch({ type: 'DELETE_PIPELINE' })}
        />
        {pipeline && (
          <EditorCanvas
            pipeline={pipeline}
            selected={state.selected}
            onDropBlock={onDropBlock}
            onMoveNode={onMoveNode}
            onAddEdge={onAddEdge}
            onSelect={onSelect}
            onDeleteSelected={onDeleteSelected}
          />
        )}
      </div>
    </div>
  )
}
