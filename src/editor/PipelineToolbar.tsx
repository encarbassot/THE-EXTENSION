import { useEffect, useRef, useState } from 'react'
import type { ElioPipeline } from '../blocks/ElioBlock'

interface Props {
  pipelines: ElioPipeline[]
  activeIdx: number
  saved: boolean
  onSelectPipeline: (idx: number) => void
  onNewPipeline: () => void
  onRenamePipeline: (name: string) => void
  onDeletePipeline: () => void
}

export function PipelineToolbar({
  pipelines, activeIdx, saved,
  onSelectPipeline, onNewPipeline, onRenamePipeline, onDeletePipeline,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const active = pipelines[activeIdx]

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus()
  }, [editing])

  const startRename = () => {
    setDraftName(active?.name ?? '')
    setEditing(true)
  }

  const commitRename = () => {
    const name = draftName.trim()
    if (name && name !== active?.name) onRenamePipeline(name)
    setEditing(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') commitRename()
    if (e.key === 'Escape') setEditing(false)
  }

  return (
    <div className="pipeline-toolbar">
      {/* Pipeline selector */}
      <div className="toolbar-pipelines">
        {pipelines.map((p, i) => (
          <button
            key={p.id}
            className={`toolbar-pipeline-btn${i === activeIdx ? ' active' : ''}`}
            onClick={() => onSelectPipeline(i)}
          >
            {p.name}
          </button>
        ))}
        <button className="toolbar-new-btn" onClick={onNewPipeline} title="New pipeline">+</button>
      </div>

      {/* Active pipeline name */}
      <div className="toolbar-center">
        {editing ? (
          <input
            ref={inputRef}
            className="toolbar-name-input"
            value={draftName}
            onChange={e => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={onKeyDown}
          />
        ) : (
          <span className="toolbar-name" onDoubleClick={startRename} title="Double-click to rename">
            {active?.name}
          </span>
        )}
      </div>

      {/* Right actions */}
      <div className="toolbar-actions">
        <span className={`toolbar-saved ${saved ? 'toolbar-saved-ok' : 'toolbar-saved-pending'}`}>
          {saved ? '● saved' : '● saving…'}
        </span>
        {pipelines.length > 1 && (
          <button className="toolbar-delete-btn" onClick={onDeletePipeline} title="Delete pipeline">
            Delete
          </button>
        )}
      </div>
    </div>
  )
}
