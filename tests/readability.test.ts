import { describe, expect, test } from 'vitest'
import { DOTS, EYES, LIMITS, presets, type QrStyle } from '@/core/style'
import { readers, render } from './raster'

// 64×64 solid red PNG, the worst case for a logo: it hides everything under it.
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='

const payloads = {
  short: 'https://futozs.hu',
  medium: 'WIFI:T:WPA;S:Kovács család;P:árvíztűrő tükörfúrógép;;',
  long: `https://pelda.hu/${'egy-elég-hosszú-cím/'.repeat(9)}`,
}

const everyReader = { qrClean: true, qrRough: true, zxingClean: true, zxingRough: true }

const check = async (payload: string, style: Partial<QrStyle>) => {
  const { image, scene } = render(payload, style)
  expect(await readers(image, scene.width, payload)).toEqual(everyReader)
}

describe.each(Object.entries(payloads))('%s adat, gyenge kamerával is', (_, payload) => {
  test.each(DOTS)('pontok: %s', (dots) => check(payload, { dots }))

  test.each(EYES)('sarokszem: %s', (eye) =>
    check(payload, { eyeFrame: eye, eyeBall: eye, dots: 'dot' }),
  )

  test.each(presets.map((preset) => [preset.id, preset.look] as const))('minta: %s', (_id, look) =>
    check(payload, look),
  )

  test.each(DOTS)('a legnagyobb logóval: %s', (dots) =>
    check(payload, { dots, logo: LOGO, logoSize: LIMITS.logoMax }),
  )

  test.each(['text', 'box'] as const)('kerettel: %s', (frame) =>
    check(payload, { frame, label: 'Olvass be' }),
  )

  test('átlátszó háttérrel', () => check(payload, { transparent: true }))

  test('a megengedett legkisebb kontraszttal', () => check(payload, { ink: '#767676' }))
})
