import type { ElioBlockInstance } from './ElioBlock'

const _registry = new Map<string, ElioBlockInstance>()

export function registerBlock(block: ElioBlockInstance): void {
  _registry.set(block.manifest.id, block)
}

export function getBlock(id: string): ElioBlockInstance | undefined {
  return _registry.get(id)
}

export function getAllBlocks(): ElioBlockInstance[] {
  return Array.from(_registry.values())
}
