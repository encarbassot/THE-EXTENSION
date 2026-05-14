import { evaluate } from 'mathjs'

interface Props {
  query: string
  selected: boolean
  onSelect: (value: string) => void
}

function evalMath(expr: string): string | null {
  try {
    const cleaned = expr.trim().replace(/^=\s*/, '')
    if (!cleaned) return null
    try {
      const result = evaluate(cleaned)
      if (result != null) return String(result)
    } catch { /* try comma normalization */ }
    const normalized = cleaned.replace(/(\d),(\d)/g, '$1.$2')
    if (normalized !== cleaned) {
      const result = evaluate(normalized)
      if (result != null) return String(result)
    }
    return null
  } catch {
    return null
  }
}

export function MathMode({ query, selected, onSelect }: Props) {
  const expr = query.replace(/^=\s*/, '')
  const result = evalMath(expr)

  if (!result) {
    return (
      <div className="empty-state">
        {expr ? 'Invalid expression' : 'Type an expression — e.g. = 2^10 / 4'}
      </div>
    )
  }

  return (
    <ul className="results">
      <li
        className={`result-item${selected ? ' selected' : ''}`}
        onClick={() => onSelect(result)}
      >
        <span className="result-icon">=</span>
        <span className="result-main">
          <span className="result-value">{result}</span>
          <span className="result-hint" style={{ marginLeft: 8 }}>{expr}</span>
        </span>
        <span className="result-hint">↵ copy</span>
      </li>
    </ul>
  )
}
