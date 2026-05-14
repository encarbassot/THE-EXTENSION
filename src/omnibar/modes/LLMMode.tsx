export async function queryLLM(_prompt: string): Promise<string> {
  throw new Error('LLM connection not configured')
}

export function LLMMode() {
  return (
    <div className="stub-state">
      <span className="stub-icon">⬡</span>
      <span>LLM connection not configured</span>
    </div>
  )
}
