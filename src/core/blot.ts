const POINTS = 360
const ROUNDNESS = 3.4
const MARGIN = 1.36
const SOFT_EDGE = 0.44

function random(seed: string) {
  let state = 2166136261
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619)
  }
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507)
    state = Math.imul(state ^ (state >>> 13), 3266489909)
    state ^= state >>> 16
    return (state >>> 0) / 4294967296
  }
}

export interface Extent {
  halfWidth: number
  halfHeight: number
}

const CARD_DIAGONAL = 0.86
const SMALLEST = 0.4
const LARGEST = 0.6

// The card grows with the number of modules, but its corners always stay under the ink.
export function cardWidth(modules: number, aspect: number): number {
  const share = Math.sqrt(Math.max(0, modules - 21) / 156)
  const width = SMALLEST + (LARGEST - SMALLEST) * share
  return Math.min(width, CARD_DIAGONAL / Math.hypot(1, aspect))
}

function edge(angle: number, { halfWidth, halfHeight }: Extent): number {
  const x = Math.abs(Math.cos(angle)) / (halfWidth * MARGIN)
  const y = Math.abs(Math.sin(angle)) / (halfHeight * MARGIN)
  return (x ** ROUNDNESS + y ** ROUNDNESS) ** (-1 / ROUNDNESS)
}

const softLimit = (radius: number) => {
  const room = 0.5 - SOFT_EDGE
  return radius < SOFT_EDGE ? radius : SOFT_EDGE + room * Math.tanh((radius - SOFT_EDGE) / room)
}

export function blotPoints(seed: string, extent: Extent): [number, number][] {
  const next = random(seed)
  const waves = [2, 3, 4].map((frequency) => ({
    frequency,
    phase: next() * Math.PI * 2,
    height: (0.03 + next() * 0.03) / frequency,
  }))
  const count = 9 + Math.floor(next() * 4)
  const turn = next() * Math.PI * 2
  const fingers = Array.from({ length: count }, (_, index) => ({
    angle: turn + ((index + (next() - 0.5) * 0.55) / count) * Math.PI * 2,
    reach: 0.03 + next() ** 2 * 0.36,
    width: 0.09 + next() * 0.07,
  }))
  return Array.from({ length: POINTS }, (_, index) => {
    const angle = (index / POINTS) * Math.PI * 2
    let growth = 1
    for (const wave of waves) growth += wave.height * Math.sin(wave.frequency * angle + wave.phase)
    for (const finger of fingers) {
      const distance = Math.atan2(Math.sin(angle - finger.angle), Math.cos(angle - finger.angle))
      growth += finger.reach * Math.exp(-((distance / finger.width) ** 2))
    }
    const radius = softLimit(edge(angle, extent) * growth)
    return [0.5 + radius * Math.cos(angle), 0.5 + radius * Math.sin(angle)]
  })
}

// Every blot has the same number of points, so clip-path can morph from one to the next.
export const blotPolygon = (seed: string, extent: Extent) =>
  `polygon(${blotPoints(seed, extent)
    .map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`)
    .join(',')})`

export interface Drop {
  x: number
  y: number
  scale: number
}

export function blotDrops(seed: string, extent: Extent, count: number): Drop[] {
  const next = random(`csepp${seed}`)
  const turn = next()
  return Array.from({ length: count }, (_, index) => {
    const angle = (turn + (index + next() * 0.6) / count) * Math.PI * 2
    const distance = Math.min(0.5, edge(angle, extent) * (1.22 + next() * 0.16))
    return {
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      scale: 0.25 + next() ** 2 * 0.75,
    }
  })
}
