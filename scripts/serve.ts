/// <reference types="bun" />
// Serves the production build the way Vercel does, with an in-memory Postgres behind /api.
import { readFileSync } from 'node:fs'
import { join, normalize } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { handle } from '../server/links'

const OUT = 'out'
const port = Number(process.env.PORT ?? 3000)
const { headers: rules } = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

const db = new PGlite()
await db.exec(readFileSync('server/schema.sql', 'utf8'))
const server = {
  secret: 'local',
  query: async (text: string, values?: unknown[]) =>
    (await db.query<Record<string, unknown>>(text, values)).rows,
}

function withHeaders(response: Response, path: string): Response {
  for (const { source, headers } of rules) {
    if (!new RegExp(`^${source}$`).test(path)) continue
    for (const { key, value } of headers) {
      if (key !== 'Strict-Transport-Security') response.headers.set(key, value)
    }
  }
  return response
}

async function findFile(path: string) {
  for (const name of [path, `${path}.html`, join(path, 'index.html')]) {
    const file = Bun.file(join(OUT, name))
    if (await file.exists()) return file
  }
  return null
}

Bun.serve({
  port,
  hostname: 'localhost',
  async fetch(request) {
    const path = normalize(decodeURIComponent(new URL(request.url).pathname))
    if (/^\/(r|api)\//.test(path)) return withHeaders(await handle(request, server), path)
    const file = await findFile(path)
    const response = new Response(file ?? Bun.file(join(OUT, '404.html')), {
      status: file ? 200 : 404,
    })
    return withHeaders(response, path)
  },
})
console.log(`http://localhost:${port}`)
