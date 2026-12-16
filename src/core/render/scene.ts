import type { Matrix } from '../encode'
import type { EyeShape, QrStyle } from '../style'

import {
  type Corners,
  circle,
  diamond,
  heart,
  innerCorner,
  rect,
  roundRect,
  type Sink,
  star,
  triangle,
} from './path'

export const QUIET = 4
const DOT_RADIUS = 0.45
const ROUNDED_CORNER = 0.32
const STRIPE_WIDTH = 0.84
const DIAMOND_RADIUS = 0.62
const STAR_RADIUS = 0.62
const HEART_RADIUS = 0.5
const LEAF_CORNER = 0.5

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
  frameShapes: number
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
  const leaf: Corners = [LEAF_CORNER, 0, LEAF_CORNER, 0]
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
      else if (style.dots === 'star') star(s, x + 0.5, y + 0.52, STAR_RADIUS)
      else if (style.dots === 'heart') heart(s, x + 0.5, y + 0.5, HEART_RADIUS)
      else if (style.dots === 'leaf') roundRect(s, x, y, 1, 1, leaf)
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
  drop: 0.33,
}
const BALL_ROUNDNESS: Record<EyeShape, number> = {
  square: 0,
  rounded: 0.28,
  circle: 0.5,
  leaf: 0.42,
  drop: 0.5,
}

const OUTWARD = 1
const INWARD = 2

function eyeCorners(
  shape: EyeShape,
  roundness: Record<EyeShape, number>,
  size: number,
  outward: Corners,
): Corners {
  const r = roundness[shape] * size
  if (shape === 'leaf') return outward.map((flag) => (flag ? r : 0)) as Corners
  if (shape === 'drop') return outward.map((flag) => (flag === INWARD ? 0 : r)) as Corners
  return all(r)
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
    [0, 0, [OUTWARD, 0, INWARD, 0]],
    [size - 7, 0, [0, OUTWARD, 0, INWARD]],
    [0, size - 7, [0, INWARD, 0, OUTWARD]],
  ]
  for (const [x, y, outward] of eyes) {
    roundRect(s, x, y, 7, 7, eyeCorners(style.eyeFrame, FRAME_ROUNDNESS, 7, outward))
    reversed(s, x + 1, y + 1, 5, eyeCorners(style.eyeFrame, FRAME_ROUNDNESS, 5, outward))
    roundRect(s, x + 2, y + 2, 3, 3, eyeCorners(style.eyeBall, BALL_ROUNDNESS, 3, outward))
  }
}

const shifted = (sink: Sink, dx: number, dy: number): Sink => ({
  move: (x, y) => sink.move(x + dx, y + dy),
  line: (x, y) => sink.line(x + dx, y + dy),
  curve: (a, b, c, d, x, y) => sink.curve(a + dx, b + dy, c + dx, d + dy, x + dx, y + dy),
  close: () => sink.close(),
})

function inkPaint(style: QrStyle, size: number, left: number, top: number): Paint {
  const colors = { from: style.ink, to: style.ink2 }
  if (style.gradient === 'linear') {
    return { kind: 'linear', ...colors, x1: left, y1: top, x2: left + size, y2: top + size }
  }
  if (style.gradient === 'radial') {
    const half = size / 2
    return { kind: 'radial', ...colors, cx: left + half, cy: top + half, r: size * 0.7 }
  }
  return { kind: 'solid', color: style.ink }
}

interface Frame {
  left: number
  top: number
  width: number
  height: number
  radius: number
  label: Omit<Label, 'text'> | null
  draw: ((sink: Sink) => void) | null
}

const BUBBLE_TIP = 1
const CORNER_GAP = 1.5

