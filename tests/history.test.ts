import { describe, expect, test } from 'vitest'
import { numberedRows, parseBatch, uniqueNames } from '@/core/batch'
import {
  fromFile,
  type HistoryEntry,
  load,
  MAX_ENTRIES,
  merge,
  remember,
  save,
  toFile,
} from '@/core/history'
import { fileName, resolve, type Source } from '@/core/source'
import { defaultStyle } from '@/core/style'

const LOGO = 'data:image/png;base64,AAAA'
const auto = (text: string): Source => ({ mode: 'auto', text, asText: false })

function memoryStore(quota = Number.POSITIVE_INFINITY) {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    removeItem: (key: string) => void data.delete(key),
    setItem(key: string, value: string) {
      const others = [...data].filter(([name]) => name !== key).map(([, text]) => text.length)
      if (others.reduce((sum, length) => sum + length, value.length) > quota) {
        throw new DOMException('full', 'QuotaExceededError')
      }
      data.set(key, value)
    },
  }
}

const fill = (count: number, style = defaultStyle) => {
  let entries: HistoryEntry[] = []
  for (let i = 0; i < count; i++) {
    entries = remember(entries, { name: `n${i}`, source: auto(`adat ${i}`), style }, i, `id${i}`)
  }
  return entries
}

describe('előzmények', () => {
  test('mentés és visszatöltés, a közös logó egyszer tárolva', () => {
    const store = memoryStore()
    const entries = fill(3, { ...defaultStyle, logo: LOGO })
    expect(save(store, entries)).toEqual(entries)
    expect([...store.data.values()].join('').split(LOGO)).toHaveLength(2)
    expect(load(store)).toEqual(entries)
  })

  test('ugyanaz az adat nem kerül be kétszer, hanem előre kerül', () => {
    const entries = remember(
      fill(3),
      { name: 'más', source: auto('adat 0'), style: { ...defaultStyle, dots: 'dot' } },
      99,
      'új',
    )
    expect(entries.map((entry) => entry.id)).toEqual(['id0', 'id2', 'id1'])
    expect(entries[0]?.style.dots).toBe('dot')
  })

  test('a legrégebbi esik ki, a rögzített marad', () => {
    const entries = fill(MAX_ENTRIES).map((entry) =>
      entry.id === 'id0' ? { ...entry, pinned: true } : entry,
    )
    const more = remember(
      entries,
      { name: 'x', source: auto('új'), style: defaultStyle },
      999,
      'uj',
    )
    expect(more).toHaveLength(MAX_ENTRIES)
    expect(more.some((entry) => entry.id === 'id0')).toBe(true)
    expect(more.some((entry) => entry.id === 'id1')).toBe(false)
  })

  test('betelt tárhelynél a régiekből enged el', () => {
    const entries = fill(50)
    const saved = save(memoryStore(8000), entries)
    expect(saved?.length).toBeGreaterThan(5)
    expect(saved?.[0]).toEqual(entries[0])
    expect(save(memoryStore(10), entries)).toBeNull()
  })

  test('sérült vagy idegen adat nem dönti el az oldalt', () => {
    const store = memoryStore()
    store.setItem('pacni:elozmeny:v1', '{nem json')
    expect(load(store)).toEqual([])
    store.setItem(
      'pacni:elozmeny:v1',
      JSON.stringify([null, 5, { id: 'a' }, { id: 'b', at: 1, source: auto('jó'), style: 7 }]),
    )
    expect(load(store)).toMatchObject([{ id: 'b', style: defaultStyle }])
  })

  test('fájlba mentés és visszatöltés', () => {
    const entries = fill(2, { ...defaultStyle, logo: LOGO })
    expect(fromFile(toFile(entries))).toEqual(entries)
    expect(fromFile('{"app":"más"}')).toBeNull()
    expect(merge(entries.slice(0, 1), entries)).toEqual(entries)
  })
})

describe('forrás', () => {
  test('az érzékeny adat meg van jelölve', () => {
    const sensitive = (source: Source) => {
      const result = resolve(source)
      return result.status === 'ready' && result.sensitive
    }
    expect(sensitive(auto('WIFI:T:WPA;S:a;P:b;;'))).toBe(true)
    expect(sensitive({ mode: 'auto', text: 'otpauth://totp/a?secret=B', asText: true })).toBe(true)
    expect(
      sensitive({ mode: 'form', type: 'wifi', values: { ssid: 'a', password: '12345678' } }),
    ).toBe(true)
    expect(sensitive(auto('futozs.hu'))).toBe(false)
  })

  test('üres, hibás és szövegként kért adat', () => {
    expect(resolve(auto('  '))).toEqual({ status: 'empty' })
    expect(resolve({ mode: 'form', type: 'wifi', values: {} })).toMatchObject({
      status: 'invalid',
      field: 'ssid',
    })
    expect(resolve({ mode: 'auto', text: 'futozs.hu', asText: true })).toMatchObject({
      payload: 'futozs.hu',
      kind: 'text',
    })
  })

  test('fájlnév', () => {
    expect(fileName('https://www.Árvíztűrő.hu/a b', 'png')).toBe('pacni-arvizturo-hu-a-b.png')
    expect(fileName('漢字', 'svg')).toBe('pacni.svg')
  })
})

describe('tömeges készítés', () => {
  test('sorszámozás', () => {
    expect(numberedRows('pelda.hu/{n}?n={n}', 9, 10)).toEqual([
      { name: '9', data: 'pelda.hu/9?n=9' },
      { name: '10', data: 'pelda.hu/10?n=10' },
    ])
    expect(numberedRows('pelda.hu', 1, 5)).toEqual([])
    expect(numberedRows('{n}', 5, 1)).toEqual([])
  })

  test('soronként egy adat, név nélkül vagy névvel', () => {
    expect(parseBatch('a.hu\n\nb.hu\r\n')).toEqual([
      { name: 'a.hu', data: 'a.hu' },
      { name: 'b.hu', data: 'b.hu' },
    ])
    expect(parseBatch('Első;a.hu\n"Má;sodik";"b ""x"""')).toEqual([
      { name: 'Első', data: 'a.hu' },
      { name: 'Má;sodik', data: 'b "x"' },
    ])
    expect(parseBatch('x;WIFI:T:WPA;S:a;P:b;;')).toEqual([
      { name: 'x', data: 'WIFI:T:WPA;S:a;P:b;;' },
    ])
  })

  test('a Wi-Fi formátum pontosvesszője nem elválasztó', () => {
    const line = 'WIFI:T:WPA;S:a;P:b;;'
    expect(parseBatch(line)).toEqual([{ name: line, data: line }])
  })

  test('azonos nevek nem írják felül egymást', () => {
    expect(uniqueNames(['a.png', 'a.png', 'a.png'])).toEqual(['a.png', 'a-2.png', 'a-3.png'])
  })
})
