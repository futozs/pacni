import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const OUT = 'out'

const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(OUT, join(entry.parentPath, entry.name)).split(sep).join('/'))

const sha = (content, encoding) => createHash('sha256').update(content).digest(encoding)

const policy = (scripts) =>
  [
    "default-src 'none'",
    `script-src 'self' ${scripts.join(' ')}`.trim(),
    "style-src 'self'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')

for (const file of files.filter((name) => name.endsWith('.html'))) {
  const path = join(OUT, file)
  const html = readFileSync(path, 'utf8')
  if (/<style[\s>]|\sstyle="/.test(html)) {
    throw new Error(`${file} has inline styles, which the content security policy blocks`)
  }
  const hashes = new Set()
  for (const [, attributes, code] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!/\ssrc=/.test(attributes)) hashes.add(`'sha256-${sha(code, 'base64')}'`)
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy([...hashes])}"/>`
  const secured = html.replace(/<meta charSet="utf-8"\/>/i, (charset) => charset + meta)
  if (secured === html) throw new Error(`${file} has no charset meta to put the policy after`)
  writeFileSync(path, secured)
}

const cached = files.filter(
  (name) => !/(^404|^_not-found|\.txt$|^sw\.js$|^index\.html$)/.test(name),
)
const version = sha(
  ['index.html', ...cached].map((name) => sha(readFileSync(join(OUT, name)), 'hex')).join(''),
  'hex',
).slice(0, 16)

const worker = readFileSync('scripts/sw.template.js', 'utf8')
  .replace('__VERSION__', JSON.stringify(`pacni-${version}`))
  .replace('__FILES__', JSON.stringify(['/', ...cached.map((name) => `/${name}`)]))
writeFileSync(join(OUT, 'sw.js'), worker)

console.log(`postbuild: policy added, ${cached.length + 1} files available offline`)
