import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { checkTarget } from '../worker/target'

const HOST = 'https://qr.futozs.hu'
const { default: worker } = (await import(`../worker/index${''}.ts`)) as {
  default: { fetch(request: Request, env: unknown): Promise<Response> }
}

function fakeD1(db: DatabaseSync) {
  return {
    prepare: (sql: string) => ({
      bind: (...values: SQLInputValue[]) => {
        const named = Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value]))
        return {
          run: async () => ({ meta: { changes: Number(db.prepare(sql).run(named).changes) } }),
          first: async () => db.prepare(sql).get(named) ?? null,
        }
      },
    }),
  }
}

let db: DatabaseSync
let allowed: boolean
let resolved: string

beforeEach(() => {
  db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/0001_links.sql', 'utf8'))
  allowed = true
  resolved = '1.2.3.4'
  vi.stubGlobal('fetch', async () => Response.json({ Answer: [{ data: resolved }] }))
})
afterEach(() => vi.unstubAllGlobals())

const send = (method: string, path: string, init: RequestInit = {}) => {
  const limiter = { limit: async () => ({ success: allowed }) }
  return worker.fetch(
    new Request(`${HOST}${path}`, {
      method,
      ...init,
      headers: { Origin: HOST, 'Content-Type': 'application/json', ...init.headers },
    }),
    {
      DB: fakeD1(db),
      CREATE_LIMIT: limiter,
      EDIT_LIMIT: limiter,
      ASSETS: { fetch: async () => new Response('404') },
    },
  )
}

const body = (target: unknown) => ({ body: JSON.stringify({ target }) })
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
  expect(await changed.json()).toEqual({ target: 'https://uj.hu/' })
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

test('a kulcs nem kerül az adatbázisba', async () => {
  const { key } = await create()
  expect(JSON.stringify(db.prepare('SELECT * FROM links').all())).not.toContain(key)
})

test('más oldalról, korláton túl és káros címre nem megy', async () => {
  const foreign = { ...body('https://pelda.hu'), headers: { Origin: 'https://rossz.hu' } }
  expect((await send('POST', '/api/links', foreign)).status).toBe(403)
  const form = { ...body('https://pelda.hu'), headers: { 'Content-Type': 'text/plain' } }
  expect((await send('POST', '/api/links', form)).status).toBe(415)
  resolved = '0.0.0.0'
  expect((await send('POST', '/api/links', body('https://virus.hu'))).status).toBe(422)
  allowed = false
  expect((await send('POST', '/api/links', body('https://pelda.hu'))).status).toBe(429)
  expect(db.prepare('SELECT count(*) AS n FROM links').get()).toEqual({ n: 0 })
})

test('a letiltott link nem irányít át', async () => {
  const { slug } = await create()
  db.prepare('UPDATE links SET blocked = 1').run()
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
