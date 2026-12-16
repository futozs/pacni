import { type Barcode, type BarcodeKind, createBarcode } from './barcode'
import { type EncodeOptions, encode, type Matrix, type Payload } from './encode'
import { createScene, type Scene } from './render/scene'
import { defaultStyle, plainStyle, type QrStyle, withReadableColors } from './style'

export interface Code {
  matrix: Matrix
  style: QrStyle
  scene: Scene
}

export interface PrintedBarcode {
  barcode: Barcode
  style: QrStyle
  scene: Scene
}

export type Printed = Code | PrintedBarcode

export function createCode(
  payload: Payload,
  style: QrStyle,
  options: { encoding?: EncodeOptions; plain?: boolean } = {},
): Code {
  const safe = options.plain ? plainStyle(style) : withReadableColors(style)
  const matrix = encode(payload, safe.logo ? { ...options.encoding, ecc: 'H' } : options.encoding)
  return { matrix, style: safe, scene: createScene(matrix, safe) }
}

export function createBarcodeCode(kind: BarcodeKind, digits: string): PrintedBarcode {
  const barcode = createBarcode(kind, digits)
  return { barcode, style: defaultStyle, scene: barcode.scene }
}
