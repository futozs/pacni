import fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import type { Payload } from '@/core/encode'
import { payloadBytes } from '@/core/encode'
import { isValidIban } from '@/core/iban'
import { FieldError, payloadType, type Values } from '@/core/payloads'
import { buildForintTransfer } from '@/core/payloads/payment'
import { parseBase64, parseHex, toBase64 } from '@/core/payloads/raw'
import { readBytes } from '@/core/verify'
import { render } from './raster'

const type = (id: string) => {
  const found = payloadType(id)
  if (!found) throw new Error(`unknown type ${id}`)
  return found
}
const build = (id: string, values: Values) => type(id).build(values)
const fieldOf = (id: string, values: Values) => {
  try {
    build(id, values)
  } catch (error) {
    if (error instanceof FieldError) return error.field
    throw error
  }
  return null
}

// https://github.com/zxing/zxing/wiki/Barcode-Contents
describe('Wi-Fi', () => {
  test('a különleges jelek elé visszaperjel kerül', () => {
    expect(build('wifi', { ssid: 'a;b,c:d"e\\f', password: 'p;a\\ss"wo:rd' })).toBe(
      'WIFI:T:WPA;S:a\\;b\\,c\\:d\\"e\\\\f;P:p\\;a\\\\ss\\"wo\\:rd;;',
    )
  })

  test('a szóköz megmarad a névben és a jelszóban', () => {
    expect(build('wifi', { ssid: ' Otthon ', password: ' titok 123 ' })).toBe(
      'WIFI:T:WPA;S: Otthon ;P: titok 123 ;;',
    )
  })

  test('nyílt és rejtett hálózat', () => {
    expect(build('wifi', { ssid: 'Kávézó', security: 'nopass', hidden: 'true' })).toBe(
      'WIFI:T:nopass;S:Kávézó;H:true;;',
    )
  })

  test('szól, ha hiányzik vagy rövid a jelszó', () => {
    expect(fieldOf('wifi', { ssid: 'Otthon' })).toBe('password')
    expect(fieldOf('wifi', { ssid: 'Otthon', password: 'rövid' })).toBe('password')
    expect(fieldOf('wifi', { ssid: ' ', password: '12345678' })).toBe('ssid')
  })

  test('bármilyen név és jelszó visszafejthető', () => {
    const decodeField = (text: string) => text.replace(/\\(.)/gs, '$1')
    fc.assert(
      fc.property(
        fc.string({ minLength: 1 }).filter((text) => text.trim() !== ''),
        fc.string({ minLength: 8 }),
        (ssid, password) => {
          const payload = build('wifi', { ssid, password }) as string
          const match = /^WIFI:T:WPA;S:((?:\\.|[^;])*);P:((?:\\.|[^;])*);;$/s.exec(payload)
          expect(match && [decodeField(match[1] ?? ''), decodeField(match[2] ?? '')]).toEqual([
            ssid,
            password,
          ])
        },
      ),
    )
  })
})

// https://www.rfc-editor.org/rfc/rfc2426
describe('névjegy', () => {
  test('teljes névjegy', () => {
    expect(
      build('contact', {
        last: 'Kovács',
        first: 'Anna',
        phone: '06 30 123-4567',
        email: 'anna@pelda.hu',
        company: 'Alma, Körte; Társa',
        web: 'pelda.hu',
        street: 'Fő utca 1.',
        zip: '6720',
        city: 'Szeged',
        note: 'első sor\nmásodik',
      }),
    ).toBe(
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Kovács;Anna;;;',
        'FN:Kovács Anna',
        'ORG:Alma\\, Körte\\; Társa',
        'TEL;TYPE=CELL:+36301234567',
        'EMAIL:anna@pelda.hu',
        'URL:https://pelda.hu',
        'ADR:;;Fő utca 1.;Szeged;;6720;',
        'NOTE:első sor\\nmásodik',
        'END:VCARD',
      ].join('\r\n'),
    )
  })

  test('sortöréssel nem lehet új mezőt becsempészni', () => {
    const card = build('contact', { last: 'A\r\nTEL:666', web: 'a.hu\nTEL:666' }) as string
    expect(card.split('\r\n').filter((line) => line.startsWith('TEL'))).toEqual([])
  })

  test('név vagy cég kell', () => {
    expect(fieldOf('contact', { phone: '123' })).toBe('last')
    expect(build('contact', { company: 'Pacni Bt.' })).toContain('FN:Pacni Bt.')
  })
})

