export interface Sink {
  move(x: number, y: number): void
  line(x: number, y: number): void
  curve(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void
  close(): void
}

const KAPPA = 0.5523

export type Corners = [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number]

export function rect(s: Sink, x: number, y: number, w: number, h: number) {
  s.move(x, y)
  s.line(x + w, y)
  s.line(x + w, y + h)
  s.line(x, y + h)
  s.close()
}

export function roundRect(s: Sink, x: number, y: number, w: number, h: number, corners: Corners) {
  const [tl, tr, br, bl] = corners
  const right = x + w
  const bottom = y + h
  const k = 1 - KAPPA
  s.move(x + tl, y)
  s.line(right - tr, y)
  if (tr) s.curve(right - tr * k, y, right, y + tr * k, right, y + tr)
  s.line(right, bottom - br)
  if (br) s.curve(right, bottom - br * k, right - br * k, bottom, right - br, bottom)
  s.line(x + bl, bottom)
  if (bl) s.curve(x + bl * k, bottom, x, bottom - bl * k, x, bottom - bl)
  s.line(x, y + tl)
  if (tl) s.curve(x, y + tl * k, x + tl * k, y, x + tl, y)
  s.close()
}

export function circle(s: Sink, cx: number, cy: number, r: number) {
  roundRect(s, cx - r, cy - r, r * 2, r * 2, [r, r, r, r])
}

export function diamond(s: Sink, cx: number, cy: number, r: number) {
  s.move(cx, cy - r)
  s.line(cx + r, cy)
  s.line(cx, cy + r)
  s.line(cx - r, cy)
  s.close()
}

function polygonPath(s: Sink, points: [number, number][]) {
  points.forEach(([x, y], index) => {
    if (index) s.line(x, y)
    else s.move(x, y)
  })
  s.close()
}

export function star(s: Sink, cx: number, cy: number, r: number) {
  polygonPath(
    s,
    Array.from({ length: 10 }, (_, index) => {
      const angle = (index / 10) * Math.PI * 2 - Math.PI / 2
      const radius = index % 2 ? r * 0.62 : r
      return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
    }),
  )
}

export function heart(s: Sink, cx: number, cy: number, r: number) {
  s.move(cx, cy + r)
  s.curve(cx - r * 0.5, cy + r * 0.55, cx - r * 1.1, cy + r * 0.15, cx - r * 1.1, cy - r * 0.3)
  s.curve(cx - r * 1.1, cy - r * 1.05, cx - r * 0.2, cy - r * 1.15, cx, cy - r * 0.55)
  s.curve(cx + r * 0.2, cy - r * 1.15, cx + r * 1.1, cy - r * 1.05, cx + r * 1.1, cy - r * 0.3)
  s.curve(cx + r * 1.1, cy + r * 0.15, cx + r * 0.5, cy + r * 0.55, cx, cy + r)
  s.close()
}

export function triangle(s: Sink, a: [number, number], b: [number, number], c: [number, number]) {
  polygonPath(s, [a, b, c])
}

export function innerCorner(s: Sink, x: number, y: number, dx: number, dy: number, r: number) {
  const k = 1 - KAPPA
  s.move(x, y)
  s.line(x + dx * r, y)
  s.curve(x + dx * r * k, y, x, y + dy * r * k, x, y + dy * r)
  s.close()
}

const round = (value: number) => Math.round(value * 1000) / 1000

export class TextSink implements Sink {
  private parts: string[] = []

  constructor(private readonly format: 'svg' | 'pdf') {}

  private push(operator: string, ...values: number[]) {
    const numbers = values.map(round).join(' ')
    this.parts.push(
      this.format === 'svg' ? `${operator}${numbers}` : `${numbers} ${operator.toLowerCase()}\n`,
    )
  }

  move(x: number, y: number) {
    this.push('M', x, y)
  }

  line(x: number, y: number) {
    this.push('L', x, y)
  }

  curve(x1: number, y1: number, x2: number, y2: number, x: number, y: number) {
    this.push('C', x1, y1, x2, y2, x, y)
  }

  close() {
    this.parts.push(this.format === 'svg' ? 'Z' : 'h\n')
  }

  toString() {
    return this.parts.join('')
  }
}
