import { Resvg } from '@resvg/resvg-js'
import { type ReaderOptions, readBarcodes } from 'zxing-wasm/reader'
import { createCode } from '@/core/create'
import type { EncodeOptions, Payload } from '@/core/encode'
import { payloadBytes } from '@/core/encode'
import { toSvg } from '@/core/render/svg'
import { defaultStyle, type QrStyle } from '@/core/style'
import { onWhite, type Pixels, readBytes, roughen } from '@/core/verify'

export function rasterize(svg: string): Pixels {
  const image = new Resvg(svg, { font: { loadSystemFonts: false } }).render()
  return onWhite({
    data: new Uint8ClampedArray(image.pixels),
    width: image.width,
    height: image.height,
  })
}

export function render(
  payload: Payload,
  style: Partial<QrStyle> = {},
  options: { encoding?: EncodeOptions; plain?: boolean } = {},
  scale = 8,
) {
  const code = createCode(payload, { ...defaultStyle, ...style }, options)
  const svg = toSvg(code.scene, scale)
  return { ...code, svg, image: rasterize(svg) }
}

const zxingOptions: ReaderOptions = { formats: ['QRCode'], tryInvert: false }

export async function zxing(image: Pixels): Promise<Uint8Array | null> {
  const opaque = new Uint8ClampedArray(image.data)
  const [result] = await readBarcodes(
    { data: opaque, width: image.width, height: image.height, colorSpace: 'srgb' } as ImageData,
    zxingOptions,
  )
  return result?.isValid ? result.bytes : null
}

export async function readers(image: Pixels, modules: number, payload: Payload) {
  const expected = Buffer.from(payloadBytes(payload))
  const matches = (bytes: Uint8Array | null) =>
    bytes !== null && expected.equals(Buffer.from(bytes))
  const rough = roughen(image, modules)
  return {
    qrClean: matches(readBytes(image, 3000)),
    qrRough: matches(readBytes(rough, 3000)),
    zxingClean: matches(await zxing(image)),
    zxingRough: matches(await zxing(rough)),
  }
}