// https://www.rfc-editor.org/rfc/rfc5545
describe('esemény', () => {
  test('a helyi idő UTC-ként kerül a kódba', () => {
    const payload = build('event', { title: 'Szülinap', start: '2027-01-02T18:30' }) as string
    const expected = new Date('2027-01-02T18:30').toISOString().replace(/[-:]|\.\d+/g, '')
    expect(payload).toContain(`DTSTART:${expected}`)
    expect(payload).toContain('SUMMARY:Szülinap')
  })

  test('a vége nem lehet a kezdete előtt', () => {
    expect(
      fieldOf('event', { title: 'x', start: '2027-01-02T18:30', end: '2027-01-02T18:30' }),
    ).toBe('end')
  })
})

describe('üzenetek', () => {
  // https://www.rfc-editor.org/rfc/rfc6068
  test('email tárggyal és szöveggel', () => {
    expect(build('email', { to: 'a@b.hu', subject: 'Szia & helló', body: 'egy\nkettő' })).toBe(
      'mailto:a@b.hu?subject=Szia%20%26%20hell%C3%B3&body=egy%0D%0Akett%C5%91',
    )
    expect(fieldOf('email', { to: 'nem email' })).toBe('to')
    expect(fieldOf('email', { to: 'a@b.hu?bcc=x@y.hu' })).toBe('to')
  })

  test('SMS, hívás és WhatsApp', () => {
    expect(build('sms', { phone: '0630 123 4567', text: 'Szia!' })).toBe('SMSTO:+36301234567:Szia!')
    expect(build('call', { phone: '+36 (1) 234-5678' })).toBe('tel:+3612345678')
    expect(build('whatsapp', { phone: '06301234567', text: 'Szia Anna' })).toBe(
      'https://wa.me/36301234567?text=Szia%20Anna',
    )
    expect(fieldOf('whatsapp', { phone: '301234567' })).toBe('phone')
  })
})

