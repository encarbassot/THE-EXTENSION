import { useEffect, useRef, useState } from 'react'
import type { HistoryItem } from '../../shared/types'

interface Props {
  query: string
  selectedIdx: number
  onSelect: (item: HistoryItem) => void
  onHover: (idx: number) => void
}

export function HistoryMode({ query, selectedIdx, onSelect, onHover }: Props) {
  const [items, setItems] = useState<HistoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setLoading(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      chrome.runtime.sendMessage(
        { type: 'GET_HISTORY', payload: { query } },
        (response: { items: HistoryItem[] }) => {
          setItems(response?.items ?? [])
          setLoading(false)
        },
      )
    }, 200)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [query])

  if (loading) return <div className="loading">searching history…</div>

  if (!items.length) {
    return <div className="empty-state">No history results for "{query}"</div>
  }

  return (
    <ul className="results">
      {items.map((item, idx) => (
        <li
          key={item.url + idx}
          className={`result-item${idx === selectedIdx ? ' selected' : ''}`}
          onClick={() => onSelect(item)}
          onMouseEnter={() => onHover(idx)}
        >
          <span className="result-icon">○</span>
          <span className="result-main" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span>{item.title || item.url}</span>
            {item.title && <span className="result-sub">{item.url}</span>}
          </span>
          <span className="result-hint">↵ open</span>
        </li>
      ))}
    </ul>
  )
}
