import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'

const OUT = 'out'
const port = Number(process.env.PORT ?? 3000)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
}

const rules = []
for (const line of readFileSync(join(OUT, '_headers'), 'utf8').split('\n')) {
  if (line.startsWith('/')) rules.push({ path: line.trim(), headers: [] })
  else if (line.trim()) rules.at(-1).headers.push(line.trim())
}

function headersFor(path) {
  const headers = new Map()
  for (const rule of rules) {
    const matches = rule.path.endsWith('*')
      ? path.startsWith(rule.path.slice(0, -1))
      : path === rule.path
    if (!matches) continue
    for (const header of rule.headers) {
      if (header.startsWith('! ')) headers.delete(header.slice(2))
      else {
        const [name, ...value] = header.split(': ')
        if (name !== 'Strict-Transport-Security') headers.set(name, value.join(': '))
      }
    }
  }
  return Object.fromEntries(headers)
}

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
  const candidates = [path, `${path}.html`, join(path, 'index.html')].map((name) => join(OUT, name))
  const found = candidates.find(isFile)
  const file = found ?? join(OUT, '404.html')
  response.writeHead(found ? 200 : 404, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    ...headersFor(path),
  })
  createReadStream(file).pipe(response)
}).listen(port, 'localhost', () => console.log(`http://localhost:${port}`))
