import { type Correction, correction, generate, mode } from 'lean-qr'
import { byteLength, utf8 } from './text'

export type Payload = string | Uint8Array
export type Ecc = 'L' | 'M' | 'Q' | 'H'

export interface Matrix {
  size: number
  ecc: Ecc
  get(x: number, y: number): boolean
}

export const MAX_BYTES: Record<Ecc, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 }

export class TooLongError extends Error {
  constructor(
    readonly bytes: number,
    readonly limit: number,
  ) {
    super(`${bytes} bytes do not fit, the limit is ${limit}`)
    this.name = 'TooLongError'
  }
}

export interface EncodeOptions {
  ecc?: Ecc
  exact?: boolean
  maxVersion?: number
}

const LEVELS: Ecc[] = ['L', 'M', 'Q', 'H']

export const payloadBytes = (payload: Payload) =>
  typeof payload === 'string' ? utf8(payload) : payload

export const payloadLength = (payload: Payload) =>
  typeof payload === 'string' ? byteLength(payload) : payload.length

// lean-qr's automatic mode mixes Shift-JIS into text, which decoders returned corrupted.
function toMode(payload: Payload) {
  if (typeof payload === 'string') {
    if (/^\d+$/.test(payload)) return mode.numeric(payload)
    if (/^[0-9A-Z $%*+\-./:]+$/.test(payload)) return mode.alphaNumeric(payload)
  }
  return mode.bytes(payloadBytes(payload))
}

export function encode(payload: Payload, options: EncodeOptions = {}): Matrix {
  const { ecc = 'M', exact = false, maxVersion = 40 } = options
  const data = toMode(payload)
  const floor = LEVELS.indexOf(ecc)
  const ceiling = exact ? floor : LEVELS.length - 1
  let best: Matrix | null = null

  for (let level = floor; level <= ceiling; level++) {
    const name = LEVELS[level] as Ecc
    const strength: Correction = correction[name]
    try {
      const code = generate(data, {
        minCorrectionLevel: strength,
        maxCorrectionLevel: strength,
        maxVersion,
      })
      if (best && code.size > best.size) break
      best = { size: code.size, ecc: name, get: (x, y) => code.get(x, y) }
    } catch {
      break
    }
  }

  if (!best) throw new TooLongError(payloadLength(payload), MAX_BYTES[ecc])
  return best
}

export const versionOf = (matrix: Pick<Matrix, 'size'>) => (matrix.size - 17) / 4
