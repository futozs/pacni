import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const LIMIT_KB = 200

const html = readFileSync('out/index.html', 'utf8')
const scripts = new Set(
  [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"([^>]*)>/g)]
    .filter(([, , rest]) => !/nomodule/i.test(rest))
    .map(([, source]) => source),
)
let total = 0
for (const source of scripts) total += gzipSync(readFileSync(join('out', source))).length
const kilobytes = total / 1024
console.log(`first load: ${kilobytes.toFixed(1)} KB gzip JavaScript in ${scripts.size} files`)
if (kilobytes > LIMIT_KB) {
  console.error(`over the ${LIMIT_KB} KB limit`)
  process.exit(1)
}
