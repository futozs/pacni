import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) {
  console.log('migrate: no DATABASE_URL, editable QR codes stay off')
  process.exit()
}
const sql = neon(url)
for (const statement of readFileSync('server/schema.sql', 'utf8').split(';')) {
  if (statement.trim()) await sql.query(statement)
}
console.log('migrate: schema is up to date')
