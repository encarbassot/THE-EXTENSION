import type { ElioPipeline } from '../blocks/ElioBlock'

const STORAGE_KEY = 'elioPipelines'

const DEFAULT_PIPELINE: ElioPipeline = {
  id: 'default-text',
  name: 'Text Selection',
  nodes: [
    { id: 'n0', blockId: 'elio-trigger-text-select', x: 80,  y: 200 },
    { id: 'n1', blockId: 'elio-action-copy',          x: 340, y: 140 },
    { id: 'n2', blockId: 'elio-action-tts',           x: 340, y: 260 },
  ],
  edges: [
    { id: 'e1', sourceNode: 'n0', sourcePort: 'text', targetNode: 'n1', targetPort: 'text' },
    { id: 'e2', sourceNode: 'n0', sourcePort: 'text', targetNode: 'n2', targetPort: 'text' },
  ],
}

let _cache: ElioPipeline[] | null = null

export async function loadPipelines(): Promise<ElioPipeline[]> {
  if (_cache) return _cache
  return new Promise(resolve => {
    chrome.storage.local.get(STORAGE_KEY, r => {
      let list = (r[STORAGE_KEY] as ElioPipeline[] | undefined) ?? []
      if (list.length === 0) {
        list = [DEFAULT_PIPELINE]
        chrome.storage.local.set({ [STORAGE_KEY]: list })
      }
      _cache = list
      resolve(list)
    })
  })
}

export async function savePipelines(pipelines: ElioPipeline[]): Promise<void> {
  _cache = pipelines
  return new Promise(resolve => chrome.storage.local.set({ [STORAGE_KEY]: pipelines }, resolve))
}

export async function getActivePipelinesForTrigger(triggerId: string): Promise<ElioPipeline[]> {
  const all = await loadPipelines()
  return all.filter(p =>
    p.nodes.some(n => n.blockId === triggerId)
  )
}

export function invalidateCache(): void {
  _cache = null
}
