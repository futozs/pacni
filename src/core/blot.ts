const POINTS = 360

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

// Every blot has the same number of points, so clip-path can morph from one to the next.
export function blotPolygon(seed: string): string {
  const next = random(seed)
  const waves = [2, 3, 4].map((frequency) => ({
    frequency,
    phase: next() * Math.PI * 2,
    height: (0.04 + next() * 0.03) / frequency,
  }))
  const count = 9 + Math.floor(next() * 4)
  const turn = next() * Math.PI * 2
  const fingers = Array.from({ length: count }, (_, index) => ({
    angle: turn + ((index + (next() - 0.5) * 0.55) / count) * Math.PI * 2,
    reach: 0.03 + next() ** 2 * 0.24,
    width: 0.09 + next() * 0.07,
  }))
  const points = Array.from({ length: POINTS }, (_, index) => {
    const angle = (index / POINTS) * Math.PI * 2
    let radius = 0.73
    for (const wave of waves) radius += wave.height * Math.sin(wave.frequency * angle + wave.phase)
    for (const finger of fingers) {
      const distance = Math.atan2(Math.sin(angle - finger.angle), Math.cos(angle - finger.angle))
      radius += finger.reach * Math.exp(-((distance / finger.width) ** 2))
    }
    const r = (radius < 0.88 ? radius : 0.88 + 0.12 * Math.tanh((radius - 0.88) / 0.12)) * 50
    return `${(50 + r * Math.cos(angle)).toFixed(2)}% ${(50 + r * Math.sin(angle)).toFixed(2)}%`
  })
  return `polygon(${points.join(',')})`
}

export interface Drop {
  x: number
  y: number
  scale: number
}

export function blotDrops(seed: string, count: number): Drop[] {
  const next = random(`csepp${seed}`)
  const turn = next()
  return Array.from({ length: count }, (_, index) => {
    const angle = (turn + (index + next() * 0.6) / count) * Math.PI * 2
    const distance = 0.5 + next() * 0.08
    return {
      x: Math.max(-0.49, Math.min(0.49, Math.cos(angle) * distance)),
      y: Math.max(-0.49, Math.min(0.44, Math.sin(angle) * distance)),
      scale: 0.25 + next() ** 2 * 0.75,
    }
  })
}
