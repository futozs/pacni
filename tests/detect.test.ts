import { describe, expect, test } from 'vitest'
import { detect } from '@/core/detect'
import { redirectorOf, withoutTracking } from '@/core/payloads/link'

describe('felismerés', () => {
  test.each([
    ['https://futozs.hu/a?b=1', 'link', 'https://futozs.hu/a?b=1'],
    ['futozs.hu', 'link', 'https://futozs.hu'],
    ['  www.pelda.hu/út  ', 'link', 'https://www.pelda.hu/út'],
    ['árvíztűrő.hu', 'link', 'https://árvíztűrő.hu'],
    ['pelda.hu:8080/x', 'link', 'https://pelda.hu:8080/x'],
    ['steam://run/440', 'link', 'steam://run/440'],
    ['anna@pelda.hu', 'email', 'mailto:anna@pelda.hu'],
    ['06 30 123 4567', 'phone', 'tel:+36301234567'],
    ['+36-1-234-5678', 'phone', 'tel:+3612345678'],
    [
      '47.5149, 19.0779',
      'place',
      'https://www.google.com/maps/search/?api=1&query=47.5149%2C19.0779',
    ],
    ['WIFI:T:WPA;S:a;P:b;;', 'wifi', 'WIFI:T:WPA;S:a;P:b;;'],
    ['BEGIN:VCARD\nEND:VCARD', 'contact', 'BEGIN:VCARD\nEND:VCARD'],
    ['otpauth://totp/a?secret=B', 'secret', 'otpauth://totp/a?secret=B'],
    ['javascript:alert(1)', 'dangerous', 'javascript:alert(1)'],
    ['Szia, hogy vagy?', 'text', 'Szia, hogy vagy?'],
    ['12345', 'text', '12345'],
    ['2026.12.16', 'text', '2026.12.16'],
    ['Vége.Kezdete ez', 'text', 'Vége.Kezdete ez'],
    [' megőrzött szóköz ', 'text', ' megőrzött szóköz '],
  ])('%s → %s', (input, kind, payload) => {
    expect(detect(input)).toEqual({ kind, payload })
  })

  test('a HCT-kód záró sortörése megmarad', () => {
    const payload = 'HCT\n001\n1\n\n\n'
    expect(detect(payload)).toEqual({ kind: 'payment', payload })
  })
})

describe('követés', () => {
  test('átirányító szolgáltatók', () => {
    expect(redirectorOf('https://bit.ly/abc')).toBe('Bitly')
    expect(redirectorOf('https://qrco.de/abc')).toBe('QR Code Generator')
    expect(redirectorOf('https://nembit.ly/abc')).toBeNull()
    expect(redirectorOf('nem link')).toBeNull()
  })

  test('csak a követő részt vágja le', () => {
    expect(withoutTracking('https://a.hu/x?utm_source=fb&id=5&fbclid=abc#resz')).toBe(
      'https://a.hu/x?id=5#resz',
    )
    expect(withoutTracking('https://a.hu/?utm_source=fb')).toBe('https://a.hu/')
    expect(withoutTracking('https://a.hu/?q=%20a+b')).toBe('https://a.hu/?q=%20a+b')
  })
})