describe('hely', () => {
  test('cím és koordináta', () => {
    expect(build('place', { where: 'Budapest, Hősök tere' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Budapest%2C%20H%C5%91s%C3%B6k%20tere',
    )
    expect(build('place', { where: '47.5149, 19.0779' })).toContain('query=47.5149%2C19.0779')
  })
})

describe('IBAN', () => {
  test.each([
    'HU42 1177 3016 1111 1018 0000 0000',
    'DE89370400440532013000',
    'FR1420041010050500013M02606',
  ])('érvényes: %s', (iban) => expect(isValidIban(iban)).toBe(true))
  test.each(['HU43 1177 3016 1111 1018 0000 0000', 'HU42', '', 'DE8937040044053201300'])(
    'hibás: %s',
    (iban) => expect(isValidIban(iban)).toBe(false),
  )
})

// EPC069-12 v3.0, https://www.europeanpaymentscouncil.eu
describe('utalás euróban', () => {
  test('a szabvány példája szerinti sorrend, záró sortörés nélkül', () => {
    expect(
      build('euro', {
        name: "François D'Alsace S.A.",
        iban: 'FR14 2004 1010 0505 0001 3M02 606',
        amount: '12,30',
        message: 'Client:Marie Louise La Lune',
      }),
    ).toBe(
      "BCD\n002\n1\nSCT\n\nFrançois D'Alsace S.A.\nFR1420041010050500013M02606\nEUR12.3\n\n\nClient:Marie Louise La Lune",
    )
  })

  test('üres mezők a végén elmaradnak', () => {
    expect(build('euro', { name: 'Anna', iban: 'DE89370400440532013000' })).toBe(
      'BCD\n002\n1\nSCT\n\nAnna\nDE89370400440532013000',
    )
  })

  test('hibás számla és összeg', () => {
    expect(fieldOf('euro', { name: 'A', iban: 'DE00370400440532013000' })).toBe('iban')
    expect(fieldOf('euro', { name: 'A', iban: 'DE89370400440532013000', amount: '1,234' })).toBe(
      'amount',
    )
    expect(fieldOf('euro', { name: 'A', iban: 'DE89370400440532013000', amount: '0' })).toBe(
      'amount',
    )
  })

  test('M hibajavítás és legfeljebb 13-as verzió, logó nélkül', () => {
    const { encoding } = type('euro')
    const payload = build('euro', {
      name: 'Á'.repeat(70),
      iban: 'DE89370400440532013000',
      message: 'x'.repeat(80),
    })
    const { matrix, style } = render(payload, { dots: 'dot' }, { encoding, plain: true })
    expect(matrix.ecc).toBe('M')
    expect(matrix.size).toBeLessThanOrEqual(69)
    expect(style.dots).toBe('square')
  })
})

// https://www.mnb.hu/letoltes/qr-kod-utmutato-20190712-en.pdf
describe('utalás forintban (HCT)', () => {
  const transfer = {
    bic: 'OTPVHUHB',
    name: 'Kovács Anna',
    iban: 'HU42 1177 3016 1111 1018 0000 0000',
    amount: 12500,
    validUntil: '20270302010101+1',
    message: 'Ebéd',
  }

  test('17 mező, mindegyik után sortörés', () => {
    const payload = buildForintTransfer(transfer)
    expect(payload.match(/\n/g)).toHaveLength(17)
    expect(payload.split('\n').slice(0, 10)).toEqual([
      'HCT',
      '001',
      '1',
      'OTPVHUHBXXX',
      'Kovács Anna',
      'HU42117730161111101800000000',
      'HUF12500',
      '20270302010101+1',
      '',
      'Ebéd',
    ])
  })

  test('hibás adatra nem készül kód', () => {
    expect(() => buildForintTransfer({ ...transfer, iban: 'DE89370400440532013000' })).toThrow()
    expect(() => buildForintTransfer({ ...transfer, amount: 12.5 })).toThrow()
    expect(() => buildForintTransfer({ ...transfer, validUntil: '2027-03-02' })).toThrow()
  })
})

describe('kétlépcsős azonosítás és Bitcoin', () => {
  // https://github.com/google/google-authenticator/wiki/Key-Uri-Format
  test('otpauth', () => {
    expect(
      build('twoFactor', { issuer: 'Git Hub', account: 'a@b.hu', secret: 'jbsw y3dp ehpk 3pxp' }),
    ).toBe('otpauth://totp/Git%20Hub:a%40b.hu?secret=JBSWY3DPEHPK3PXP&issuer=Git%20Hub')
    expect(fieldOf('twoFactor', { issuer: 'x', account: 'y', secret: 'abc018' })).toBe('secret')
  })

  // https://github.com/bitcoin/bips/blob/master/bip-0021.mediawiki
  test('BIP21', () => {
    expect(
      build('bitcoin', { address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', amount: '0,001' }),
    ).toBe('bitcoin:1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa?amount=0.001')
  })
})

describe('nyers adat', () => {
  test('hexa és base64', () => {
    expect([...parseHex('0xDE AD:be-ef')]).toEqual([0xde, 0xad, 0xbe, 0xef])
    expect(() => parseHex('abc')).toThrow(FieldError)
    expect(() => parseBase64('%%%')).toThrow(FieldError)
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect(parseBase64(toBase64(bytes))).toEqual(bytes)
  })
})

const samples: [string, Values][] = [
  ['social', { platform: 'tiktok', user: '@pelda.anna' }],
  ['links', { title: 'Őry Cukrászda', links: 'Étlap; pelda.hu/etlap\nhttps://pelda.hu' }],
  ['dynamic', { target: 'pelda.hu', slug: 'abc2345', key: 'k' }],
  ['locked', { text: 'titok', password: 'jelszó1', sealed: 'A'.repeat(80) }],
  ['product', { gtin: '5901234123457', domain: 'pelda.hu', lot: 'ABC/1', expiry: '2027-03-31' }],
  ['wifi', { ssid: 'Otthon; "fent"', password: 'árvíztűrő\\tükör' }],
  ['contact', { last: 'Őry', first: 'Üllő', phone: '+36301234567', note: 'a;b,c\nd 😎' }],
  [
    'event',
    { title: 'Buli 🎉', start: '2027-06-01T18:00', end: '2027-06-01T23:00', place: 'Győr' },
  ],
  ['place', { where: '47.5149, 19.0779' }],
  ['email', { to: 'a@b.hu', subject: 'Tárgy', body: 'Szöveg' }],
  ['sms', { phone: '06301234567', text: 'Szia: helló' }],
  ['call', { phone: '06301234567' }],
  ['whatsapp', { phone: '06301234567', text: 'Szia' }],
  ['euro', { name: 'Anna', iban: 'DE89370400440532013000', amount: '1,5', message: 'Ebéd' }],
  ['bitcoin', { address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' }],
  ['twoFactor', { issuer: 'GitHub', account: 'anna', secret: 'JBSWY3DPEHPK3PXP' }],
  ['raw', { format: 'hex', data: '00 01 02 7f 80 fe ff' }],
]

test.each(samples)('%s: ami a kódba kerül, az jön vissza', (id, values) => {
  const payload: Payload = build(id, values)
  const { encoding, plain } = type(id)
  const { image } = render(payload, {}, { encoding, plain })
  expect(Buffer.from(readBytes(image, 3000) ?? [])).toEqual(Buffer.from(payloadBytes(payload)))
})

test('minden adattípushoz van visszaolvasó minta', async () => {
  const { payloadTypes } = await import('@/core/payloads')
  const ids = payloadTypes.filter((entry) => !entry.barcode).map(({ id }) => id)
  expect(samples.map(([id]) => id).sort()).toEqual(ids.sort())
})
