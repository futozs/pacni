import type { Matrix } from '../encode'
import type { EyeShape, QrStyle } from '../style'

import { type Corners, circle, diamond, innerCorner, rect, roundRect, type Sink } from './path'

export const QUIET = 4
const DOT_RADIUS = 0.45
const ROUNDED_CORNER = 0.32
const STRIPE_WIDTH = 0.84
const DIAMOND_RADIUS = 0.62

export type Paint =
  | { kind: 'solid'; color: string }
  | { kind: 'linear'; from: string; to: string; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'radial'; from: string; to: string; cx: number; cy: number; r: number }

export interface Shape {
  paint: Paint
  draw(sink: Sink): void
}

export interface Label {
  text: string
  color: string
  x: number
  y: number
  size: number
}

export interface Scene {
  width: number
  height: number
  background: string | null
  radius: number
  shapes: Shape[]
  logo: { href: string; x: number; y: number; size: number } | null
  label: Label | null
}

const all = (r: number): Corners => [r, r, r, r]

function isEye(x: number, y: number, size: number): boolean {
  const left = x < 7
  const top = y < 7
  return (left && top) || (x >= size - 7 && top) || (left && y >= size - 7)
}

export function logoModules(size: number, fraction: number): number {
  const modules = Math.floor(size * fraction)
  return modules % 2 ? modules : modules - 1
}

type Cell = (x: number, y: number) => boolean

function drawRuns(s: Sink, size: number, on: Cell, vertical: boolean, emit: EmitRun) {
  for (let line = 0; line < size; line++) {
    let start = -1
    for (let at = 0; at <= size; at++) {
      const dark = at < size && (vertical ? on(line, at) : on(at, line))
      if (dark && start < 0) start = at
      if (!dark && start >= 0) {
        emit(s, line, start, at - start)
        start = -1
      }
    }
  }
}

type EmitRun = (s: Sink, line: number, start: number, length: number) => void

function drawInk(s: Sink, size: number, on: Cell) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const up = on(x, y - 1)
      const down = on(x, y + 1)
      const left = on(x - 1, y)
      const right = on(x + 1, y)
      if (on(x, y)) {
        const r = 0.5
        roundRect(s, x, y, 1, 1, [
          up || left ? 0 : r,
          up || right ? 0 : r,
          down || right ? 0 : r,
          down || left ? 0 : r,
        ])
      } else {
        const r = 0.36
        if (up && left && on(x - 1, y - 1)) innerCorner(s, x, y, 1, 1, r)
        if (up && right && on(x + 1, y - 1)) innerCorner(s, x + 1, y, -1, 1, r)
        if (down && right && on(x + 1, y + 1)) innerCorner(s, x + 1, y + 1, -1, -1, r)
        if (down && left && on(x - 1, y + 1)) innerCorner(s, x, y + 1, 1, -1, r)
      }
    }
  }
}

function drawDots(s: Sink, style: QrStyle, size: number, on: Cell) {
  const inset = (1 - STRIPE_WIDTH) / 2
  switch (style.dots) {
    case 'square':
      return drawRuns(s, size, on, false, (sink, y, x, length) => rect(sink, x, y, length, 1))
    case 'ink':
      return drawInk(s, size, on)
    case 'vertical':
      return drawRuns(s, size, on, true, (sink, x, y, length) =>
        roundRect(
          sink,
          x + inset,
          y + inset / 2,
          STRIPE_WIDTH,
          length - inset,
          all(STRIPE_WIDTH / 2),
        ),
      )
    case 'horizontal':
      return drawRuns(s, size, on, false, (sink, y, x, length) =>
        roundRect(
          sink,
          x + inset / 2,
          y + inset,
          length - inset,
          STRIPE_WIDTH,
          all(STRIPE_WIDTH / 2),
        ),
      )
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!on(x, y)) continue
      if (style.dots === 'dot') circle(s, x + 0.5, y + 0.5, DOT_RADIUS)
      else if (style.dots === 'diamond') diamond(s, x + 0.5, y + 0.5, DIAMOND_RADIUS)
      else roundRect(s, x + 0.02, y + 0.02, 0.96, 0.96, all(ROUNDED_CORNER))
    }
  }
}

// Measured with two decoders: a full circle frame and leaf corners above 0.35 stop reading on longer codes.
const FRAME_ROUNDNESS: Record<EyeShape, number> = {
  square: 0,
  rounded: 0.28,
  circle: 0.45,
  leaf: 0.33,
}
const BALL_ROUNDNESS: Record<EyeShape, number> = {
  square: 0,
  rounded: 0.28,
  circle: 0.5,
  leaf: 0.42,
}

function eyeCorners(
  shape: EyeShape,
  roundness: Record<EyeShape, number>,
  size: number,
  outward: Corners,
): Corners {
  const r = roundness[shape] * size
  return shape === 'leaf' ? (outward.map((flag) => flag * r) as Corners) : all(r)
}

