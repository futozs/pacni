import { drawDigit } from './render/digits'
import { rect } from './render/path'
import type { Scene } from './render/scene'

// Sizes and quiet zones follow the GS1 General Specifications, release 26.0, sections 5.2, 5.3
// and 5.12. The widths here are counted in units: one X-dimension for EAN and UPC, half for ITF-14.
export const BARCODES = ['ean13', 'ean8', 'upca', 'itf14'] as const
export type BarcodeKind = (typeof BARCODES)[number]

export const DIGITS: Record<BarcodeKind, number> = { ean13: 13, ean8: 8, upca: 12, itf14: 14 }

export interface Barcode {
  kind: BarcodeKind
  digits: string
  bars: boolean[]
  quiet: number
  scene: Scene
  widthMm: number
  magnifications: number[]
}

export class BarcodeError extends Error {}

export function checkDigit(digits: string): number {
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10
}

export function completeNumber(kind: BarcodeKind, text: string): string {
  const digits = text.replace(/[\s-]/g, '')
  const length = DIGITS[kind]
  if (!/^\d+$/.test(digits)) throw new BarcodeError('Csak számot írj be.')
  if (digits.length === length - 1) return digits + checkDigit(digits)
  if (digits.length !== length) {
    throw new BarcodeError(`${length} számjegy kell, most ${digits.length} van.`)
  }
  const expected = checkDigit(digits.slice(0, -1))
  if (Number(digits.at(-1)) !== expected) {
    throw new BarcodeError(`Hibás szám, az utolsó számjegynek ${expected} kellene lennie.`)
  }
  return digits
}

const SET_A = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
]
const flip = (code: string) => code.replace(/./g, (bit) => (bit === '1' ? '0' : '1'))
const SET_C = SET_A.map(flip)
const SET_B = SET_C.map((code) => [...code].reverse().join(''))
const PARITY = [
  'AAAAAA',
  'AABABB',
  'AABBAB',
  'AABBBA',
  'ABAABB',
  'ABBAAB',
  'ABBBAA',
  'ABABAB',
  'ABABBA',
  'ABBABA',
]
const GUARD = '101'
const CENTER = '01010'

const encodeDigits = (digits: string, set: string[]) =>
  [...digits].map((digit) => set[Number(digit)]).join('')

function ean13Bits(digits: string): string {
  const parity = PARITY[Number(digits[0])] ?? ''
  const left = [...digits.slice(1, 7)]
    .map((digit, index) => (parity[index] === 'A' ? SET_A : SET_B)[Number(digit)])
    .join('')
  return GUARD + left + CENTER + encodeDigits(digits.slice(7), SET_C) + GUARD
}

const ean8Bits = (digits: string) =>
  GUARD +
  encodeDigits(digits.slice(0, 4), SET_A) +
  CENTER +
  encodeDigits(digits.slice(4), SET_C) +
  GUARD

const WIDE = [
  '00110',
  '10001',
  '01001',
  '11000',
  '00101',
  '10100',
  '01100',
  '00011',
  '10010',
  '01010',
]
const NARROW_UNITS = 2
const WIDE_UNITS = 5

function itfBits(digits: string): string {
  const bar = (wide: boolean) => '1'.repeat(wide ? WIDE_UNITS : NARROW_UNITS)
  const space = (wide: boolean) => '0'.repeat(wide ? WIDE_UNITS : NARROW_UNITS)
  let bits = bar(false) + space(false) + bar(false) + space(false)
  for (let i = 0; i < digits.length; i += 2) {
    const bars = WIDE[Number(digits[i])] ?? ''
    const spaces = WIDE[Number(digits[i + 1])] ?? ''
    for (let j = 0; j < 5; j++) bits += bar(bars[j] === '1') + space(spaces[j] === '1')
  }
  return bits + bar(true) + space(false) + bar(false)
}

interface Plan {
  bits: string
  quietLeft: number
  quietRight: number
  barHeight: number
  unitMm: number
  magnifications: number[]
  long(index: number): boolean
  labels: { text: string; from: number; to: number }[]
}

const TOP = 3
const GUARD_DROP = 5
const DIGIT_HEIGHT = 8
const DIGIT_GAP = 1.5
const BEARER = 4

const EAN_SIZES = [0.8, 1, 1.5, 2]
const between = (from: number, to: number) => (index: number) => index >= from && index < to

