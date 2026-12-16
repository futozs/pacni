import { createBarcodeCode, createCode, type Printed } from '@/core/create'
import { type Payload, payloadLength, TooLongError } from '@/core/encode'
import type { Resolved } from '@/core/source'
import { defaultStyle, type QrStyle } from '@/core/style'
import { svgFor } from '@/lib/export'

type Ready = Extract<Resolved, { status: 'ready' }>

export type Made = { code: Printed } | { tooLong: string }

const overflow = (payload: Payload, error: TooLongError) => {
  const letters = typeof payload === 'string' ? [...payload].length : payload.length
  const perLetter = payloadLength(payload) / letters
  return Math.ceil((error.bytes - error.limit) / perLetter)
}

export function makeCode(source: Ready, style: QrStyle): Made {
  const { payload, encoding, plain, barcode } = source
  if (barcode && typeof payload === 'string') return { code: createBarcodeCode(barcode, payload) }
  const attempts = encoding || style.logo ? [encoding] : [undefined, { ecc: 'L' as const }]
  let failure: TooLongError | null = null
  for (const options of attempts) {
    try {
      return { code: createCode(payload, style, { encoding: options, plain }) }
    } catch (error) {
      if (!(error instanceof TooLongError)) throw error
      failure = error
    }
  }
  if (!failure) throw new Error('unreachable')
  if (style.logo && !plain) {
    return {
      tooLong: 'Logóval ennyi adat nem fér el.',
    }
  }
  const count = overflow(payload, failure)
  return {
    tooLong:
      count > 0 ? `Túl hosszú, rövidítsd legalább ${count} karakterrel.` : 'Túl hosszú, rövidítsd.',
  }
}

const SAMPLE = 'PACNI'

export const svgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`

export function sampleUrl(style: Partial<QrStyle>, crop?: string): string {
  const { scene } = createCode(SAMPLE, { ...defaultStyle, ...style })
  const svg = svgFor(scene, 300)
  return svgUrl(
    crop
      ? svg.replace(
          /viewBox="[^"]*" width="[^"]*" height="[^"]*"/,
          `viewBox="${crop}" width="180" height="180"`,
        )
      : svg,
  )
}
