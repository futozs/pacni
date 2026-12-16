const POINTS = 168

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
  const waves = [2, 3, 4, 5].map((frequency) => ({
    frequency,
    phase: next() * Math.PI * 2,
    height: (0.05 + next() * 0.035) / (frequency * 0.6),
  }))
  const fingers = Array.from({ length: 5 + Math.floor(next() * 3) }, () => ({
    angle: next() * Math.PI * 2,
    reach: 0.06 + next() * 0.15,
    width: 0.07 + next() * 0.07,
  }))
  const points = Array.from({ length: POINTS }, (_, index) => {
    const angle = (index / POINTS) * Math.PI * 2
    let radius = 0.8
    for (const wave of waves) radius += wave.height * Math.sin(wave.frequency * angle + wave.phase)
    for (const finger of fingers) {
      const distance = Math.atan2(Math.sin(angle - finger.angle), Math.cos(angle - finger.angle))
      radius += finger.reach * Math.exp(-((distance / finger.width) ** 2))
    }
    const r = Math.min(radius, 1) * 50
    return `${(50 + r * Math.cos(angle)).toFixed(2)}% ${(50 + r * Math.sin(angle)).toFixed(2)}%`
  })
  return `polygon(${points.join(',')})`
}
