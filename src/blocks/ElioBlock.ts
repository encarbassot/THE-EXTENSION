// ── Data types ────────────────────────────────────────────────────────────────

export type ElioDataType = 'text' | 'html' | 'url' | 'image' | 'any'

// ── Port definitions ──────────────────────────────────────────────────────────

export interface ElioPortDef {
  id: string
  name: string
  type: ElioDataType
}

// ── Block manifest ────────────────────────────────────────────────────────────

export type ElioBlockCategory = 'trigger' | 'action' | 'transform' | 'filter'

export interface ElioBlockManifest {
  id: string
  name: string
  description: string
  icon: string               // emoji
  category: ElioBlockCategory
  inputs: ElioPortDef[]
  outputs: ElioPortDef[]
  color?: string             // optional accent color for editor node
}

// ── Execution context ─────────────────────────────────────────────────────────

export interface ElioExecutionContext {
  shadow?: ShadowRoot
  player?: unknown           // TTSPlayer — avoid circular import
}

// ── Block instance ────────────────────────────────────────────────────────────

export interface ElioBlockInstance {
  manifest: ElioBlockManifest
  execute(
    inputs: Record<string, unknown>,
    ctx: ElioExecutionContext,
  ): Promise<Record<string, unknown>>
}

// ── Pipeline model ────────────────────────────────────────────────────────────

export interface ElioNode {
  id: string
  blockId: string
  x: number
  y: number
}

export interface ElioEdge {
  id: string
  sourceNode: string
  sourcePort: string
  targetNode: string
  targetPort: string
}

export interface ElioPipeline {
  id: string
  name: string
  nodes: ElioNode[]
  edges: ElioEdge[]
}

// ── Trigger data ──────────────────────────────────────────────────────────────

export interface ElioTriggerData {
  [key: string]: unknown
}
