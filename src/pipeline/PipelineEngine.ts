import type { ElioPipeline, ElioTriggerData, ElioExecutionContext } from '../blocks/ElioBlock'
import { getBlock } from '../blocks/registry'

// ── Graph helpers ─────────────────────────────────────────────────────────────

/** Nodes with no outgoing edges — the "leaf" actions shown as bubbles */
export function getLeafNodes(pipeline: ElioPipeline): string[] {
  const hasOutgoing = new Set(pipeline.edges.map(e => e.sourceNode))
  return pipeline.nodes
    .filter(n => !hasOutgoing.has(n.id))
    .map(n => n.id)
}

/** Find the trigger node id (category === 'trigger') */
function getTriggerNode(pipeline: ElioPipeline): string | null {
  for (const node of pipeline.nodes) {
    const block = getBlock(node.blockId)
    if (block?.manifest.category === 'trigger') return node.id
  }
  return null
}

/** All ancestors of a node, including itself, in topological order */
function ancestorsOf(pipeline: ElioPipeline, targetNodeId: string): string[] {
  const result: string[] = []
  const visited = new Set<string>()
  function visit(nodeId: string): void {
    if (visited.has(nodeId)) return
    visited.add(nodeId)
    // visit all nodes that connect INTO this node
    for (const edge of pipeline.edges) {
      if (edge.targetNode === nodeId) visit(edge.sourceNode)
    }
    result.push(nodeId)
  }
  visit(targetNodeId)
  return result  // already topological (post-order)
}

// ── Execution ─────────────────────────────────────────────────────────────────

/**
 * Execute only the path from the trigger to a specific target node.
 * `triggerData` is injected as the trigger node's output.
 */
export async function executePathTo(
  pipeline: ElioPipeline,
  targetNodeId: string,
  triggerData: ElioTriggerData,
  ctx: ElioExecutionContext,
): Promise<void> {
  const path = ancestorsOf(pipeline, targetNodeId)
  // Map from nodeId → output values produced during this run
  const nodeOutputs = new Map<string, Record<string, unknown>>()

  for (const nodeId of path) {
    const node = pipeline.nodes.find(n => n.id === nodeId)
    if (!node) continue
    const block = getBlock(node.blockId)
    if (!block) continue

    // Gather inputs for this node from connected outputs
    const inputs: Record<string, unknown> = {}

    if (block.manifest.category === 'trigger') {
      // Trigger node outputs come from triggerData directly
      for (const port of block.manifest.outputs) {
        nodeOutputs.set(nodeId, { ...(nodeOutputs.get(nodeId) ?? {}), [port.id]: triggerData[port.id] })
      }
      // Seed outputs map (trigger doesn't receive inputs)
      continue
    }

    // For non-trigger nodes, resolve inputs from edges
    for (const edge of pipeline.edges) {
      if (edge.targetNode !== nodeId) continue
      const sourceOutputs = nodeOutputs.get(edge.sourceNode) ?? {}
      inputs[edge.targetPort] = sourceOutputs[edge.sourcePort]
    }

    const outputs = await block.execute(inputs, ctx)
    nodeOutputs.set(nodeId, outputs)
  }
}

/**
 * Get visible bubble actions for a pipeline.
 * Returns manifest info for each leaf action node, ordered by y position.
 */
export function getBubbleActions(pipeline: ElioPipeline): Array<{
  nodeId: string
  blockId: string
  icon: string
  name: string
}> {
  const leafIds = getLeafNodes(pipeline)
  return leafIds
    .map(nodeId => {
      const node = pipeline.nodes.find(n => n.id === nodeId)!
      const block = getBlock(node.blockId)
      if (!block) return null
      return { nodeId, blockId: node.blockId, icon: block.manifest.icon, name: block.manifest.name }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
}
