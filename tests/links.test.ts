import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { handle } from '../server/links'
import { checkTarget } from '../server/target'

const HOST = 'https://qr.futozs.hu'
const db = new PGlite()
let resolved: string

beforeAll(async () => {
  await db.exec(readFileSync('server/schema.sql', 'utf8'))
})
beforeEach(async () => {
  await db.exec('TRUNCATE links, limits')
  resolved = '1.2.3.4'
  vi.stubGlobal('fetch', async () => Response.json({ Answer: [{ data: resolved }] }))
})
afterEach(() => vi.unstubAllGlobals())

const send = (method: string, path: string, init: RequestInit = {}) =>
  handle(
    new Request(`${HOST}${path}`, {
      method,
      ...init,
      headers: { Origin: HOST, 'Content-Type': 'application/json', ...init.headers },
    }),
    {
      secret: 'teszt',
      query: async (text, values) => (await db.query<Record<string, unknown>>(text, values)).rows,
    },
  )

const body = (target: unknown, active = true) => ({ body: JSON.stringify({ target, active }) })
const create = async (target = 'https://pelda.hu/a') =>
  (await send('POST', '/api/links', body(target))).json()
const auth = (key: string) => ({ headers: { Authorization: `Bearer ${key}` } })

test('létrehozás, átirányítás, módosítás, törlés', async () => {
  const { slug, key } = await create()
  expect(slug).toMatch(/^[2-9a-hjkmnp-z]{7}$/)
  expect(key).toMatch(/^[\w-]{43}$/)

  const first = await send('GET', `/r/${slug}`)
  expect([first.status, first.headers.get('Location')]).toEqual([302, 'https://pelda.hu/a'])
  expect(first.headers.get('Cache-Control')).toBe('no-store')

  const changed = await send('PUT', `/api/links/${slug}`, {
    ...auth(key),
    ...body('https://uj.hu'),
  })
  expect(await changed.json()).toEqual({ target: 'https://uj.hu/', active: true })
  expect((await send('GET', `/r/${slug}`)).headers.get('Location')).toBe('https://uj.hu/')

  expect((await send('DELETE', `/api/links/${slug}`, auth(key))).status).toBe(200)
  expect((await send('GET', `/r/${slug}`)).status).toBe(404)
})

test('kulcs nélkül vagy rossz kulccsal semmi nem látszik és nem változik', async () => {
  const { slug, key } = await create()
  const wrong = `${key.slice(0, -1)}${key.endsWith('A') ? 'E' : 'A'}`
  for (const method of ['GET', 'PUT', 'DELETE']) {
    const payload = method === 'PUT' ? body('https://rossz.hu') : {}
    expect((await send(method, `/api/links/${slug}`, payload)).status).toBe(401)
    expect((await send(method, `/api/links/${slug}`, { ...auth(wrong), ...payload })).status).toBe(
      404,
    )
  }
  expect((await send('GET', `/r/${slug}`)).headers.get('Location')).toBe('https://pelda.hu/a')
})

test('kikapcsolva nem irányít át, visszakapcsolva igen', async () => {
  const { slug, key } = await create()
  const set = (active: boolean) =>
    send('PUT', `/api/links/${slug}`, { ...auth(key), ...body('https://pelda.hu/a', active) })
  expect((await set(false)).status).toBe(200)
  expect((await send('GET', `/r/${slug}`)).status).toBe(404)
  await set(true)
  expect((await send('GET', `/r/${slug}`)).status).toBe(302)
})

test('a kulcs és az IP-cím nem kerül az adatbázisba', async () => {
  const request = { ...body('https://pelda.hu'), headers: { 'x-real-ip': '203.0.113.7' } }
  const { key } = await (await send('POST', '/api/links', request)).json()
  const { rows } = await db.query('SELECT * FROM links, limits')
  expect(rows).toHaveLength(1)
  expect(JSON.stringify(rows)).not.toContain(key)
  expect(JSON.stringify(rows)).not.toContain('203.0.113.7')
})

test('percenként tíz új linket enged egy címről', async () => {
  const from = (ip: string) => ({ ...body('https://pelda.hu'), headers: { 'x-real-ip': ip } })
  const statuses: number[] = []
  for (let i = 0; i < 11; i++) {
    statuses.push((await send('POST', '/api/links', from('203.0.113.7'))).status)
  }
  expect(statuses).toEqual([...Array(10).fill(201), 429])
  expect((await send('POST', '/api/links', from('203.0.113.8'))).status).toBe(201)
})

test('más oldalról és káros címre nem megy', async () => {
  const foreign = { ...body('https://pelda.hu'), headers: { Origin: 'https://rossz.hu' } }
  expect((await send('POST', '/api/links', foreign)).status).toBe(403)
  const form = { ...body('https://pelda.hu'), headers: { 'Content-Type': 'text/plain' } }
  expect((await send('POST', '/api/links', form)).status).toBe(415)
  resolved = '0.0.0.0'
  expect((await send('POST', '/api/links', body('https://virus.hu'))).status).toBe(422)
  expect((await db.query('SELECT 1 FROM links')).rows).toEqual([])
})

test('a letiltott link nem irányít át', async () => {
  const { slug } = await create()
  await db.exec('UPDATE links SET blocked = TRUE')
  expect((await send('GET', `/r/${slug}`)).status).toBe(404)
})

test.each([
  'javascript:alert(1)',
  'data:text/html,a',
  'ftp://pelda.hu',
  'https://localhost/',
  'https://127.0.0.1/',
  'https://[::1]/',
  'https://nev:jelszo@pelda.hu',
  'https://qr.futozs.hu/r/abc2345',
  `https://pelda.hu/${'a'.repeat(2100)}`,
  'pelda.hu',
  42,
  null,
])('nem elfogadott cél: %s', (target) => {
  expect(checkTarget(target, 'qr.futozs.hu')).toBeNull()
})
