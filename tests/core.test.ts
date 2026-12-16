import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { encode, MAX_BYTES, TooLongError } from '@/core/encode'
import { singlePage, toPdf } from '@/core/render/pdf'
import { createScene } from '@/core/render/scene'
import { escapeXml, toSvg } from '@/core/render/svg'
import {
  contrast,
  defaultStyle,
  LIMITS,
  lowestContrast,
  parseStyle,
  presets,
  withReadableColors,
} from '@/core/style'
import { readBytes, readText } from '@/core/verify'
import { render } from './raster'

describe('kódolás', () => {
  test('magyar, emoji és kínai szöveg együtt is hibátlan', () => {
    const text = 'Árvíztűrő tükörfúrógép 😎 漢字'
    expect(readText(render(text).image)).toBe(text)
  })

  test('minden bájt visszajön', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect(readBytes(render(bytes).image, 3000)).toEqual(bytes)
  })

  test('tetszőleges szöveg visszaolvasható', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', minLength: 1, maxLength: 80 }), (text) => {
        expect(readText(render(text).image)).toBe(text)
      }),
      { numRuns: 60 },
    )
  })

  test.each(['L', 'M', 'Q', 'H'] as const)('a legnagyobb méret %s szinten', (ecc) => {
    const full = new Uint8Array(MAX_BYTES[ecc]).fill(200)
    expect(encode(full, { ecc, exact: true }).size).toBe(177)
    expect(() =>
      encode(new Uint8Array(MAX_BYTES[ecc] + 1).fill(200), { ecc, exact: true }),
    ).toThrow(TooLongError)
  })

  test('a szabad helyet erősebb hibajavításra használja, nagyobb kód nélkül', () => {
    const plain = encode('https://futozs.hu', { exact: true })
    const upgraded = encode('https://futozs.hu')
    expect(upgraded.size).toBe(plain.size)
    expect('LMQH'.indexOf(upgraded.ecc)).toBeGreaterThanOrEqual('LMQH'.indexOf(plain.ecc))
  })
})

describe('stílus', () => {
  test('a kész minták kontrasztja elég nagy', () => {
    for (const { look } of presets) {
      expect(lowestContrast({ ...defaultStyle, ...look })).toBeGreaterThanOrEqual(LIMITS.contrast)
    }
  })

  test('olvashatatlan színpárból olvashatót csinál', () => {
    const color = fc
      .integer({ min: 0, max: 0xffffff })
      .map((value) => `#${value.toString(16).padStart(6, '0')}`)
    fc.assert(
      fc.property(color, color, color, fc.boolean(), (ink, ink2, paper, transparent) => {
        const fixed = withReadableColors({
          ...defaultStyle,
          ink,
          ink2,
          eyeColor: ink2,
          paper,
          transparent,
          gradient: 'linear',
        })
        expect(lowestContrast(fixed)).toBeGreaterThanOrEqual(LIMITS.contrast)
      }),
    )
  })

  test('ismeretlen vagy rosszindulatú stílusból biztonságos lesz', () => {
    expect(parseStyle(null)).toEqual(defaultStyle)
    expect(
      parseStyle({
        dots: 'x',
        ink: 'red"/><script>',
        logo: 'data:image/svg+xml;base64,AAAA',
        logoSize: 9,
        label: 'a'.repeat(99),
      }),
    ).toEqual({ ...defaultStyle, label: 'a'.repeat(LIMITS.labelLength) })
  })

  test('kontraszt', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
  })
})

describe('export', () => {
  const matrix = encode('https://futozs.hu')

  test('a felirat nem tud kitörni az SVG-ből', () => {
    const label = '</text><script>alert("1")</script>'
    const svg = toSvg(createScene(matrix, { ...defaultStyle, frame: 'text', label }))
    expect(svg).not.toContain('<script')
    expect(svg).toContain(escapeXml(label))
    expect(escapeXml('a\u0000b\u000bc')).toBe('abc')
  })

  test('a PDF kereszthivatkozásai pontosak', () => {
    const scene = createScene(matrix, { ...defaultStyle, gradient: 'linear', eyeColor: '#7a1f3d' })
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])
    const image = { jpeg, pixelWidth: 1, pixelHeight: 1, x: 5, y: 5, width: 3, height: 3 }
    const pdf = Buffer.from(toPdf([singlePage(scene, [image], 50)]))
    const text = pdf.toString('latin1')
    const start = Number(/startxref\n(\d+)/.exec(text)?.[1])
    expect(text.slice(start, start + 4)).toBe('xref')
    const entries = [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)]
    expect(entries).toHaveLength(5)
    entries.forEach((entry, index) => {
      expect(text.slice(Number(entry[1])).startsWith(`${index + 1} 0 obj`)).toBe(true)
    })
  })
})