function plan(kind: BarcodeKind, digits: string): Plan {
  const ean = { unitMm: 0.33, magnifications: EAN_SIZES }
  if (kind === 'ean8') {
    const left = between(3, 31)
    const right = between(36, 64)
    return {
      ...ean,
      bits: ean8Bits(digits),
      quietLeft: 7,
      quietRight: 7,
      barHeight: 18.23 / 0.33,
      long: (index) => !left(index) && !right(index),
      labels: [
        { text: digits.slice(0, 4), from: 3, to: 31 },
        { text: digits.slice(4), from: 36, to: 64 },
      ],
    }
  }
  if (kind === 'itf14') {
    const bits = itfBits(digits)
    return {
      bits,
      quietLeft: 20,
      quietRight: 20,
      barHeight: 31.75 / 0.508,
      unitMm: 0.508,
      // Smaller ones would fall under the minimum bar height of 31.75 mm.
      magnifications: [1],
      long: () => false,
      labels: [{ text: digits, from: 30, to: bits.length - 30 }],
    }
  }
  if (kind === 'upca') {
    const left = between(10, 45)
    const right = between(50, 85)
    return {
      ...ean,
      bits: ean13Bits(`0${digits}`),
      quietLeft: 9,
      quietRight: 9,
      barHeight: 22.85 / 0.33,
      long: (index) => !left(index) && !right(index),
      labels: [
        { text: digits.slice(0, 1), from: -9, to: -1 },
        { text: digits.slice(1, 6), from: 10, to: 45 },
        { text: digits.slice(6, 11), from: 50, to: 85 },
        { text: digits.slice(11), from: 96, to: 104 },
      ],
    }
  }
  const left = between(3, 45)
  const right = between(50, 92)
  return {
    ...ean,
    bits: ean13Bits(digits),
    quietLeft: 11,
    quietRight: 7,
    barHeight: 22.85 / 0.33,
    long: (index) => !left(index) && !right(index),
    labels: [
      { text: digits.slice(0, 1), from: -10, to: -2 },
      { text: digits.slice(1, 7), from: 3, to: 45 },
      { text: digits.slice(7), from: 50, to: 92 },
    ],
  }
}

export function createBarcode(kind: BarcodeKind, number: string): Barcode {
  const digits = completeNumber(kind, number)
  const { bits, quietLeft, quietRight, unitMm, magnifications, long, labels, ...rest } = plan(
    kind,
    digits,
  )
  // Whole units keep every edge on a pixel boundary. Rounding up never goes below the standard.
  const barHeight = Math.ceil(rest.barHeight)
  const bearer = kind === 'itf14' ? BEARER : 0
  const width = quietLeft + bits.length + quietRight
  const barTop = TOP + bearer
  const digitTop = barTop + barHeight + bearer + DIGIT_GAP
  const black = { kind: 'solid', color: '#000000' } as const
  const bars = [...bits].map((bit) => bit === '1')

  return {
    kind,
    digits,
    bars,
    quiet: quietLeft,
    widthMm: width * unitMm,
    magnifications,
    scene: {
      width,
      height: Math.ceil(digitTop + DIGIT_HEIGHT + TOP),
      background: '#ffffff',
      radius: 0,
      frameShapes: 0,
      logo: null,
      label: null,
      shapes: [
        {
          paint: black,
          draw(sink) {
            for (let start = 0; start < bars.length; start++) {
              if (!bars[start]) continue
              let end = start
              while (bars[end + 1]) end++
              const height = barHeight + (long(start) ? GUARD_DROP : 0)
              rect(sink, quietLeft + start, barTop, end - start + 1, height)
              start = end
            }
            if (bearer) {
              rect(sink, 0, TOP, width, bearer)
              rect(sink, 0, barTop + barHeight, width, bearer)
            }
          },
        },
        {
          paint: black,
          draw(sink) {
            for (const { text, from, to } of labels) {
              const step = (to - from) / text.length
              ;[...text].forEach((digit, index) => {
                const center = quietLeft + from + step * (index + 0.5)
                drawDigit(sink, digit, center, digitTop, DIGIT_HEIGHT)
              })
            }
          },
        },
      ],
    },
  }
}

// Reads the bars back from the rendered pixels, along a line through their middle.
export function readsBack(
  { bars, quiet, scene }: Barcode,
  image: { data: Uint8ClampedArray; width: number; height: number },
): boolean {
  const scale = image.width / scene.width
  const row = Math.floor(image.height * 0.4) * image.width
  return Array.from({ length: scene.width }, (_, unit) => {
    const column = Math.floor((unit + 0.5) * scale)
    const dark = (image.data[(row + column) * 4] ?? 255) < 128
    return dark === (bars[unit - quiet] ?? false)
  }).every(Boolean)
}