function layoutFrame(style: QrStyle, size: number, text: string): Frame {
  const shape = style.frame === 'corners' || text ? style.frame : 'none'
  const line = Math.max(1, Math.round(size * 0.03))
  const border = shape === 'box' ? line : shape === 'corners' ? CORNER_GAP + line : 0
  const left = QUIET + border
  const square = size + left * 2
  const band = text ? Math.round(size * 0.2) + 2 : 0
  const top = shape === 'top' ? left + band - QUIET / 2 : left
  const height = shape === 'top' ? square + band - QUIET / 2 : square + band
  const light = style.transparent ? '#ffffff' : style.paper
  const radius = shape === 'box' ? square * 0.06 : 0
  const fontSize = Math.min(band * 0.62, (square * 0.84) / (text.length * 0.6))

  const middle = () => {
    if (shape === 'top') return band / 2 + QUIET / 4
    if (shape === 'box') return square + band / 2 - border / 2
    if (shape === 'bubble') return square + (band - CORNER_GAP) / 2
    return square + band / 2 - QUIET / 2
  }

  const frames: Partial<Record<typeof shape, (sink: Sink) => void>> = {
    box(sink) {
      roundRect(sink, 0, 0, square, height, all(radius))
      reversed(sink, border, border, square - border * 2, all(Math.max(0, radius - border)))
    },
    bubble(sink) {
      const body = band - CORNER_GAP
      const half = square / 2
      const inset = QUIET / 2
      triangle(
        sink,
        [half, square - BUBBLE_TIP],
        [half + 2, square + 0.5],
        [half - 2, square + 0.5],
      )
      roundRect(sink, inset, square, square - inset * 2, body, all(body * 0.28))
    },
    corners(sink) {
      const arm = size * 0.22
      const near = CORNER_GAP
      const far = square - CORNER_GAP
      for (const [x, dx] of [
        [near, 1],
        [far, -1],
      ] as const) {
        for (const [y, dy] of [
          [near, 1],
          [far, -1],
        ] as const) {
          rect(sink, Math.min(x, x + dx * arm), Math.min(y, y + dy * line), arm, line)
          rect(sink, Math.min(x, x + dx * line), Math.min(y, y + dy * arm), line, arm)
        }
      }
    },
  }

  return {
    left,
    top,
    width: square,
    height,
    radius,
    label: text
      ? {
          color: shape === 'box' || shape === 'bubble' ? light : style.ink,
          x: square / 2,
          y: middle(),
          size: fontSize,
        }
      : null,
    draw: frames[shape] ?? null,
  }
}

export function drawBackground(sink: Sink, scene: Scene) {
  roundRect(sink, 0, 0, scene.width, scene.height, all(scene.radius))
}

export function createScene(matrix: Matrix, style: QrStyle): Scene {
  const { size } = matrix
  const text = style.frame === 'none' ? '' : style.label.trim()
  const frame = layoutFrame(style, size, text)
  const { left, top } = frame

  const hole = style.logo ? logoModules(size, style.logoSize) : 0
  const holeStart = (size - hole) / 2
  const holeEnd = holeStart + hole
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size
  const on: Cell = (x, y) =>
    inside(x, y) &&
    !isEye(x, y, size) &&
    !(x >= holeStart && x < holeEnd && y >= holeStart && y < holeEnd) &&
    matrix.get(x, y)

  const ink = inkPaint(style, size, left, top)
  const frameShapes: Shape[] = frame.draw
    ? [{ paint: { kind: 'solid', color: style.ink }, draw: frame.draw }]
    : []
  const pad = hole ? 0.5 : 0

  return {
    width: frame.width,
    height: frame.height,
    background: style.transparent ? null : style.paper,
    radius: frame.radius,
    frameShapes: frameShapes.length,
    shapes: [
      ...frameShapes,
      { paint: ink, draw: (sink) => drawDots(shifted(sink, left, top), style, size, on) },
      {
        paint: style.eyeColor ? { kind: 'solid', color: style.eyeColor } : ink,
        draw: (sink) => drawEyes(shifted(sink, left, top), style, size),
      },
    ],
    logo: style.logo
      ? {
          href: style.logo,
          x: left + holeStart + pad,
          y: top + holeStart + pad,
          size: hole - pad * 2,
        }
      : null,
    label: frame.label && { ...frame.label, text },
  }
}
