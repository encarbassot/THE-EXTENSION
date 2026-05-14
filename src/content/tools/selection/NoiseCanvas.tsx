import { useEffect, useRef } from 'react'
import type { SelectionSnapshot } from './selectionStore'

function hash2(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix,        fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  return (
    hash2(ix,   iy  ) * (1 - ux) * (1 - uy) +
    hash2(ix+1, iy  ) *      ux  * (1 - uy) +
    hash2(ix,   iy+1) * (1 - ux) *      uy  +
    hash2(ix+1, iy+1) *      ux  *      uy
  )
}

function fbm(x: number, y: number): number {
  return valueNoise(x, y) * 0.62 + valueNoise(x * 2.1, y * 2.3) * 0.38
}

function noiseRgba(n: number): [number, number, number, number] {
  const r = Math.round(n * 245)
  const g = Math.round(196 + n * (193 - 196))
  const b = Math.round(225 + n * (28  - 225))
  const a = Math.round(148 + n * 52)
  return [r, g, b, a]
}

function drawNoiseRects(ctx: CanvasRenderingContext2D, rects: DOMRect[], t: number): void {
  const tx = t * 72
  for (const rect of rects) {
    const w = Math.ceil(rect.width)
    const h = Math.ceil(rect.height)
    if (w <= 0 || h <= 0) continue
    const img = ctx.createImageData(w, h)
    const d   = img.data
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const n = fbm(
          (rect.left + px + tx) * 0.0072,
          (rect.top  + py     ) * 0.0105,
        )
        const [R, G, B, A] = noiseRgba(n)
        const i = (py * w + px) << 2
        d[i]   = R
        d[i+1] = G
        d[i+2] = B
        d[i+3] = A
      }
    }
    ctx.putImageData(img, Math.round(rect.left), Math.round(rect.top))
  }
}

interface NoiseCanvasProps {
  snapshots: SelectionSnapshot[]
  active: boolean
}

export function NoiseCanvas({ snapshots, active }: NoiseCanvasProps) {
  const cvsRef       = useRef<HTMLCanvasElement>(null)
  const rafRef       = useRef<number | null>(null)
  const snapshotsRef = useRef(snapshots)
  useEffect(() => { snapshotsRef.current = snapshots }, [snapshots])

  useEffect(() => {
    const cvs = cvsRef.current
    if (!active || !cvs) {
      if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
      cvs?.getContext('2d')?.clearRect(0, 0, cvs.width, cvs.height)
      return
    }
    const ctx = cvs.getContext('2d')
    if (!ctx) return

    let t0 = 0
    const frame = (ts: number) => {
      if (!t0) t0 = ts
      const t = (ts - t0) / 1000
      if (cvs.width  !== window.innerWidth)  cvs.width  = window.innerWidth
      if (cvs.height !== window.innerHeight) cvs.height = window.innerHeight
      ctx.clearRect(0, 0, cvs.width, cvs.height)
      for (const snap of snapshotsRef.current) drawNoiseRects(ctx, snap.rects, t)
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)

    return () => {
      if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
      ctx.clearRect(0, 0, cvs.width, cvs.height)
    }
  }, [active])

  if (!active) return null

  return (
    <canvas
      ref={cvsRef}
      style={{
        position: 'fixed', inset: 0,
        width: '100%', height: '100%',
        pointerEvents: 'none',
        zIndex: 2147483646,
        animation: 'sel-rect-in 0.18s ease-out both',
      }}
      width={window.innerWidth}
      height={window.innerHeight}
    />
  )
}