function reversed(sink: Sink, x: number, y: number, size: number, corners: Corners) {
  const points: [string, number[]][] = []
  roundRect(
    {
      move: (...p) => points.push(['M', p]),
      line: (...p) => points.push(['L', p]),
      curve: (...p) => points.push(['C', p]),
      close: () => {},
    },
    x,
    y,
    size,
    size,
    corners,
  )
  const end = (index: number) => (points[index]?.[1] ?? []).slice(-2) as [number, number]
  sink.move(...end(points.length - 1))
  for (let i = points.length - 1; i > 0; i--) {
    const [kind, p] = points[i] as [string, number[]]
    const to = end(i - 1)
    if (kind === 'C') sink.curve(p[2] ?? 0, p[3] ?? 0, p[0] ?? 0, p[1] ?? 0, ...to)
    else sink.line(...to)
  }
  sink.close()
}

function drawEyes(s: Sink, style: QrStyle, size: number) {
  const eyes: [number, number, Corners][] = [
    [0, 0, [1, 0, 1, 0]],
    [size - 7, 0, [0, 1, 0, 1]],
    [0, size - 7, [0, 1, 0, 1]],
  ]
  for (const [x, y, outward] of eyes) {
    roundRect(s, x, y, 7, 7, eyeCorners(style.eyeFrame, FRAME_ROUNDNESS, 7, outward))
    reversed(s, x + 1, y + 1, 5, eyeCorners(style.eyeFrame, FRAME_ROUNDNESS, 5, outward))
    roundRect(s, x + 2, y + 2, 3, 3, eyeCorners(style.eyeBall, BALL_ROUNDNESS, 3, outward))
  }
}

const shifted = (sink: Sink, by: number): Sink => ({
  move: (x, y) => sink.move(x + by, y + by),
  line: (x, y) => sink.line(x + by, y + by),
  curve: (a, b, c, d, x, y) => sink.curve(a + by, b + by, c + by, d + by, x + by, y + by),
  close: () => sink.close(),
})

function inkPaint(style: QrStyle, size: number, offset: number): Paint {
  if (style.gradient === 'linear') {
    const end = offset + size
    return {
      kind: 'linear',
      from: style.ink,
      to: style.ink2,
      x1: offset,
      y1: offset,
      x2: end,
      y2: end,
    }
  }
  if (style.gradient === 'radial') {
    const center = offset + size / 2
    return {
      kind: 'radial',
      from: style.ink,
      to: style.ink2,
      cx: center,
      cy: center,
      r: size * 0.7,
    }
  }
  return { kind: 'solid', color: style.ink }
}

export function drawBackground(sink: Sink, scene: Scene) {
  roundRect(sink, 0, 0, scene.width, scene.height, all(scene.radius))
}

export function createScene(matrix: Matrix, style: QrStyle): Scene {
  const { size } = matrix
  const label = style.frame === 'none' ? '' : style.label.trim()
  const boxed = style.frame === 'box' && label !== ''
  const border = boxed ? Math.max(1, Math.round(size * 0.03)) : 0
  const offset = QUIET + border
  const square = size + offset * 2
  const band = label ? Math.round(size * 0.2) + 2 : 0
  const height = square + band

  const hole = style.logo ? logoModules(size, style.logoSize) : 0
  const holeStart = (size - hole) / 2
  const holeEnd = holeStart + hole
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size
  const on: Cell = (x, y) =>
    inside(x, y) &&
    !isEye(x, y, size) &&
    !(x >= holeStart && x < holeEnd && y >= holeStart && y < holeEnd) &&
    matrix.get(x, y)

  const radius = boxed ? square * 0.06 : 0
  const ink = inkPaint(style, size, offset)
  const shapes: Shape[] = []

  if (boxed) {
    shapes.push({
      paint: { kind: 'solid', color: style.ink },
      draw(sink) {
        roundRect(sink, 0, 0, square, height, all(radius))
        const inner = Math.max(0, radius - border)
        reversed(sink, border, border, square - border * 2, all(inner))
      },
    })
  }
  shapes.push(
    { paint: ink, draw: (sink) => drawDots(shifted(sink, offset), style, size, on) },
    {
      paint: style.eyeColor ? { kind: 'solid', color: style.eyeColor } : ink,
      draw: (sink) => drawEyes(shifted(sink, offset), style, size),
    },
  )

  const pad = hole ? 0.5 : 0
  return {
    width: square,
    height,
    background: style.transparent ? null : style.paper,
    radius,
    shapes,
    logo: style.logo
      ? {
          href: style.logo,
          x: offset + holeStart + pad,
          y: offset + holeStart + pad,
          size: hole - pad * 2,
        }
      : null,
    label: label
      ? {
          text: label,
          color: boxed ? (style.transparent ? '#ffffff' : style.paper) : style.ink,
          x: square / 2,
          y: square + band / 2 - (boxed ? border / 2 : QUIET / 2),
          size: Math.min(band * 0.62, (square * 0.86) / (label.length * 0.6)),
        }
      : null,
  }
}
