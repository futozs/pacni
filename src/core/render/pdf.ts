import { TextSink } from './path'
import { drawBackground, type Paint, type Scene } from './scene'

export interface PdfImage {
  jpeg: Uint8Array
  pixelWidth: number
  pixelHeight: number
  x: number
  y: number
  width: number
  height: number
}

const POINTS_PER_MM = 72 / 25.4
const n = (value: number) => String(Math.round(value * 10000) / 10000)
const rgb = (color: string) =>
  [1, 3, 5].map((at) => n(Number.parseInt(color.slice(at, at + 2), 16) / 255)).join(' ')

function shading(paint: Exclude<Paint, { kind: 'solid' }>): string {
  const fn = `<< /FunctionType 2 /Domain [0 1] /C0 [${rgb(paint.from)}] /C1 [${rgb(paint.to)}] /N 1 >>`
  const shape =
    paint.kind === 'linear'
      ? `/ShadingType 2 /Coords [${[paint.x1, paint.y1, paint.x2, paint.y2].map(n).join(' ')}]`
      : `/ShadingType 3 /Coords [${[paint.cx, paint.cy, 0, paint.cx, paint.cy, paint.r].map(n).join(' ')}]`
  return `<< ${shape} /ColorSpace /DeviceRGB /Function ${fn} /Extend [true true] >>`
}

export function toPdf(scene: Scene, widthMm: number, images: PdfImage[] = []): Uint8Array {
  const scale = (widthMm * POINTS_PER_MM) / scene.width
  const pageWidth = scene.width * scale
  const pageHeight = scene.height * scale
  const content: string[] = [`q ${n(scale)} 0 0 ${n(-scale)} 0 ${n(pageHeight)} cm\n`]
  const shadings: string[] = []

  if (scene.background) {
    const sink = new TextSink('pdf')
    drawBackground(sink, scene)
    content.push(`${rgb(scene.background)} rg\n${sink}f\n`)
  }
  for (const shape of scene.shapes) {
    const sink = new TextSink('pdf')
    shape.draw(sink)
    const path = sink.toString()
    if (!path) continue
    if (shape.paint.kind === 'solid') {
      content.push(`${rgb(shape.paint.color)} rg\n${path}f\n`)
    } else {
      const definition = shading(shape.paint)
      if (!shadings.includes(definition)) shadings.push(definition)
      content.push(`q\n${path}W n\n/S${shadings.indexOf(definition)} sh\nQ\n`)
    }
  }
  images.forEach((image, index) => {
    content.push(
      `q ${n(image.width)} 0 0 ${n(-image.height)} ${n(image.x)} ${n(image.y + image.height)} cm /I${index} Do Q\n`,
    )
  })
  content.push('Q')

  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const write = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data
    chunks.push(bytes)
    length += bytes.length
  }
  const object = (id: number, dictionary: string, stream?: Uint8Array) => {
    offsets[id] = length
    write(`${id} 0 obj\n${dictionary}\n`)
    if (stream) {
      write('stream\n')
      write(stream)
      write('\nendstream\n')
    }
    write('endobj\n')
  }

  const stream = encoder.encode(content.join(''))
  const imageIds = images.map((_, index) => 5 + index)
  const resources = `<< /Shading << ${shadings.map((entry, i) => `/S${i} ${entry}`).join(' ')} >> /XObject << ${imageIds.map((id, i) => `/I${i} ${id} 0 R`).join(' ')} >> >>`

  write('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(pageWidth)} ${n(pageHeight)}] /Contents 4 0 R /Resources ${resources} >>`,
  )
  object(4, `<< /Length ${stream.length} >>`, stream)
  images.forEach((image, index) => {
    object(
      5 + index,
      `<< /Type /XObject /Subtype /Image /Width ${image.pixelWidth} /Height ${image.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>`,
      image.jpeg,
    )
  })

  const count = 5 + images.length
  const start = length
  write(`xref\n0 ${count}\n0000000000 65535 f \n`)
  for (let id = 1; id < count; id++) {
    write(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  }
  write(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)

  const output = new Uint8Array(length)
  let at = 0
  for (const chunk of chunks) {
    output.set(chunk, at)
    at += chunk.length
  }
  return output
}
