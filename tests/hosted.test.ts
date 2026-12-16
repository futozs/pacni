import { describe, expect, test } from 'vitest'
import { payloadType, type Values } from '@/core/payloads'
import { editLink, parseEditHash } from '@/core/payloads/dynamic'
import { parseHosted } from '@/core/payloads/hosted'
import { isValidGtin } from '@/core/payloads/product'
import { seal, unseal } from '@/core/sealed'
import { SITE } from '@/core/site'

const build = (id: string, values: Values) => String(payloadType(id)?.build(values))
const hashOf = (url: string) => new URL(url).hash
const base64Url = (text: string) => Buffer.from(text).toString('base64url')

describe('több link', () => {
  test('az oldal ugyanazt mutatja, amit beírtak', () => {
    const url = build('links', {
      title: 'Őry Cukrászda',
      links: 'Étlap; pelda.hu/etlap\n\ninstagram.com/pelda',
    })
    expect(url.startsWith(`${SITE}/m#l.`)).toBe(true)
    expect(parseHosted(hashOf(url))).toEqual({
      kind: 'links',
      page: {
        title: 'Őry Cukrászda',
        links: [
          { label: 'Étlap', url: 'https://pelda.hu/etlap' },
          { label: 'instagram.com', url: 'https://instagram.com/pelda' },
        ],
      },
    })
  })

  test('programot futtató link sehogy nem juthat ki az oldalra', () => {
    expect(() => build('links', { title: 'x', links: 'a; javascript:alert(1)' })).toThrow('Hibás')
    for (const bad of ['javascript:alert(1)//a.hu', 'data:text/html,a.hu', 'file:///a.hu']) {
      expect(parseHosted(`#l.${base64Url(`cím\nKatt; ${bad}`)}`)).toBeNull()
    }
  })

  test('sérült adatból nem lesz hiba', () => {
    for (const hash of ['', '#', '#l.', '#l.a', '#x.abcd', `#l.${base64Url('csak cím')}`]) {
      expect(parseHosted(hash)).toBeNull()
    }
  })
})

describe('jelszavas üzenet', () => {
  test('csak a jó jelszó nyitja', async () => {
    const sealed = await seal('Kapukód: 1234 😎', 'árvíztűrő')
    expect(sealed).toMatch(/^[\w-]+$/)
    expect(await unseal(sealed, 'árvíztűrő')).toBe('Kapukód: 1234 😎')
    expect(await unseal(sealed, 'árvízturo')).toBeNull()
    expect(await unseal(`${sealed.slice(0, -4)}AAAA`, 'árvíztűrő')).toBeNull()
  })

  test('titkosítás nélkül nem készül QR-kód', () => {
    expect(() => build('locked', { text: 'a', password: 'hosszú jelszó' })).toThrow()
    expect(() => build('locked', { text: 'a', password: 'rövid', sealed: 'A' })).toThrow('6')
  })
})

test('a szerkesztőlink visszaolvasható', () => {
  const key = 'k'.repeat(43)
  expect(parseEditHash(hashOf(editLink('abc2345', key)))).toEqual({ slug: 'abc2345', key })
  expect(parseEditHash('#szerkesztes=abc2345.rovid')).toBeNull()
  expect(parseEditHash('')).toBeNull()
})

test('termék: GS1 Digital Link', () => {
  expect(isValidGtin('5901234123457')).toBe(true)
  expect(isValidGtin('5901234123458')).toBe(false)
  expect(
    build('product', { gtin: '5901234123457', lot: 'A/1', serial: '42', expiry: '2027-03-31' }),
  ).toBe('https://id.gs1.org/01/05901234123457/10/A%2F1/21/42?17=270331')
})
