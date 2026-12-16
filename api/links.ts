import { neon } from '@neondatabase/serverless'
import { handle } from '../server/links.js'

const url = process.env.DATABASE_URL
const sql = url ? neon(url) : null

async function fetch(request: Request): Promise<Response> {
  if (!url || !sql) return Response.json({ error: 'offline' }, { status: 503 })
  return handle(request, { query: (text, values) => sql.query(text, values), secret: url })
}

export default { fetch }
