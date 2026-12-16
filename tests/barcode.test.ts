import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { type ReaderOptions, readBarcodes } from 'zxing-wasm/reader'
import {
  BARCODES,
  type BarcodeKind,
  checkDigit,
  completeNumber,
  createBarcode,
  DIGITS,
  readsBack,
} from '@/core/barcode'
import { toSvg } from '@/core/render/svg'
import type { Pixels } from '@/core/verify'
import { rasterize } from './raster'

const FORMATS = {
  ean13: 'EAN13',
  ean8: 'EAN8',
  upca: 'UPCA',
  itf14: 'ITF14',
} as const satisfies Record<BarcodeKind, NonNullable<ReaderOptions['formats']>[number]>

const scan = async (image: Pixels, kind: BarcodeKind) => {
  const found = await readBarcodes(image as ImageData, { formats: [FORMATS[kind]] })
  // UPC-A is an EAN-13 that starts with 0, and the reader reports it that way.
  return found.map(({ text }) => (kind === 'upca' ? text.replace(/^0(?=\d{12}$)/, '') : text))
}

// A blurred, noisy, grey picture, as from a cheap camera.
function weaken({ data, width, height }: Pixels): Pixels {
  const result = new Uint8ClampedArray(data.length)
  let seed = 11
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      for (let dx = -1; dx <= 1; dx++) {
        sum += data[(y * width + Math.min(width - 1, Math.max(0, x + dx))) * 4] ?? 255
      }
      seed = (seed * 16807) % 2147483647
      const value = 60 + (sum / 3) * 0.5 + ((seed % 21) - 10)
      const at = (y * width + x) * 4
      result.set([value, value, value, 255], at)
    }
  }
  return { data: result, width, height }
}

describe.each(BARCODES)('%s', (kind) => {
  test('független olvasó minden számot visszaad, gyenge képről is', async () => {
    const number = fc
      .array(fc.integer({ min: 0, max: 9 }), {
        minLength: DIGITS[kind] - 1,
        maxLength: DIGITS[kind] - 1,
      })
      .map((digits) => digits.join(''))
    await fc.assert(
      fc.asyncProperty(number, async (digits) => {
        const barcode = createBarcode(kind, digits)
        const image = rasterize(toSvg(barcode.scene, 3))
        expect(barcode.digits).toBe(digits + checkDigit(digits))
        expect(readsBack(barcode, image)).toBe(true)
        expect(await scan(image, kind)).toEqual([barcode.digits])
        expect(await scan(weaken(image), kind)).toEqual([barcode.digits])
      }),
      { numRuns: 40 },
    )
  })
})

test('a névleges méret a GS1-szabvány szerinti', () => {
  expect(createBarcode('ean13', '5901234123457').widthMm).toBeCloseTo(37.29, 2)
  expect(createBarcode('ean8', '9638507').widthMm).toBeCloseTo(26.73, 2)
  expect(createBarcode('upca', '03600029145').widthMm).toBeCloseTo(37.29, 2)
  expect(createBarcode('itf14', '1540014128876').widthMm).toBeCloseTo(142.75, 1)
})

test('az ellenőrző számot kiszámolja, a hibásat visszautasítja', () => {
  expect(completeNumber('ean13', '590 1234-12345')).toBe('5901234123457')
  expect(completeNumber('upca', '03600029145')).toBe('036000291452')
  expect(completeNumber('itf14', '1540014128876')).toBe('15400141288763')
  expect(() => completeNumber('ean13', '5901234123458')).toThrow('7 kellene')
  expect(() => completeNumber('ean13', '12345')).toThrow('13 számjegy')
  expect(() => completeNumber('ean8', 'abc')).toThrow('Csak számot')
})

test('a saját ellenőrzés észreveszi a sérült vonalkódot', () => {
  const barcode = createBarcode('ean13', '5901234123457')
  const image = rasterize(toSvg(barcode.scene, 4))
  const unit = 30
  for (let at = 0; at < image.data.length; at += 4) {
    if (Math.floor(((at / 4) % image.width) / 4) !== unit) continue
    const color = barcode.bars[unit - barcode.quiet] ? 255 : 0
    image.data.fill(color, at, at + 3)
  }
  expect(readsBack(barcode, image)).toBe(false)
})
