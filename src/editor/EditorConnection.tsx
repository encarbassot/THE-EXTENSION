interface Props {
  x1: number; y1: number
  x2: number; y2: number
  selected?: boolean
  pending?: boolean
  onClick?: () => void
}

export function EditorConnection({ x1, y1, x2, y2, selected, pending, onClick }: Props) {
  // Cubic bezier: horizontal tangents, tension based on distance
  const dx = Math.abs(x2 - x1)
  const tension = Math.max(60, dx * 0.5)
  const cx1 = x1 + tension
  const cy1 = y1
  const cx2 = x2 - tension
  const cy2 = y2
  const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`

  return (
    <g className={`editor-conn${selected ? ' editor-conn-selected' : ''}${pending ? ' editor-conn-pending' : ''}`}>
      {/* Fat invisible hit area */}
      {onClick && (
        <path
          d={d}
          stroke="transparent"
          strokeWidth={16}
          fill="none"
          style={{ cursor: 'pointer' }}
          onClick={onClick}
        />
      )}
      <path
        d={d}
        stroke={selected ? '#a855f7' : pending ? 'rgba(168,85,247,0.5)' : '#3a3a3a'}
        strokeWidth={selected ? 2 : 1.5}
        fill="none"
        strokeDasharray={pending ? '5 4' : undefined}
        className={pending ? 'conn-dash-anim' : undefined}
        pointerEvents="none"
      />
      {/* Endpoint dot */}
      {!pending && (
        <circle cx={x2} cy={y2} r={3} fill={selected ? '#a855f7' : '#3a3a3a'} pointerEvents="none" />
      )}
    </g>
  )
}
