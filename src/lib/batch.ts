import { type BatchRow, uniqueNames } from '@/core/batch'
import type { PdfImage } from '@/core/render/pdf'
import type { Scene } from '@/core/render/scene'
import { fileName, resolve } from '@/core/source'
import type { QrStyle } from '@/core/style'
import { makeCode } from './code'
import { DEFAULT_SIZE, embeddedImages, exportCode } from './export'
import { checkCode } from './reader'

export type BatchOutput = 'png' | 'svg' | 'pdf' | 'sheet'

export interface BatchJob {
  rows: BatchRow[]
  style: QrStyle
  output: BatchOutput
  centimeters: number
  named: boolean
  cancelled(): boolean
  onProgress(done: number): void
}

export interface BatchResult {
  file: Blob | null
  name: string
  failed: string[]
}

const FLUSH_BYTES = 8 * 1024 * 1024

// Finished parts move into Blobs, which the browser may keep on disk instead of in memory.
async function createZip() {
  const { Zip, ZipDeflate, ZipPassThrough } = await import('fflate')
  const parts: Blob[] = []
  let pending: BlobPart[] = []
  let size = 0
  const flush = () => {
    parts.push(new Blob(pending))
    pending = []
    size = 0
  }
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    pending.push(chunk.slice().buffer)
    size += chunk.length
    if (size > FLUSH_BYTES) flush()
  })
  return {
    add(name: string, bytes: Uint8Array, compress: boolean) {
      const entry = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name)
      zip.add(entry)
      entry.push(bytes, true)
    },
    finish() {
      zip.end()
      flush()
      return new Blob(parts, { type: 'application/zip' })
    },
  }
}

export async function runBatch(job: BatchJob): Promise<BatchResult | null> {
  const { rows, output, centimeters, named } = job
  const failed: string[] = []
  const extension = output === 'sheet' ? 'pdf' : output
  const names = uniqueNames(rows.map((row) => fileName(row.name, extension)))
  const zip = output === 'sheet' ? null : await createZip()
  const placed: { scene: Scene; images: PdfImage[] }[] = []
  const finished = new Map<string, { scene: Scene; images: PdfImage[] } | null>()

  for (const [index, row] of rows.entries()) {
    if (job.cancelled()) return null
    job.onProgress(index)
    const key = named ? `${row.name}\n${row.data}` : row.data
    let item = finished.get(key)
    if (item === undefined) {
      const style: QrStyle = named ? { ...job.style, frame: 'text', label: row.name } : job.style
      const source = resolve({ mode: 'auto', text: row.data, asText: false })
      const made = source.status === 'ready' ? makeCode(source, style) : null
      if (source.status === 'ready' && made && 'code' in made) {
        const reading = await checkCode(made.code, source.payload)
        const { scene } = made.code
        item = reading.clean ? { scene, images: zip ? [] : await embeddedImages(scene) } : null
      } else item = null
      if (!zip) finished.set(key, item)
    }
    if (!item) {
      failed.push(row.name)
      continue
    }
    if (zip) {
      const size = { ...DEFAULT_SIZE, pixels: 1024, centimeters }
      const blob = await exportCode(item.scene, extension, size)
      const bytes = new Uint8Array(await blob.arrayBuffer())
      zip.add(names[index] ?? `${index}.${extension}`, bytes, extension === 'svg')
    } else placed.push(item)
  }

  if (failed.length === rows.length) return { file: null, name: '', failed }
  if (zip) return { file: zip.finish(), name: 'pacni-qr-kodok.zip', failed }
  const { sheetPages, toPdf } = await import('@/core/render/pdf')
  const pdf = toPdf(sheetPages(placed, centimeters * 10))
  const file = new Blob([pdf.slice().buffer], { type: 'application/pdf' })
  return { file, name: 'pacni-a4.pdf', failed }
}
