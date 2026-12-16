import decodeQR from 'qr/decode.js'

export interface Pixels {
  data: Uint8ClampedArray
  width: number
  height: number
}

export interface Reading {
  clean: boolean
  rough: boolean
}

const latin1 = (bytes: Uint8Array) => {
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return text
}

const fromLatin1 = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0))

export function readBytes(image: Pixels, timeLimit = 500): Uint8Array | null {
  try {
    return fromLatin1(decodeQR(image, { textDecoder: latin1, timeLimit }))
  } catch {
    return null
  }
}

export function readText(image: Pixels): string | null {
  const bytes = readBytes(image, 300)
  if (!bytes) return null
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return latin1(bytes)
  }
}

const same = (a: Uint8Array | null, b: Uint8Array) =>
  a !== null && a.length === b.length && a.every((byte, index) => byte === b[index])

export function onWhite(image: Pixels): Pixels {
  const data = new Uint8ClampedArray(image.data)
  for (let at = 0; at < data.length; at += 4) {
    const alpha = (data[at + 3] ?? 255) / 255
    if (alpha === 1) continue
    for (let channel = at; channel < at + 3; channel++) {
      data[channel] = (data[channel] ?? 0) * alpha + 255 * (1 - alpha)
    }
    data[at + 3] = 255
  }
  return { ...image, data }
}

// Simulates a weak phone camera: small, tilted, blurred, noisy and low in contrast.
export function roughen(image: Pixels, modules: number, pixelsPerModule = 3.3): Pixels {
  const angle = (7 * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const ratio = modules / image.width
  const rows = image.height * ratio
  const width = Math.ceil((modules + 8) * pixelsPerModule)
  const height = Math.ceil((rows + 8) * pixelsPerModule)
  const data = new Uint8ClampedArray(width * height * 4)
  // Around the code the paper goes on in its own colour, so only the code is judged.
  const [paperR = 255, paperG = 255, paperB = 255] = image.data
  let seed = 7
  const noise = () => {
    seed = (seed * 16807) % 2147483647
    return (seed / 2147483647 - 0.5) * 36
  }
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let r = 0
      let g = 0
      let b = 0
      for (let sample = 0; sample < 16; sample++) {
        const u = (px + ((sample % 4) - 1.5) * 0.45 + 0.5 - width / 2) / pixelsPerModule
        const v = (py + ((sample >> 2) - 1.5) * 0.45 + 0.5 - height / 2) / pixelsPerModule
        const x = Math.floor((u * cos + v * sin + modules / 2) / ratio)
        const y = Math.floor((-u * sin + v * cos + rows / 2) / ratio)
        if (x < 0 || y < 0 || x >= image.width || y >= image.height) {
          r += paperR
          g += paperG
          b += paperB
          continue
        }
        const at = (y * image.width + x) * 4
        r += image.data[at] ?? 0
        g += image.data[at + 1] ?? 0
        b += image.data[at + 2] ?? 0
      }
      const grain = 30 + noise()
      const to = (py * width + px) * 4
      data[to] = (r / 16) * 0.78 + grain
      data[to + 1] = (g / 16) * 0.78 + grain
      data[to + 2] = (b / 16) * 0.78 + grain
      data[to + 3] = 255
    }
  }
  return { data, width, height }
}

export function verify(image: Pixels, modules: number, expected: Uint8Array): Reading {
  const opaque = onWhite(image)
  const clean = same(readBytes(opaque), expected)
  return { clean, rough: clean && same(readBytes(roughen(opaque, modules)), expected) }
}
