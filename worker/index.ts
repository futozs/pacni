import { checkTarget, isMalicious } from './target'

export interface Env {
  ASSETS: Fetcher
  DB: D1Database
  CREATE_LIMIT: RateLimit
  EDIT_LIMIT: RateLimit
}

const ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz'
const SLUG_LENGTH = 7
const MAX_BODY = 4096

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
const fail = (error: string, status: number) => json({ error }, status)

const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')

const sha256 = async (text: string) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

function randomSlug(): string {
  let slug = ''
  while (slug.length < SLUG_LENGTH) {
    const [byte = 255] = crypto.getRandomValues(new Uint8Array(1))
    // Rejecting the uneven tail keeps every letter equally likely.
    if (byte < 248) slug += ALPHABET[byte % ALPHABET.length]
  }
  return slug
}

function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

async function readTarget(request: Request, own: string): Promise<string | Response> {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return fail('format', 415)
  }
  const body = await request.text()
  if (body.length > MAX_BODY) return fail('long', 413)
  let target: unknown
  try {
    target = JSON.parse(body)?.target
  } catch {
    return fail('format', 400)
  }
  const checked = checkTarget(target, own)
  if (!checked) return fail('target', 400)
  if (await isMalicious(new URL(checked).hostname)) return fail('malicious', 422)
  return checked
}

async function create(request: Request, env: Env, own: string): Promise<Response> {
  const target = await readTarget(request, own)
  if (target instanceof Response) return target
  const key = randomKey()
  const keyHash = await sha256(key)
  const now = Date.now()
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = randomSlug()
    const { meta } = await env.DB.prepare(
      'INSERT INTO links (slug, key_hash, target, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT DO NOTHING',
    )
      .bind(slug, keyHash, target, now)
      .run()
    if (meta.changes) return json({ slug, key, target }, 201)
  }
  return fail('busy', 503)
}

async function manage(request: Request, env: Env, own: string, slug: string): Promise<Response> {
  const key = /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1]
  if (!key) return fail('key', 401)
  const keyHash = await sha256(key)

  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT target FROM links WHERE slug = ?1 AND key_hash = ?2')
      .bind(slug, keyHash)
      .first<{ target: string }>()
    return row ? json(row) : fail('missing', 404)
  }
  if (request.method === 'PUT') {
    const target = await readTarget(request, own)
    if (target instanceof Response) return target
    const { meta } = await env.DB.prepare(
      'UPDATE links SET target = ?3, updated_at = ?4 WHERE slug = ?1 AND key_hash = ?2',
    )
      .bind(slug, keyHash, target, Date.now())
      .run()
    return meta.changes ? json({ target }) : fail('missing', 404)
  }
  if (request.method === 'DELETE') {
    const { meta } = await env.DB.prepare('DELETE FROM links WHERE slug = ?1 AND key_hash = ?2')
      .bind(slug, keyHash)
      .run()
    return meta.changes ? json({}) : fail('missing', 404)
  }
  return fail('method', 405)
}

async function follow(env: Env, request: Request, slug: string): Promise<Response> {
  const row = await env.DB.prepare('SELECT target FROM links WHERE slug = ?1 AND blocked = 0')
    .bind(slug)
    .first<{ target: string }>()
  if (!row) {
    const page = await env.ASSETS.fetch(new URL('/404', request.url))
    return new Response(page.body, { status: 404, headers: page.headers })
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: row.target,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  })
}

async function api(request: Request, env: Env, url: URL): Promise<Response> {
  // Browsers always send Origin with these methods, so other sites cannot use a visitor's browser.
  const origin = request.headers.get('Origin')
  if (request.method !== 'GET' && origin !== url.origin) return fail('origin', 403)
  const visitor = request.headers.get('CF-Connecting-IP') ?? 'local'

  if (url.pathname === '/api/links') {
    if (request.method !== 'POST') return fail('method', 405)
    const { success } = await env.CREATE_LIMIT.limit({ key: visitor })
    return success ? create(request, env, url.hostname) : fail('limit', 429)
  }
  const slug = /^\/api\/links\/([2-9a-z]{7})$/.exec(url.pathname)?.[1]
  if (!slug) return fail('missing', 404)
  const { success } = await env.EDIT_LIMIT.limit({ key: visitor })
  return success ? manage(request, env, url.hostname, slug) : fail('limit', 429)
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) return api(request, env, url)
    const slug = /^\/r\/([^/]+)\/?$/.exec(url.pathname)?.[1]
    if (slug) return follow(env, request, slug.toLowerCase())
    return env.ASSETS.fetch(request)
  },
} satisfies ExportedHandler<Env>
