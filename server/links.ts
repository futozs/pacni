import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'
import { checkTarget, isMalicious } from './target.js'

export type Query = (text: string, values?: unknown[]) => Promise<Record<string, unknown>[]>

export interface Server {
  query: Query
  secret: string
}

const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'
const SLUG_LENGTH = 7
const MAX_BODY = 4096
const LIMITS = { create: 10, edit: 60 }

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
const fail = (error: string, status: number) => json({ error }, status)

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

const randomSlug = () =>
  Array.from({ length: SLUG_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')

// Counts requests per minute. The address is stored only as a keyed hash, for a minute.
async function allowed(
  { query, secret }: Server,
  request: Request,
  action: keyof typeof LIMITS,
): Promise<boolean> {
  const address = request.headers.get('x-real-ip') ?? 'local'
  const minute = Math.floor(Date.now() / 60_000)
  const bucket = createHmac('sha256', secret).update(`${action} ${address} ${minute}`).digest('hex')
  await query('DELETE FROM limits WHERE expires_at < now()')
  const [row] = await query(
    `INSERT INTO limits (bucket, hits, expires_at) VALUES ($1, 1, now() + interval '1 minute')
     ON CONFLICT (bucket) DO UPDATE SET hits = limits.hits + 1 RETURNING hits`,
    [bucket],
  )
  return Number(row?.hits) <= LIMITS[action]
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return fail('format', 415)
  }
  const text = await request.text()
  if (text.length > MAX_BODY) return fail('long', 413)
  try {
    const body: unknown = JSON.parse(text)
    return typeof body === 'object' && body
      ? (body as Record<string, unknown>)
      : fail('format', 400)
  } catch {
    return fail('format', 400)
  }
}

async function safeTarget(target: unknown, own: string): Promise<string | Response> {
  const checked = checkTarget(target, own)
  if (!checked) return fail('target', 400)
  return (await isMalicious(new URL(checked).hostname)) ? fail('malicious', 422) : checked
}

async function create({ query }: Server, request: Request, own: string): Promise<Response> {
  const body = await readBody(request)
  if (body instanceof Response) return body
  const target = await safeTarget(body.target, own)
  if (target instanceof Response) return target
  const key = randomBytes(32).toString('base64url')
  for (let attempt = 0; attempt < 5; attempt++) {
    const [row] = await query(
      `INSERT INTO links (slug, key_hash, target) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING RETURNING slug, target, active`,
      [randomSlug(), sha256(key), target],
    )
    if (row) return json({ ...row, key }, 201)
  }
  return fail('busy', 503)
}

async function manage(
  { query }: Server,
  request: Request,
  own: string,
  slug: string,
): Promise<Response> {
  const key = /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!key) return fail('key', 401)
  const owner = [slug, sha256(key)]
  const answer = ([row]: Record<string, unknown>[]) => (row ? json(row) : fail('missing', 404))

  if (request.method === 'GET') {
    return answer(
      await query('SELECT target, active FROM links WHERE slug = $1 AND key_hash = $2', owner),
    )
  }
  if (request.method === 'PUT') {
    const body = await readBody(request)
    if (body instanceof Response) return body
    const target = await safeTarget(body.target, own)
    if (target instanceof Response) return target
    return answer(
      await query(
        `UPDATE links SET target = $3, active = $4, updated_at = now()
         WHERE slug = $1 AND key_hash = $2 RETURNING target, active`,
        [...owner, target, body.active !== false],
      ),
    )
  }
  if (request.method === 'DELETE') {
    return answer(
      await query('DELETE FROM links WHERE slug = $1 AND key_hash = $2 RETURNING slug', owner),
    )
  }
  return fail('method', 405)
}

const INACTIVE = `<!doctype html><html lang="hu"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Pacni</title><style>body{display:grid;min-height:90vh;place-content:center;margin:1.5rem;color:#17245c;font:700 1.5rem/1.3 system-ui,sans-serif;text-align:center}</style><p>Ez a QR-kód már nem aktív.</p></html>`

async function follow({ query }: Server, slug: string): Promise<Response> {
  const [row] = await query('SELECT target FROM links WHERE slug = $1 AND active AND NOT blocked', [
    slug.toLowerCase(),
  ])
  if (!row) {
    return new Response(INACTIVE, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      },
    })
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: String(row.target),
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  })
}

export async function handle(request: Request, server: Server): Promise<Response> {
  const url = new URL(request.url)
  // Vercel rewrites every route to one function and passes the original path along.
  const path = url.searchParams.get('path') ?? url.pathname
  const slug = /^\/r\/([\da-z]{1,20})$/i.exec(path)?.[1]
  if (slug) return request.method === 'GET' ? follow(server, slug) : fail('method', 405)

  const host = request.headers.get('host') ?? url.host
  // Browsers send Origin with these methods, so other sites cannot act through a visitor.
  const origin = request.headers.get('Origin')
  if (request.method !== 'GET' && (!origin || new URL(origin).host !== host)) {
    return fail('origin', 403)
  }
  const own = host.replace(/:\d+$/, '')

  if (path === '/api/links') {
    if (request.method !== 'POST') return fail('method', 405)
    return (await allowed(server, request, 'create'))
      ? create(server, request, own)
      : fail('limit', 429)
  }
  const owned = /^\/api\/links\/([2-9a-z]{7})$/.exec(path)?.[1]
  if (!owned) return fail('missing', 404)
  return (await allowed(server, request, 'edit'))
    ? manage(server, request, own, owned)
    : fail('limit', 429)
}
