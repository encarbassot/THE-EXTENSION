export function rectsOverlap(a: DOMRect, b: DOMRect): boolean {
  return (
    a.left   < b.right  &&
    a.right  > b.left   &&
    a.top    < b.bottom &&
    a.bottom > b.top
  )
}

export function pointInRect(x: number, y: number, r: DOMRect): boolean {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}

/** Try each [left, top] candidate in order; return first that doesn't overlap excluded rects. */
export function positionNear(
  floatW: number,
  floatH: number,
  candidates: [number, number][],
  excluded: DOMRect[],
  margin = 10,
): { left: number; top: number } {
  const vw = window.innerWidth
  const vh = window.innerHeight

  for (let [left, top] of candidates) {
    left = Math.min(left, vw - floatW - margin)
    left = Math.max(margin, left)
    top  = Math.min(top,  vh - floatH - margin)
    top  = Math.max(margin, top)

    const candidate = new DOMRect(left, top, floatW, floatH)
    if (excluded.every(ex => !rectsOverlap(candidate, ex))) {
      return { left, top }
    }
  }

  // Fallback: clamp first candidate into viewport
  let [left, top] = candidates[0] ?? [margin, margin]
  left = Math.max(margin, Math.min(left, vw - floatW - margin))
  top  = Math.max(margin, Math.min(top,  vh - floatH - margin))
  return { left, top }
}
