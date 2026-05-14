const NS = 'http://www.w3.org/2000/svg'

export interface ManaBarOptions {
  gradientId: string
  strokeWidth?: number
  /** Gradient stops: [offset%, color] */
  stops?: [string, string][]
  glowColor?: string
}

const DEFAULT_STOPS: [string, string][] = [
  ['0%',   '#a855f7'],
  ['50%',  '#e879f9'],
  ['100%', '#818cf8'],
]

/**
 * Imperative animated SVG border (mana fill/drain system).
 * Creates a fixed-position SVG and manages dasharray geometry.
 * The RAF animation loop stays in the caller — behavior on full/empty differs per tool.
 */
export class ManaBar {
  readonly svg: SVGSVGElement
  private readonly rect: SVGRectElement
  private readonly grad: SVGLinearGradientElement
  private readonly gradientId: string
  private readonly glowColor: string

  constructor(opts: ManaBarOptions) {
    this.gradientId = opts.gradientId
    this.glowColor  = opts.glowColor ?? 'rgba(168,85,247,0.55)'
    const stops     = opts.stops ?? DEFAULT_STOPS
    const sw        = opts.strokeWidth ?? 2

    this.svg = document.createElementNS(NS, 'svg') as SVGSVGElement
    this.svg.style.cssText = 'position:fixed;pointer-events:none;overflow:visible;opacity:0;transition:opacity 0.12s'

    const defs = document.createElementNS(NS, 'defs')
    this.grad  = document.createElementNS(NS, 'linearGradient') as SVGLinearGradientElement
    this.grad.id = this.gradientId
    this.grad.setAttribute('gradientUnits', 'userSpaceOnUse')

    for (const [offset, color] of stops) {
      const s = document.createElementNS(NS, 'stop')
      s.setAttribute('offset', offset)
      s.setAttribute('stop-color', color)
      this.grad.appendChild(s)
    }
    defs.appendChild(this.grad)
    this.svg.appendChild(defs)

    this.rect = document.createElementNS(NS, 'rect') as SVGRectElement
    this.rect.setAttribute('fill',             'none')
    this.rect.setAttribute('stroke',           `url(#${this.gradientId})`)
    this.rect.setAttribute('stroke-width',     `${sw}`)
    this.rect.setAttribute('stroke-linecap',   'round')
    this.svg.appendChild(this.rect)
  }

  mount(parent: Element | ShadowRoot): void {
    parent.appendChild(this.svg)
  }

  unmount(): void {
    this.svg.parentNode?.removeChild(this.svg)
  }

  /** Update SVG geometry to wrap a DOMRect. Call before setProgress(). */
  update(target: DOMRect, pad = 4, rx = 3): void {
    const { left, top, width: w, height: h } = target

    this.svg.style.left   = `${left - pad}px`
    this.svg.style.top    = `${top  - pad}px`
    this.svg.style.width  = `${w + pad * 2}px`
    this.svg.style.height = `${h + pad * 2}px`

    this.grad.setAttribute('x1', `${pad}`)
    this.grad.setAttribute('y1', `${pad}`)
    this.grad.setAttribute('x2', `${pad + w}`)
    this.grad.setAttribute('y2', `${pad + h}`)

    this.rect.setAttribute('x',      `${pad}`)
    this.rect.setAttribute('y',      `${pad}`)
    this.rect.setAttribute('width',  `${w}`)
    this.rect.setAttribute('height', `${h}`)
    this.rect.setAttribute('rx',     `${rx}`)

    const P = 2 * (w + h)
    this.rect.setAttribute('stroke-dasharray', `${P}`)
    // Caller sets dashoffset via setProgress()
  }

  /** Set fill progress [0, 1]. 1 = full ring drawn. */
  setProgress(mana: number): void {
    const P = parseFloat(this.rect.getAttribute('stroke-dasharray') ?? '0')
    this.rect.setAttribute('stroke-dashoffset', `${P * (1 - mana)}`)
  }

  show(filter?: string): void {
    this.svg.style.opacity = '1'
    this.svg.style.filter = filter ?? `drop-shadow(0 0 4px ${this.glowColor})`
  }

  hide(): void {
    this.svg.style.opacity = '0'
  }
}
